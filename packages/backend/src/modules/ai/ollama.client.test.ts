import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { OllamaClient } from './ollama.client.js';

describe('OllamaClient', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('checks health when target model is present', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        models: [
          { name: 'qwen2.5-coder:3b', size: 1900000000, digest: 'abc', modified_at: '2026-10-31T00:00:00Z' }
        ]
      })
    } as any);

    const client = new OllamaClient({ baseUrl: 'http://mock-ollama:11434', defaultModel: 'qwen2.5-coder:3b' });
    const health = await client.checkHealth();

    expect(health.status).toBe('READY');
    expect(health.modelLoaded).toBe(true);
    expect(health.availableModels).toContain('qwen2.5-coder:3b');
  });

  it('reports MODEL_MISSING when target model is not installed', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        models: [
          { name: 'llama3:8b', size: 4000000000, digest: 'xyz', modified_at: '2026-10-31T00:00:00Z' }
        ]
      })
    } as any);

    const client = new OllamaClient({ baseUrl: 'http://mock-ollama:11434', defaultModel: 'qwen2.5-coder:3b' });
    const health = await client.checkHealth();

    expect(health.status).toBe('MODEL_MISSING');
    expect(health.modelLoaded).toBe(false);
  });

  it('reports DOWN when connection to daemon fails', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('Connection refused'));

    const client = new OllamaClient({ baseUrl: 'http://mock-ollama:11434', defaultModel: 'qwen2.5-coder:3b' });
    const health = await client.checkHealth();

    expect(health.status).toBe('DOWN');
    expect(health.modelLoaded).toBe(false);
  });

  it('chats successfully and returns content', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        model: 'qwen2.5-coder:3b',
        created_at: '2026-10-31T00:00:00Z',
        message: {
          role: 'assistant',
          content: '{"status": "ok"}'
        },
        done: true,
        total_duration: 500000000
      })
    } as any);

    const client = new OllamaClient({ baseUrl: 'http://mock-ollama:11434', defaultModel: 'qwen2.5-coder:3b' });
    const res = await client.chat([{ role: 'user', content: 'test' }], { format: 'json' });

    expect(res.content).toBe('{"status": "ok"}');
    expect(res.totalDurationMs).toBe(500);
  });
});

