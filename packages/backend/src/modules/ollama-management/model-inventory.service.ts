import { config } from '../../config.js';
import { AppError } from '../../middleware/errorHandler.js';
import { ollamaClient, OllamaClient } from '../ai/ollama.client.js';
import { hardwareDetectionService, HardwareDetectionService } from './hardware-detection.service.js';
import type {
  InstalledModelRecord,
  RunningModelRecord,
  LocalAiRuntimeOverview
} from './ollama-management.types.js';

export const MODEL_TAG_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,119}$/;

export function isLoopbackEndpoint(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host === '127.0.0.1' || host === 'localhost' || host === '::1' || host === '[::1]';
  } catch {
    return false;
  }
}

interface OllamaPsResponse {
  models?: Array<{
    name: string;
    model: string;
    size: number;
    size_vram?: number;
    expires_at?: string;
    context_length?: number;
  }>;
}

interface OllamaShowResponse {
  details?: {
    family?: string;
    parameter_size?: string;
    quantization_level?: string;
  };
  model_info?: Record<string, unknown>;
  capabilities?: string[];
  license?: string;
}

export class ModelInventoryService {
  private lastSuccessfulConnectionAt: string | null = null;

  constructor(
    private readonly client: OllamaClient = ollamaClient,
    private readonly hardwareSvc: HardwareDetectionService = hardwareDetectionService
  ) {}

  public getTrustedBaseUrl(): string {
    const base = this.client.getBaseUrl() || config.ollamaBaseUrl || 'http://127.0.0.1:11434';
    if (!isLoopbackEndpoint(base)) {
      throw new AppError(
        'Ollama management is restricted to trusted loopback endpoints (127.0.0.1 / localhost).',
        403,
        'UNTRUSTED_RUNTIME_ENDPOINT'
      );
    }
    return base.replace(/\/+$/, '');
  }

  public validateModelName(name: string): string {
    const trimmed = typeof name === 'string' ? name.trim() : '';
    if (!trimmed || !MODEL_TAG_REGEX.test(trimmed) || trimmed.includes('..')) {
      throw new AppError('Invalid Ollama model identifier.', 400, 'INVALID_MODEL_NAME');
    }
    return trimmed;
  }

  public async getVersion(): Promise<string | null> {
    const base = this.getTrustedBaseUrl();
    try {
      const res = await fetch(`${base}/api/version`, {
        method: 'GET',
        signal: AbortSignal.timeout(3000)
      });
      if (!res.ok) return null;
      const body = (await res.json()) as { version?: string };
      return body.version || null;
    } catch {
      return null;
    }
  }

  public async listRunningModels(): Promise<RunningModelRecord[]> {
    const base = this.getTrustedBaseUrl();
    try {
      const res = await fetch(`${base}/api/ps`, {
        method: 'GET',
        signal: AbortSignal.timeout(4000)
      });
      if (!res.ok) return [];
      const data = (await res.json()) as OllamaPsResponse;
      return (data.models || []).map((m) => {
        const total = Number(m.size || 0);
        const vram = Number(m.size_vram || 0);
        let processorSummary = 'Unknown allocation';
        if (total > 0 && vram >= total) {
          processorSummary = '100% GPU / Unified';
        } else if (vram > 0 && total > vram) {
          const gpuPct = Math.round((vram / total) * 100);
          processorSummary = `${gpuPct}% GPU / ${100 - gpuPct}% CPU`;
        } else if (total > 0) {
          processorSummary = 'CPU';
        }

        return {
          name: m.name,
          model: m.model || m.name,
          sizeBytes: total,
          sizeVramBytes: vram,
          processorSummary,
          expiresAt: m.expires_at || '',
          contextLength: typeof m.context_length === 'number' ? m.context_length : undefined
        };
      });
    } catch {
      return [];
    }
  }

