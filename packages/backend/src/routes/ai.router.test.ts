import { describe, it, expect, vi, beforeEach } from 'vitest';
import express from 'express';
import request from 'supertest';
import { createAiRouter } from './ai.router.js';
import { errorHandler } from '../middleware/errorHandler.js';

describe('AI Router — Ollama Runtime Control Endpoints', () => {
  const mockRuntime = {
    checkAndDiscover: vi.fn(),
    startModel: vi.fn(),
    stopRuntime: vi.fn()
  };

  function buildTestApp() {
    const app = express();
    app.use(express.json());
    app.use('/api', createAiRouter(undefined, undefined, mockRuntime as any));
    app.use(errorHandler);
    return app;
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('GET /api/ai/ollama/check returns binary/daemon check and available models', async () => {
    mockRuntime.checkAndDiscover.mockResolvedValue({
      binaryInstalled: true,
      daemonRunning: true,
      availableModels: ['qwen2.5-coder:3b', 'llama3.2:3b'],
      activeModel: 'qwen2.5-coder:3b',
      managedByReleascope: false,
      message: 'Ollama is ready with 2 local model(s).'
    });

    const res = await request(buildTestApp()).get('/api/ai/ollama/check');
    expect(res.status).toBe(200);
    expect(res.body.daemonRunning).toBe(true);
    expect(res.body.availableModels).toEqual(['qwen2.5-coder:3b', 'llama3.2:3b']);
  });

  it('POST /api/ai/ollama/start validates model name and starts selected model', async () => {
    const badRes = await request(buildTestApp()).post('/api/ai/ollama/start').send({ model: '' });
    expect(badRes.status).toBe(400);

    mockRuntime.startModel.mockResolvedValue({
      running: true,
      model: 'llama3.2:3b',
      availableModels: ['qwen2.5-coder:3b', 'llama3.2:3b'],
      message: "Model 'llama3.2:3b' is loaded and ready for local inference."
    });

    const okRes = await request(buildTestApp()).post('/api/ai/ollama/start').send({ model: 'llama3.2:3b' });
    expect(okRes.status).toBe(200);
    expect(okRes.body.running).toBe(true);
    expect(okRes.body.model).toBe('llama3.2:3b');
  });

  it('POST /api/ai/ollama/stop stops Ollama runtime', async () => {
    mockRuntime.stopRuntime.mockResolvedValue({
      running: false,
      message: 'Ollama runtime stopped.'
    });

    const res = await request(buildTestApp()).post('/api/ai/ollama/stop');
    expect(res.status).toBe(200);
    expect(res.body.running).toBe(false);
  });
});
