import { z } from 'zod';
import { ollamaClient, OllamaClient } from '../ollama.client.js';
import { aiSanitizer, AiSanitizer } from '../ai.sanitizer.js';
import { aiRepository, AiRepository } from '../../../database/repositories/ai.repository.js';
import type {
  AiCapabilityId,
  AiOrchestrationEnvelope,
  AiRuntimeMetrics
} from './ai-orchestrator.types.js';

const MAX_PROMPT_INPUT_CHARS = 12000;

export class AiOrchestratorService {
  private activeInFlight = false;
  private waitQueue: Array<() => void> = [];
  private lastSuccessfulInferenceAt: string | null = null;
  private lastFailureAt: string | null = null;
  private lastFailureMessage: string | null = null;
  private lastLatencyMs: number | null = null;
  private timeoutCount = 0;
  private totalRequests = 0;

  constructor(
    private readonly client: OllamaClient = ollamaClient,
    private readonly sanitizer: AiSanitizer = aiSanitizer,
    private readonly repo: AiRepository = aiRepository
  ) {}

  private async acquireSlot(): Promise<void> {
    if (!this.activeInFlight) {
      this.activeInFlight = true;
      return;
    }
    await new Promise<void>((resolve) => {
      this.waitQueue.push(resolve);
    });
  }

  private releaseSlot(): void {
    const next = this.waitQueue.shift();
    if (next) {
      next();
    } else {
      this.activeInFlight = false;
    }
  }

  public sanitizeUntrustedText(raw: string, maxChars = MAX_PROMPT_INPUT_CHARS): string {
    const { sanitized } = this.sanitizer.redactSecrets(raw || '');
    const neutralized = this.sanitizer.neutralizePromptInjection(sanitized);
    if (neutralized.length <= maxChars) {
      return neutralized;
    }
    const half = Math.floor(maxChars / 2) - 40;
    return `${neutralized.slice(0, half)}\n...[TRUNCATED ${neutralized.length - maxChars} CHARS]...\n${neutralized.slice(-half)}`;
  }

  public filterGroundedReferences(
    references: string[],
    allowedTokens: string[]
  ): { grounded: string[]; removedCount: number } {
    if (allowedTokens.length === 0) {
      return { grounded: [], removedCount: references.length };
    }
    const normalizedAllowed = allowedTokens.map((t) => t.toLowerCase()).filter(Boolean);
    const grounded: string[] = [];
    let removedCount = 0;

    for (const ref of references) {
      const lower = ref.toLowerCase();
      const isSupported = normalizedAllowed.some(
        (tok) => lower.includes(tok) || tok.includes(lower)
      );
      if (isSupported) {
        grounded.push(ref);
      } else {
        removedCount++;
      }
    }
    return { grounded, removedCount };
  }