  public async showModel(modelName: string): Promise<OllamaShowResponse | null> {
    const safeName = this.validateModelName(modelName);
    const base = this.getTrustedBaseUrl();
    try {
      const res = await fetch(`${base}/api/show`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: safeName }),
        signal: AbortSignal.timeout(5000)
      });
      if (!res.ok) return null;
      return (await res.json()) as OllamaShowResponse;
    } catch {
      return null;
    }
  }

  public async listInstalledModels(): Promise<InstalledModelRecord[]> {
    const base = this.getTrustedBaseUrl();
    const res = await fetch(`${base}/api/tags`, {
      method: 'GET',
      signal: AbortSignal.timeout(5000)
    });
    if (!res.ok) {
      throw new AppError(`Ollama /api/tags failed with HTTP ${res.status}`, 502, 'OLLAMA_API_ERROR');
    }

    const data = (await res.json()) as {
      models?: Array<{
        name: string;
        model?: string;
        modified_at?: string;
        size?: number;
        digest?: string;
        details?: {
          family?: string;
          parameter_size?: string;
          quantization_level?: string;
        };
      }>;
    };

    this.lastSuccessfulConnectionAt = new Date().toISOString();

    const running = await this.listRunningModels();
    const runningSet = new Set(running.map((r) => r.name));
    const defaultModel = this.client.getTargetModel();
    const hw = this.hardwareSvc.detectHardware();

    const rawModels = Array.isArray(data.models) ? data.models : [];
    const results: InstalledModelRecord[] = [];

    for (const m of rawModels) {
      const details = await this.showModel(m.name);
      const modelInfo = details?.model_info || {};
      const ctxKey = Object.keys(modelInfo).find((k) => k.endsWith('.context_length'));
      const contextLength = ctxKey && typeof modelInfo[ctxKey] === 'number' ? (modelInfo[ctxKey] as number) : undefined;
      const paramSize = details?.details?.parameter_size || m.details?.parameter_size || undefined;
      const sizeBytes = Number(m.size || 0);

      results.push({
        name: m.name,
        model: m.model || m.name,
        family: details?.details?.family || m.details?.family || undefined,
        parameterSize: paramSize,
        quantizationLevel: details?.details?.quantization_level || m.details?.quantization_level || undefined,
        sizeBytes,
        digest: m.digest || '',
        modifiedAt: m.modified_at || '',
        capabilities: Array.isArray(details?.capabilities) ? details.capabilities : [],
        contextLength,
        isRunning: runningSet.has(m.name),
        isDefault: m.name === defaultModel,
        suitability: this.hardwareSvc.estimateSuitability({
          sizeBytes,
          parameterSize: paramSize,
          hardware: hw
        })
      });
    }

    return results;
  }

  public async getRuntimeOverview(activeDownloadsCount = 0): Promise<LocalAiRuntimeOverview> {
    const endpoint = this.client.getBaseUrl() || config.ollamaBaseUrl || 'http://127.0.0.1:11434';
    const isLoopback = isLoopbackEndpoint(endpoint);
    const defaultModel = this.client.getTargetModel();

    if (!isLoopback) {
      return {
        connected: false,
        state: 'ERROR',
        endpoint,
        isLoopback: false,
        version: null,
        installedCount: 0,
        runningCount: 0,
        activeDownloadsCount,
        defaultModel,
        lastSuccessfulConnectionAt: this.lastSuccessfulConnectionAt,
        lastError: 'Configured endpoint is not a trusted loopback address.',
        deploymentNote: 'Local-first runtime: Ollama management requires a loopback endpoint on the backend host.'
      };
    }

    try {
      const [version, installed, running] = await Promise.all([
        this.getVersion(),
        this.listInstalledModels(),
        this.listRunningModels()
      ]);

      const state =
        activeDownloadsCount > 0
          ? 'DOWNLOADING'
          : installed.length === 0
            ? 'NO_MODELS_INSTALLED'
            : 'CONNECTED';

      return {
        connected: true,
        state,
        endpoint,
        isLoopback: true,
        version,
        installedCount: installed.length,
        runningCount: running.length,
        activeDownloadsCount,
        defaultModel,
        lastSuccessfulConnectionAt: this.lastSuccessfulConnectionAt,
        lastError: null,
        deploymentNote: 'Local-first mode: Releascope backend manages the Ollama runtime on this machine.'
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to connect to local Ollama daemon.';
      return {
        connected: false,
        state: 'DISCONNECTED',
        endpoint,
        isLoopback: true,
        version: null,
        installedCount: 0,
        runningCount: 0,
        activeDownloadsCount,
        defaultModel,
        lastSuccessfulConnectionAt: this.lastSuccessfulConnectionAt,
        lastError: msg,
        deploymentNote: 'Local-first mode: Start Ollama on 127.0.0.1:11434 or click Run Ollama in the header.'
      };
    }
  }

  public async unloadModel(modelName: string): Promise<{ unloaded: boolean; model: string }> {
    const safeName = this.validateModelName(modelName);
    const base = this.getTrustedBaseUrl();
    const res = await fetch(`${base}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: safeName, keep_alive: 0 }),
      signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) {
      throw new AppError(`Failed to unload model '${safeName}' (HTTP ${res.status}).`, 502, 'OLLAMA_UNLOAD_FAILED');
    }
    return { unloaded: true, model: safeName };
  }

  public async deleteModel(modelName: string): Promise<{ deleted: boolean; model: string }> {
    const safeName = this.validateModelName(modelName);
    const defaultModel = this.client.getTargetModel();
    if (safeName === defaultModel) {
      throw new AppError(
        `Cannot delete active default model '${safeName}'. Activate another model first.`,
        409,
        'DEFAULT_MODEL_PROTECTED'
      );
    }

    const base = this.getTrustedBaseUrl();
    const res = await fetch(`${base}/api/delete`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: safeName }),
      signal: AbortSignal.timeout(10000)
    });
    if (!res.ok) {
      if (res.status === 404) {
        throw new AppError(`Model '${safeName}' is not installed.`, 404, 'MODEL_NOT_FOUND');
      }
      throw new AppError(`Failed to delete model '${safeName}' (HTTP ${res.status}).`, 502, 'OLLAMA_DELETE_FAILED');
    }
    return { deleted: true, model: safeName };
  }
}

export const modelInventoryService = new ModelInventoryService();
