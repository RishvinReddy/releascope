import { randomUUID } from 'node:crypto';
import type Database from 'better-sqlite3';
import { getDatabase } from '../../database/database.js';
import { AppError } from '../../middleware/errorHandler.js';
import { modelInventoryService, ModelInventoryService } from './model-inventory.service.js';
import type { DownloadJobStatus, ModelDownloadJob } from './ollama-management.types.js';

const MAX_CONCURRENT_DOWNLOADS = 2;
const PULL_RATE_LIMIT_MAX = 10;
const PULL_RATE_LIMIT_WINDOW_MS = 60_000;

interface DownloadRow {
  id: string;
  model_name: string;
  status: string;
  phase: string;
  total_bytes: number | null;
  completed_bytes: number | null;
  percent: number | null;
  indeterminate: number;
  error: string | null;
  started_at: string;
  updated_at: string;
  completed_at: string | null;
}

export class ModelInstallService {
  private readonly jobs = new Map<string, ModelDownloadJob>();
  private readonly controllers = new Map<string, AbortController>();
  private readonly pullTimestamps: number[] = [];
  private recovered = false;

  constructor(
    private readonly inventorySvc: ModelInventoryService = modelInventoryService,
    private readonly dbOverride?: Database.Database
  ) {}

  private getDb(): Database.Database | null {
    if (this.dbOverride) return this.dbOverride;
    try {
      return getDatabase();
    } catch {
      return null;
    }
  }

  private mapRow(row: DownloadRow): ModelDownloadJob {
    return {
      id: row.id,
      modelName: row.model_name,
      status: row.status as DownloadJobStatus,
      phase: row.phase,
      totalBytes: row.total_bytes,
      completedBytes: row.completed_bytes,
      percent: row.percent,
      indeterminate: Boolean(row.indeterminate),
      error: row.error || undefined,
      startedAt: row.started_at,
      updatedAt: row.updated_at,
      completedAt: row.completed_at || undefined
    };
  }

  public ensureRecovered(): void {
    if (this.recovered) return;
    this.recovered = true;
    const db = this.getDb();
    if (!db) return;

    try {
      const now = new Date().toISOString();
      db.prepare(
        `UPDATE local_ai_downloads
         SET status = 'FAILED',
             phase = 'Interrupted',
             error = 'Interrupted by backend restart — click Retry to resume.',
             updated_at = ?
         WHERE status IN ('QUEUED', 'DOWNLOADING', 'VERIFYING')`
      ).run(now);

      const rows = db
        .prepare('SELECT * FROM local_ai_downloads ORDER BY started_at DESC LIMIT 50')
        .all() as DownloadRow[];
      for (const r of rows) {
        if (!this.jobs.has(r.id)) {
          this.jobs.set(r.id, this.mapRow(r));
        }
      }
    } catch {
      // Table may not exist before migrations
    }
  }

  private persistJob(job: ModelDownloadJob): void {
    const db = this.getDb();
    if (!db) return;
    try {
      db.prepare(
        `INSERT INTO local_ai_downloads (
          id, model_name, status, phase, total_bytes, completed_bytes, percent, indeterminate,
          error, started_at, updated_at, completed_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          status = excluded.status,
          phase = excluded.phase,
          total_bytes = excluded.total_bytes,
          completed_bytes = excluded.completed_bytes,
          percent = excluded.percent,
          indeterminate = excluded.indeterminate,
          error = excluded.error,
          updated_at = excluded.updated_at,
          completed_at = excluded.completed_at`
      ).run(
        job.id,
        job.modelName,
        job.status,
        job.phase,
        job.totalBytes,
        job.completedBytes,
        job.percent,
        job.indeterminate ? 1 : 0,
        job.error || null,
        job.startedAt,
        job.updatedAt,
        job.completedAt || null
      );
    } catch {
      // Non-fatal if DB unavailable
    }
  }

