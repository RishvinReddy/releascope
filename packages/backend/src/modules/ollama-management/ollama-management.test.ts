import { describe, it, expect, beforeEach, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import Database from 'better-sqlite3';
import { runMigrations } from '../../database/migrations.js';
import {
  isLoopbackEndpoint,
  ModelInventoryService
} from './model-inventory.service.js';
import { HardwareDetectionService } from './hardware-detection.service.js';
import { ModelCatalogService } from './model-catalog.service.js';
import { ModelInstallService } from './model-install.service.js';
import { ModelCapabilitiesService } from './model-capabilities.service.js';
import { OllamaClient } from '../ai/ollama.client.js';
import { ollamaManagementRouter } from './ollama-management.router.js';
import { errorHandler } from '../../middleware/errorHandler.js';

describe('Ollama Management & Security Suite', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('enforces strict loopback endpoint allowlisting (SSRF prevention)', () => {
    expect(isLoopbackEndpoint('http://127.0.0.1:11434')).toBe(true);
    expect(isLoopbackEndpoint('http://localhost:11434')).toBe(true);
    expect(isLoopbackEndpoint('http://169.254.169.254:11434')).toBe(false);
    expect(isLoopbackEndpoint('http://192.168.1.50:11434')).toBe(false);
    expect(isLoopbackEndpoint('https://evil.example.com')).toBe(false);
    expect(isLoopbackEndpoint('file:///etc/passwd')).toBe(false);
  });

  it('rejects untrusted non-loopback runtime endpoints', () => {
    const client = new OllamaClient({ baseUrl: 'http://10.0.0.5:11434', defaultModel: 'qwen3.5:9b' });
    const inv = new ModelInventoryService(client, new HardwareDetectionService());
    expect(() => inv.getTrustedBaseUrl()).toThrow(/loopback/i);
  });

  it('validates model identifiers and rejects path traversal, URLs, and shell metacharacters', () => {
    const inv = new ModelInventoryService(new OllamaClient(), new HardwareDetectionService());
    expect(inv.validateModelName('qwen3.5:9b')).toBe('qwen3.5:9b');
    expect(() => inv.validateModelName('../etc/passwd')).toThrow();
    expect(() => inv.validateModelName('bad; rm -rf /')).toThrow();
    expect(() => inv.validateModelName('qwen3.5:9b && curl evil.com')).toThrow();

    const installSvc = new ModelInstallService(inv);
    expect(() => installSvc.startDownload('https://evil.com/model.gguf')).toThrow();
  });

  it('protects active default model from accidental deletion', async () => {
    const client = new OllamaClient({ baseUrl: 'http://127.0.0.1:11434', defaultModel: 'qwen3.5:9b' });
    const inv = new ModelInventoryService(client, new HardwareDetectionService());
    await expect(inv.deleteModel('qwen3.5:9b')).rejects.toThrow(/active default model/i);
  });

  it('estimates hardware suitability and supports manual overrides', () => {
    const hwSvc = new HardwareDetectionService();
    hwSvc.setManualOverride({ totalRamBytes: 16 * 1024 ** 3, diskFreeBytes: 100 * 1024 ** 3 });
    const small = hwSvc.estimateSuitability({ parameterSize: '3B' });
    const huge = hwSvc.estimateSuitability({ parameterSize: '70B' });
    expect(small.level).toBe('suitable');
    expect(huge.level).toBe('not_recommended');

    hwSvc.setManualOverride({ totalRamBytes: 64 * 1024 ** 3, diskFreeBytes: 500 * 1024 ** 2 });
    const diskTight = hwSvc.estimateSuitability({ sizeBytes: 4_000_000_000 });
    expect(diskTight.level).toBe('not_recommended');
    hwSvc.setManualOverride(null);
  });

  it('persists download jobs and recovers interrupted downloads across restart', () => {
    const db = new Database(':memory:');
    runMigrations(db);
    db.prepare(
      `INSERT INTO local_ai_downloads (
        id, model_name, status, phase, indeterminate, started_at, updated_at
      ) VALUES ('dl_stale_1', 'llama3.2:3b', 'DOWNLOADING', 'pulling layer', 1, '2026-12-20T00:00:00Z', '2026-12-20T00:00:05Z')`
    ).run();

    const inv = new ModelInventoryService(new OllamaClient(), new HardwareDetectionService());
    const installSvc = new ModelInstallService(inv, db);
    const list = installSvc.listDownloads();
    expect(list).toHaveLength(1);
    expect(list[0].status).toBe('FAILED');
    expect(list[0].error).toMatch(/Interrupted by backend restart/i);
    db.close();
  });

  it('prevents duplicate concurrent downloads and enforces max concurrent limit', () => {
    const inv = new ModelInventoryService(new OllamaClient(), new HardwareDetectionService());
    vi.spyOn(globalThis, 'fetch').mockImplementation(
      () => new Promise(() => {}) as unknown as Promise<Response>
    );
    const installSvc = new ModelInstallService(inv);

    const job1 = installSvc.startDownload('llama3.2:3b');
    const dup1 = installSvc.startDownload('llama3.2:3b');
    expect(dup1.id).toBe(job1.id);

    const job2 = installSvc.startDownload('tinyllama:1.1b');
    expect(job2.id).not.toBe(job1.id);

    expect(() => installSvc.startDownload('smollm2:1.7b')).toThrow(/Maximum concurrent model downloads/i);

    const cancelled = installSvc.cancelDownload(job1.id);
    expect(cancelled.status).toBe('CANCELLED');
    installSvc.cancelDownload(job2.id);
  });

  it('streams pull progress and verifies installed inventory before completing', async () => {
    const client = new OllamaClient({ baseUrl: 'http://127.0.0.1:11434', defaultModel: 'qwen3.5:9b' });
    const inv = new ModelInventoryService(client, new HardwareDetectionService());
    vi.spyOn(inv, 'listInstalledModels').mockResolvedValue([
      {
        name: 'tinyllama:1.1b',
        model: 'tinyllama:1.1b',
        sizeBytes: 638_000_000,
        digest: 'sha256:abc',
        modifiedAt: '2026-12-20T00:00:00Z',
        capabilities: ['completion'],
        isRunning: false,
        isDefault: false,
        suitability: { level: 'suitable', reason: 'fits', estimatedMemoryBytes: 800_000_000, isEstimate: true }
      }
    ]);

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode(JSON.stringify({ status: 'pulling manifest' }) + '\n'));
        controller.enqueue(encoder.encode(JSON.stringify({ status: 'downloading', total: 1000, completed: 500 }) + '\n'));
        controller.enqueue(encoder.encode(JSON.stringify({ status: 'success', total: 1000, completed: 1000 }) + '\n'));
        controller.close();
      }
    });

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(stream, { status: 200 }));

    const installSvc = new ModelInstallService(inv);
    const job = installSvc.startDownload('tinyllama:1.1b');
    await new Promise((r) => setTimeout(r, 40));

    const updated = installSvc.getDownload(job.id);
    expect(updated?.status).toBe('COMPLETED');
    expect(updated?.percent).toBe(100);
  });

  it('rejects non-vision model assignment for visionAnalysis and supports clearing capabilities', async () => {
    const client = new OllamaClient({ baseUrl: 'http://127.0.0.1:11434', defaultModel: 'qwen3.5:9b' });
    const inv = new ModelInventoryService(client, new HardwareDetectionService());
    vi.spyOn(inv, 'listInstalledModels').mockResolvedValue([
      {
        name: 'nomic-embed-text:latest',
        model: 'nomic-embed-text:latest',
        sizeBytes: 274_000_000,
        digest: 'abc',
        modifiedAt: '2026-12-20T00:00:00Z',
        capabilities: ['embedding'],
        isRunning: false,
        isDefault: false,
        suitability: { level: 'suitable', reason: 'fits', estimatedMemoryBytes: 340_000_000, isEstimate: true }
      }
    ]);
    const capSvc = new ModelCapabilitiesService(client, inv);
    await expect(capSvc.assignCapabilityModel('visionAnalysis', 'nomic-embed-text:latest')).rejects.toThrow(/vision/i);

    const cleared = capSvc.clearCapabilityModel('embedding');
    expect(cleared.embedding).toBe('');
  });

  it('filters catalog by installed status and resolves identifiers cleanly', async () => {
    const catSvc = new ModelCatalogService(new HardwareDetectionService());
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));

    const res = await catSvc.getCatalog({
      installedFilter: 'installed',
      installedTags: ['qwen3.5:9b'],
      sortBy: 'name'
    });
    expect(res.models.map((m) => m.name)).toEqual(['qwen3.5']);

    const resolved = await catSvc.resolveIdentifier('llama3.2:3b', ['qwen3.5:9b']);
    expect(resolved.identifier).toBe('llama3.2:3b');
    expect(resolved.alreadyInstalled).toBe(false);
    expect(resolved.catalogMatch?.name).toBe('llama3.2');
  });

  it('requires explicit confirmation for DELETE /api/local-ai/models/:name and exposes resolve/hardware endpoints', async () => {
    const app = express();
    app.use(express.json());
    app.use('/api', ollamaManagementRouter);
    app.use(errorHandler);

    const hwRes = await request(app).get('/api/local-ai/hardware');
    expect(hwRes.status).toBe(200);
    expect(hwRes.body.cpuCores).toBeGreaterThan(0);

    const badResolve = await request(app).post('/api/local-ai/models/resolve').send({ model: 'https://evil.com/x' });
    expect(badResolve.status).toBe(400);

    const delRes = await request(app).delete('/api/local-ai/models/tinyllama%3A1.1b').send({});
    expect(delRes.status).toBe(400);
    expect(delRes.body.error.code).toBe('CONFIRMATION_REQUIRED');
  });
});
