import { AppError } from '../../middleware/errorHandler.js';
import { ollamaClient, OllamaClient } from '../ai/ollama.client.js';
import { modelInventoryService, ModelInventoryService } from './model-inventory.service.js';
import type { PlaygroundTestResult } from './ollama-management.types.js';

export class ModelPlaygroundService {
  constructor(
    private readonly client: OllamaClient = ollamaClient,
    private readonly inventorySvc: ModelInventoryService = modelInventoryService
  ) {}

  public async testModel(params: {
    model: string;
    prompt: string;
    formatJson?: boolean;
    temperature?: number;
    numPredict?: number;
  }): Promise<PlaygroundTestResult> {
    const safeModel = this.inventorySvc.validateModelName(params.model);
    const prompt = (params.prompt || '').trim();
    if (!prompt) {
      throw new AppError('Test prompt cannot be empty.', 400, 'EMPTY_PROMPT');
    }

    const installed = await this.inventorySvc.listInstalledModels();
    const isInstalled = installed.some((m) => m.name === safeModel);
    if (!isInstalled) {
      throw new AppError(`Model '${safeModel}' is not installed in local Ollama.`, 404, 'MODEL_NOT_INSTALLED');
    }

    const startedAt = Date.now();
    try {
      const res = await this.client.chat(
        [{ role: 'user', content: prompt }],
        {
          model: safeModel,
          format: params.formatJson ? 'json' : undefined,
          temperature: params.temperature ?? 0.1,
          numPredict: params.numPredict ?? 512,
          timeoutMs: 90000
        }
      );

      const latencyMs = res.totalDurationMs ?? Date.now() - startedAt;
      const evalCount = res.evalCount ?? null;
      const tokensPerSecond =
        evalCount && latencyMs > 0 ? Number(((evalCount / latencyMs) * 1000).toFixed(1)) : null;

      let validJson: boolean | null = null;
      if (params.formatJson) {
        try {
          JSON.parse(res.content);
          validJson = true;
        } catch {
          validJson = false;
        }
      }

      return {
        model: safeModel,
        prompt,
        response: res.content,
        latencyMs,
        promptEvalCount: res.promptEvalCount ?? null,
        evalCount,
        tokensPerSecond,
        validJson
      };
    } catch (err: unknown) {
      return {
        model: safeModel,
        prompt,
        response: '',
        latencyMs: Date.now() - startedAt,
        promptEvalCount: null,
        evalCount: null,
        tokensPerSecond: null,
        validJson: params.formatJson ? false : null,
        error: err instanceof Error ? err.message : 'Model inference failed.'
      };
    }
  }

  public async compareModels(params: {
    models: string[];
    prompt: string;
    formatJson?: boolean;
  }): Promise<{
    prompt: string;
    methodologyNote: string;
    results: PlaygroundTestResult[];
  }> {
    const uniqueModels = [...new Set(params.models.map((m) => m.trim()).filter(Boolean))].slice(0, 4);
    if (uniqueModels.length < 2) {
      throw new AppError('Select at least 2 installed models to compare.', 400, 'COMPARISON_NEEDS_TWO_MODELS');
    }

    const results: PlaygroundTestResult[] = [];
    for (const model of uniqueModels) {
      results.push(
        await this.testModel({
          model,
          prompt: params.prompt,
          formatJson: params.formatJson
        })
      );
    }

    return {
      prompt: params.prompt,
      methodologyNote:
        'Single-prompt local measurements reflect current machine load, cold/warm model state, and quantization; they are not standardized multi-run benchmarks.',
      results
    };
  }
}

export const modelPlaygroundService = new ModelPlaygroundService();