  public listDownloads(): ModelDownloadJob[] {
    this.ensureRecovered();
    return Array.from(this.jobs.values()).sort(
      (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
    );
  }

  public getDownload(id: string): ModelDownloadJob | null {
    this.ensureRecovered();
    return this.jobs.get(id) || null;
  }

  public getActiveCount(): number {
    this.ensureRecovered();
    return Array.from(this.jobs.values()).filter(
      (j) => j.status === 'QUEUED' || j.status === 'DOWNLOADING' || j.status === 'VERIFYING'
    ).length;
  }

  public startDownload(modelName: string): ModelDownloadJob {
    this.ensureRecovered();
    const safeName = this.inventorySvc.validateModelName(modelName);
    if (/^https?:\/\//i.test(safeName) || safeName.includes('://')) {
      throw new AppError('Arbitrary URLs are not permitted as Ollama model identifiers.', 400, 'INVALID_MODEL_NAME');
    }

    const activeForSame = Array.from(this.jobs.values()).find(
      (j) =>
        j.modelName === safeName &&
        (j.status === 'QUEUED' || j.status === 'DOWNLOADING' || j.status === 'VERIFYING')
    );
    if (activeForSame) {
      return activeForSame;
    }

    const nowMs = Date.now();
    while (this.pullTimestamps.length > 0 && nowMs - this.pullTimestamps[0] > PULL_RATE_LIMIT_WINDOW_MS) {
      this.pullTimestamps.shift();
    }
    if (this.pullTimestamps.length >= PULL_RATE_LIMIT_MAX) {
      throw new AppError(
        'Model pull rate limit exceeded. Please wait a minute before starting additional downloads.',
        429,
        'PULL_RATE_LIMITED'
      );
    }

    if (this.getActiveCount() >= MAX_CONCURRENT_DOWNLOADS) {
      throw new AppError(
        `Maximum concurrent model downloads (${MAX_CONCURRENT_DOWNLOADS}) reached. Wait for an active download to finish or cancel one.`,
        429,
        'TOO_MANY_CONCURRENT_DOWNLOADS'
      );
    }

    this.pullTimestamps.push(nowMs);
    const now = new Date(nowMs).toISOString();
    const job: ModelDownloadJob = {
      id: `dl_${randomUUID().replace(/-/g, '').slice(0, 12)}`,
      modelName: safeName,
      status: 'QUEUED',
      phase: 'Starting pull...',
      totalBytes: null,
      completedBytes: null,
      percent: null,
      indeterminate: true,
      startedAt: now,
      updatedAt: now
    };

    this.jobs.set(job.id, job);
    this.persistJob(job);
    void this.executePull(job.id);
    return job;
  }

  public cancelDownload(id: string): ModelDownloadJob {
    this.ensureRecovered();
    const job = this.jobs.get(id);
    if (!job) {
      throw new AppError(`Download job '${id}' not found.`, 404, 'DOWNLOAD_NOT_FOUND');
    }
    const ctrl = this.controllers.get(id);
    if (ctrl) {
      ctrl.abort();
      this.controllers.delete(id);
    }
    if (job.status === 'QUEUED' || job.status === 'DOWNLOADING' || job.status === 'VERIFYING') {
      job.status = 'CANCELLED';
      job.phase = 'Cancelled by user';
      job.updatedAt = new Date().toISOString();
      this.persistJob(job);
    }
    return job;
  }

  public retryDownload(id: string): ModelDownloadJob {
    this.ensureRecovered();
    const existing = this.jobs.get(id);
    if (!existing) {
      throw new AppError(`Download job '${id}' not found.`, 404, 'DOWNLOAD_NOT_FOUND');
    }
    return this.startDownload(existing.modelName);
  }

  private async executePull(jobId: string): Promise<void> {
    const job = this.jobs.get(jobId);
    if (!job) return;

    const controller = new AbortController();
    this.controllers.set(jobId, controller);

    try {
      const base = this.inventorySvc.getTrustedBaseUrl();
      job.status = 'DOWNLOADING';
      job.phase = 'Connecting to Ollama runtime...';
      job.updatedAt = new Date().toISOString();
      this.persistJob(job);

      const res = await fetch(`${base}/api/pull`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: job.modelName, stream: true }),
        signal: controller.signal
      });

      if (!res.ok || !res.body) {
        const text = await res.text().catch(() => '');
        throw new Error(text || `Ollama pull failed with HTTP ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let lastPersistMs = Date.now();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          try {
            const event = JSON.parse(trimmed) as {
              status?: string;
              total?: number;
              completed?: number;
              error?: string;
            };

            if (event.error) {
              throw new Error(event.error);
            }
            if (event.status) {
              job.phase = event.status;
            }
            if (typeof event.total === 'number' && event.total > 0) {
              job.totalBytes = event.total;
              job.completedBytes = typeof event.completed === 'number' ? event.completed : 0;
              job.percent = Math.min(100, Math.round((job.completedBytes / event.total) * 100));
              job.indeterminate = false;
            }
            job.updatedAt = new Date().toISOString();
            if (Date.now() - lastPersistMs > 1000) {
              this.persistJob(job);
              lastPersistMs = Date.now();
            }
          } catch (parseErr) {
            if (parseErr instanceof Error && !parseErr.message.includes('JSON')) {
              throw parseErr;
            }
          }
        }
      }

      if ((job.status as string) === 'CANCELLED') return;

      job.status = 'VERIFYING';
      job.phase = 'Verifying model in installed inventory...';
      job.updatedAt = new Date().toISOString();
      this.persistJob(job);

      const installed = await this.inventorySvc.listInstalledModels();
      const verified = installed.some(
        (m) => m.name === job.modelName || m.name === `${job.modelName}:latest`
      );
      if (!verified) {
        throw new Error(`Model '${job.modelName}' did not appear in installed Ollama inventory after pull.`);
      }

      job.status = 'COMPLETED';
      job.phase = 'Installed and verified';
      job.percent = 100;
      job.indeterminate = false;
      job.completedAt = new Date().toISOString();
      job.updatedAt = job.completedAt;
      this.persistJob(job);
    } catch (err: unknown) {
      if ((job.status as string) === 'CANCELLED') return;
      if (err instanceof Error && err.name === 'AbortError') {
        job.status = 'CANCELLED';
        job.phase = 'Cancelled';
      } else {
        job.status = 'FAILED';
        job.error = err instanceof Error ? err.message : 'Model download failed.';
        job.phase = 'Failed';
      }
      job.updatedAt = new Date().toISOString();
      this.persistJob(job);
    } finally {
      this.controllers.delete(jobId);
    }
  }
}

export const modelInstallService = new ModelInstallService();
