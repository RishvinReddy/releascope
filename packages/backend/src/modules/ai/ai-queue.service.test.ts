import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import Database from 'better-sqlite3';
import { runMigrations } from '../../database/migrations.js';
import { AiRepository } from '../../database/repositories/ai.repository.js';
import { AiQueueService } from './ai-queue.service.js';
import type { CommitAnalysisService } from './commit-analysis.service.js';

describe('AiQueueService — Durability, Concurrency, and Recovery Suite', () => {
  let db: Database.Database;
  let aiRepo: AiRepository;
  let mockAnalysisService: CommitAnalysisService;
  let queueService: AiQueueService;

  beforeEach(() => {
    db = new Database(':memory:');
    runMigrations(db);
    aiRepo = new AiRepository(() => db);

    mockAnalysisService = {
      analyzeCommit: vi.fn().mockResolvedValue({
        id: 'mock_an_1',
        commitSha: 'sha123'
      })
    } as unknown as CommitAnalysisService;

    queueService = new AiQueueService(aiRepo, mockAnalysisService);
  });

  afterEach(() => {
    if (db.open) {
      db.close();
    }
    vi.restoreAllMocks();
  });

  it('enforces single concurrency (concurrency = 1) across multiple pending jobs', async () => {
    let activeInferences = 0;
    let maxConcurrent = 0;

    vi.mocked(mockAnalysisService.analyzeCommit).mockImplementation(async () => {
      activeInferences++;
      if (activeInferences > maxConcurrent) {
        maxConcurrent = activeInferences;
      }
      await new Promise((resolve) => setTimeout(resolve, 30));
      activeInferences--;
      return {} as any;
    });

    await queueService.enqueueCommit({
      repoId: 1,
      repoOwner: 'org',
      repoName: 'repo',
      commitSha: 'sha_first'
    });

    await queueService.enqueueCommit({
      repoId: 1,
      repoOwner: 'org',
      repoName: 'repo',
      commitSha: 'sha_second'
    });

    // Wait for processing of both sequential items to complete
    await new Promise((resolve) => setTimeout(resolve, 350));

    expect(maxConcurrent).toBe(1);
    expect(mockAnalysisService.analyzeCommit).toHaveBeenCalledTimes(2);
  });

  it('prevents duplicate job creation for the same commit SHA', async () => {
    const job1 = await queueService.enqueueCommit({
      repoId: 10,
      repoOwner: 'octocat',
      repoName: 'testing',
      commitSha: 'duplicate_sha_123'
    });

    const job2 = await queueService.enqueueCommit({
      repoId: 10,
      repoOwner: 'octocat',
      repoName: 'testing',
      commitSha: 'duplicate_sha_123'
    });

    expect(job1.id).toBe(job2.id);
  });

  it('recovers crashed RUNNING jobs back to PENDING on server restart', () => {
    // Simulate a job that was in the middle of inference when the process crashed
    db.prepare(`
      INSERT INTO ai_analysis_jobs (id, repo_id, repo_owner, repo_name, commit_sha, status, error, created_at, started_at)
      VALUES ('job_crashed_1', 10, 'owner', 'repo', 'crashed_sha', 'RUNNING', NULL, '2026-10-31T00:00:00Z', '2026-10-31T00:00:01Z')
    `).run();

    // Re-initialize queue service (simulating backend boot)
    const newQueueService = new AiQueueService(aiRepo, mockAnalysisService);
    const recovery = newQueueService.recoverQueue();

    expect(recovery.recoveredRunning).toBe(1);
    expect(recovery.queuedPending).toBe(1);

    const recoveredRow = db.prepare('SELECT * FROM ai_analysis_jobs WHERE id = ?').get('job_crashed_1') as any;
    expect(recoveredRow.status).toBe('PENDING');
    expect(recoveredRow.error).toContain('Recovered after server restart');
  });

  it('handles failed inference without stopping the queue from processing subsequent jobs', async () => {
    vi.mocked(mockAnalysisService.analyzeCommit)
      .mockRejectedValueOnce(new Error('Model timeout'))
      .mockResolvedValueOnce({ id: 'analysis_2' } as any);

    await queueService.enqueueCommit({
      repoId: 1,
      repoOwner: 'owner',
      repoName: 'repo',
      commitSha: 'sha_failing'
    });

    await queueService.enqueueCommit({
      repoId: 1,
      repoOwner: 'owner',
      repoName: 'repo',
      commitSha: 'sha_succeeding'
    });

    await new Promise((resolve) => setTimeout(resolve, 150));

    const failedJob = aiRepo.getJobByRepoAndCommit(1, 'sha_failing');
    const successfulJob = aiRepo.getJobByRepoAndCommit(1, 'sha_succeeding');

    expect(failedJob?.status).toBe('FAILED');
    expect(failedJob?.error).toContain('Model timeout');
    expect(successfulJob?.status).toBe('COMPLETED');
  });

  it('enforces maximum retry limits to prevent infinite retry loops', async () => {
    db.prepare(`
      INSERT INTO ai_analysis_jobs (id, repo_id, repo_owner, repo_name, commit_sha, status, error, created_at)
      VALUES ('job_retry_test', 1, 'owner', 'repo', 'sha_retry', 'FAILED', 'Initial error', '2026-10-31T00:00:00Z')
    `).run();

    // 1st retry
    const res1 = await queueService.retryJob('job_retry_test');
    expect(res1).toBe(true);

    // 2nd retry
    const res2 = await queueService.retryJob('job_retry_test');
    expect(res2).toBe(true);

    // 3rd retry
    const res3 = await queueService.retryJob('job_retry_test');
    expect(res3).toBe(true);

    // 4th retry should be rejected due to exhaustion
    await expect(queueService.retryJob('job_retry_test')).rejects.toThrow('exhausted');
  });

  it('enforces maximum queue capacity bounds', async () => {
    // Fill queue to MAX_QUEUE_SIZE
    for (let i = 0; i < queueService.MAX_QUEUE_SIZE; i++) {
      db.prepare(`
        INSERT INTO ai_analysis_jobs (id, repo_id, repo_owner, repo_name, commit_sha, status, error, created_at)
        VALUES ('job_bulk_${i}', 1, 'owner', 'repo', 'sha_bulk_${i}', 'PENDING', NULL, '2026-10-31T00:00:00Z')
      `).run();
      (queueService as any).queue.push({
        jobId: `job_bulk_${i}`,
        repoId: 1,
        repoOwner: 'owner',
        repoName: 'repo',
        commitSha: `sha_bulk_${i}`
      });
    }

    // Next item should throw queue limit error
    await expect(
      queueService.enqueueCommit({
        repoId: 1,
        repoOwner: 'owner',
        repoName: 'repo',
        commitSha: 'sha_overflow'
      })
    ).rejects.toThrow('capacity limit');
  });
});