  private extractJsonPayload(rawContent: string): unknown {
    const trimmed = rawContent.trim();
    if (!trimmed) {
      throw new Error('Model returned an empty response.');
    }
    const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;
    try {
      return JSON.parse(candidate);
    } catch (err) {
      const firstBrace = candidate.indexOf('{');
      const lastBrace = candidate.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace > firstBrace) {
        return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
      }
      throw err;
    }
  }

  public async executeStructured<T>(params: {
    capability: AiCapabilityId;
    systemPrompt: string;
    userPrompt: string;
    schema: z.ZodType<T>;
    modelOverride?: string;
    images?: string[];
    allowedEvidenceTokens?: string[];
    referenceFields?: Array<keyof T & string>;
    timeoutMs?: number;
  }): Promise<AiOrchestrationEnvelope<T>> {
    const startMs = Date.now();
    const targetModel = params.modelOverride?.trim() || this.client.getTargetModel();
    this.totalRequests++;

    await this.acquireSlot();
    try {
      const health = await this.client.checkHealth();
      if (health.status === 'DOWN') {
        const errMsg = health.details || 'Local Ollama daemon is unavailable.';
        this.lastFailureAt = new Date().toISOString();
        this.lastFailureMessage = errMsg;
        return {
          capability: params.capability,
          aiGenerated: true,
          advisoryOnly: true,
          model: targetModel,
          generatedAt: new Date().toISOString(),
          latencyMs: Date.now() - startMs,
          status: 'OLLAMA_UNAVAILABLE',
          data: null,
          error: errMsg
        };
      }

      if (health.status === 'MODEL_MISSING') {
        const errMsg = `Configured model '${targetModel}' is not installed in local Ollama.`;
        this.lastFailureAt = new Date().toISOString();
        this.lastFailureMessage = errMsg;
        return {
          capability: params.capability,
          aiGenerated: true,
          advisoryOnly: true,
          model: targetModel,
          generatedAt: new Date().toISOString(),
          latencyMs: Date.now() - startMs,
          status: 'MODEL_NOT_INSTALLED',
          data: null,
          error: errMsg
        };
      }

      const safeUserPrompt = this.sanitizeUntrustedText(params.userPrompt);

      const response = await this.client.chat(
        [
          { role: 'system', content: params.systemPrompt },
          {
            role: 'user',
            content: safeUserPrompt,
            ...(params.images && params.images.length > 0 ? { images: params.images } : {})
          }
        ],
        {
          model: targetModel,
          format: 'json',
          temperature: 0.1,
          timeoutMs: params.timeoutMs ?? 120000,
          numPredict: 2048
        }
      );

      const parsedJson = this.extractJsonPayload(response.content);
      const validated = params.schema.safeParse(parsedJson);
      if (!validated.success) {
        const errMsg = 'Model output failed structured schema validation.';
        this.lastFailureAt = new Date().toISOString();
        this.lastFailureMessage = errMsg;
        return {
          capability: params.capability,
          aiGenerated: true,
          advisoryOnly: true,
          model: targetModel,
          generatedAt: new Date().toISOString(),
          latencyMs: Date.now() - startMs,
          status: 'INVALID_OUTPUT',
          data: null,
          error: errMsg
        };
      }

      const outputData = { ...validated.data } as Record<string, unknown>;
      let totalRemoved = 0;

      if (params.allowedEvidenceTokens && params.referenceFields) {
        for (const field of params.referenceFields) {
          const val = outputData[field];
          if (Array.isArray(val)) {
            const { grounded, removedCount } = this.filterGroundedReferences(
              val.map(String),
              params.allowedEvidenceTokens
            );
            outputData[field] = grounded;
            totalRemoved += removedCount;
          }
        }
      }

      const latencyMs = Date.now() - startMs;
      this.lastSuccessfulInferenceAt = new Date().toISOString();
      this.lastLatencyMs = latencyMs;

      return {
        capability: params.capability,
        aiGenerated: true,
        advisoryOnly: true,
        model: targetModel,
        generatedAt: this.lastSuccessfulInferenceAt,
        latencyMs,
        status: 'COMPLETED',
        data: outputData as T,
        ungroundedReferencesRemoved: totalRemoved > 0 ? totalRemoved : undefined
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Inference failed';
      const isTimeout = msg.toLowerCase().includes('timed out') || msg.toLowerCase().includes('abort');
      if (isTimeout) this.timeoutCount++;
      this.lastFailureAt = new Date().toISOString();
      this.lastFailureMessage = msg;

      return {
        capability: params.capability,
        aiGenerated: true,
        advisoryOnly: true,
        model: targetModel,
        generatedAt: new Date().toISOString(),
        latencyMs: Date.now() - startMs,
        status: isTimeout ? 'INFERENCE_TIMEOUT' : 'INVALID_OUTPUT',
        data: null,
        error: msg
      };
    } finally {
      this.releaseSlot();
    }
  }

  public async getRuntimeMetrics(): Promise<AiRuntimeMetrics> {
    const health = await this.client.checkHealth();
    const queueStats = this.repo.getQueueStats();

    return {
      daemonAvailable: health.status !== 'DOWN',
      modelName: this.client.getTargetModel(),
      modelAvailable: health.modelLoaded,
      availableModels: health.availableModels,
      lastSuccessfulInferenceAt: this.lastSuccessfulInferenceAt,
      lastFailureAt: this.lastFailureAt,
      lastFailureMessage: this.lastFailureMessage,
      lastLatencyMs: this.lastLatencyMs,
      timeoutCount: this.timeoutCount,
      totalRequests: this.totalRequests,
      queue: {
        pendingJobs: queueStats.pendingJobs + this.waitQueue.length,
        runningJobs: queueStats.runningJobs + (this.activeInFlight ? 1 : 0),
        completedJobs: queueStats.completedJobs,
        failedJobs: queueStats.failedJobs
      }
    };
  }
}

export const aiOrchestratorService = new AiOrchestratorService();
