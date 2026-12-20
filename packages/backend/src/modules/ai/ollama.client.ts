import { config } from '../../config.js';

export interface OllamaChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
  images?: string[];
}

export interface OllamaChatResponse {
  model: string;
  created_at: string;
  message: {
    role: string;
    content: string;
  };
  done: boolean;
  total_duration?: number;
  load_duration?: number;
  prompt_eval_count?: number;
  prompt_eval_duration?: number;
  eval_count?: number;
  eval_duration?: number;
}

export interface OllamaTagsResponse {
  models: Array<{
    name: string;
    model: string;
    modified_at: string;
    size: number;
    digest: string;
    details?: {
      parent_model?: string;
      format?: string;
      family?: string;
      families?: string[];
      parameter_size?: string;
      quantization_level?: string;
    };
  }>;
}

export interface OllamaHealthStatus {
  status: 'READY' | 'DOWN' | 'MODEL_MISSING';
  baseUrl: string;
  targetModel: string;
  modelLoaded: boolean;
  availableModels: string[];
  latencyMs: number;
  details?: string;
}

export class OllamaClient {
  private readonly baseUrl: string;
  private defaultModel: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;

  constructor(options?: {
    baseUrl?: string;
    defaultModel?: string;
    timeoutMs?: number;
    maxRetries?: number;
  }) {
    this.baseUrl = options?.baseUrl || config.ollamaBaseUrl || 'http://127.0.0.1:11434';
    this.defaultModel = options?.defaultModel || config.ollamaModel || 'qwen3.5:9b';
    this.timeoutMs = options?.timeoutMs || config.ollamaTimeoutMs || 180000;
    this.maxRetries = options?.maxRetries ?? config.ollamaMaxRetries ?? 1;
  }

  public getBaseUrl(): string {
    return this.baseUrl;
  }

  public getTargetModel(): string {
    return this.defaultModel;
  }

  public setTargetModel(model: string): void {
    const trimmed = model.trim();
    if (trimmed) {
      this.defaultModel = trimmed;
    }
  }

  /**
   * Check connection to Ollama daemon and verify presence of target model
   */
  public async checkHealth(): Promise<OllamaHealthStatus> {
    const startTime = Date.now();
    const endpoint = `${this.baseUrl}/api/tags`;

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), Math.min(this.timeoutMs, 5000));

      const res = await fetch(endpoint, {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
        signal: controller.signal
      });

      clearTimeout(timer);

      if (!res.ok) {
        return {
          status: 'DOWN',
          baseUrl: this.baseUrl,
          targetModel: this.defaultModel,
          modelLoaded: false,
          availableModels: [],
          latencyMs: Date.now() - startTime,
          details: `Ollama responded with HTTP ${res.status} ${res.statusText}`
        };
      }

      const data = (await res.json()) as OllamaTagsResponse;
      const availableModels = (data.models || []).map((m) => m.name);
      const modelLoaded = availableModels.some(
        (m) => m === this.defaultModel || m.startsWith(`${this.defaultModel}:`) || this.defaultModel.startsWith(`${m}:`)
      );

      return {
        status: modelLoaded ? 'READY' : 'MODEL_MISSING',
        baseUrl: this.baseUrl,
        targetModel: this.defaultModel,
        modelLoaded,
        availableModels,
        latencyMs: Date.now() - startTime,
        details: modelLoaded
          ? `Model ${this.defaultModel} ready for local inference`
          : `Model ${this.defaultModel} not found in available models: ${availableModels.join(', ')}`
      };
    } catch (err: any) {
      return {
        status: 'DOWN',
        baseUrl: this.baseUrl,
        targetModel: this.defaultModel,
        modelLoaded: false,
        availableModels: [],
        latencyMs: Date.now() - startTime,
        details: err?.message || 'Connection to Ollama daemon failed'
      };
    }
  }

  /**
   * Execute chat completion against local Ollama instance with optional JSON format enforcement
   */
  public async chat(
    messages: OllamaChatMessage[],
    options?: {
      model?: string;
      format?: 'json';
      temperature?: number;
      timeoutMs?: number;
      numPredict?: number;
      think?: boolean;
    }
  ): Promise<{
    content: string;
    totalDurationMs?: number;
    promptEvalCount?: number;
    evalCount?: number;
  }> {
    const model = options?.model || this.defaultModel;
    const format = options?.format;
    const temperature = options?.temperature ?? 0.1;
    const timeout = options?.timeoutMs || this.timeoutMs;
    const numPredict = options?.numPredict ?? 512;
    const think = options?.think ?? (model.toLowerCase().includes('qwen3') ? false : undefined);

    let attempt = 0;
    let lastError: Error | null = null;

    while (attempt <= this.maxRetries) {
      attempt++;
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeout);

        const res = await fetch(`${this.baseUrl}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model,
            messages,
            format,
            stream: false,
            ...(think !== undefined ? { think } : {}),
            options: {
              temperature,
              num_predict: numPredict
            }
          }),
          signal: controller.signal
        });

        clearTimeout(timer);

        if (!res.ok) {
          const errorText = await res.text().catch(() => '');
          throw new Error(`Ollama chat failed with HTTP ${res.status}: ${errorText || res.statusText}`);
        }

        const data = (await res.json()) as OllamaChatResponse;
        const content = data.message?.content || (data.message as { thinking?: string } | undefined)?.thinking || '';

        return {
          content,
          totalDurationMs: data.total_duration ? Math.round(data.total_duration / 1_000_000) : undefined,
          promptEvalCount: data.prompt_eval_count,
          evalCount: data.eval_count
        };
      } catch (err: any) {
        lastError = err;
        if (err.name === 'AbortError') {
          throw new Error(`Ollama inference timed out after ${timeout}ms`);
        }
        if (err.code === 'ECONNREFUSED' || err.message?.includes('fetch failed') || err.message?.includes('ECONNREFUSED')) {
          throw new Error(`Ollama service is unreachable at ${this.baseUrl}. Please ensure the local Ollama daemon is running.`);
        }
        if (attempt <= this.maxRetries) {
          // Wait 1.5s before retry
          await new Promise((resolve) => setTimeout(resolve, 1500));
        }
      }
    }

    throw lastError || new Error('Ollama inference failed after maximum retries');
  }
}

export const ollamaClient = new OllamaClient();

