import { aiRepository, AiRepository } from '../../database/repositories/ai.repository.js';
import { commitAnalysisService, CommitAnalysisService } from './commit-analysis.service.js';
import type { AiAnalysisJob } from '@deploypulse/shared';

interface QueueItem {
  jobId: string;
  repoId: number;
  repoOwner: string;
  repoName: string;
  commitSha: string;
  branch?: string;
}

export class AiQueueService {
  private isProcessing = false;
  private currentJob: QueueItem | null = null;
  private queue: QueueItem[] = [];
  private readonly retryCounts = new Map<string, number>();
  public readonly MAX_QUEUE_SIZE = 50;
  public readonly MAX_RETRIES = 3;

  /**
   * Check whether queue has reached capacity limit (50)
   */
  public isQueueFull(): boolean {
    return this.queue.length >= this.MAX_QUEUE_SIZE;
  }

  constructor(
    private readonly aiRepo: AiRepository = aiRepository,
    private readonly analysisService: CommitAnalysisService = commitAnalysisService
  ) {}

  /**
   * Recover queue state on application boot or crash restart:
   * 1. Resets any crashed 'RUNNING' jobs back to 'PENDING'.
   * 2. Repopulates in-memory FIFO queue from SQLite.
   * 3. Triggers single-concurrency execution loop.
   */
  public recoverQueue(): { recoveredRunning: number; queuedPending: number } {
    const recoveredRunning = this.aiRepo.resetInterruptedJobs();
    const pendingJobs = this.aiRepo.getPendingJobs(this.MAX_QUEUE_SIZE);

    let queuedPending = 0;
    for (const job of pendingJobs) {
      if (!this.queue.some((q) => q.jobId === job.id) && this.currentJob?.jobId !== job.id) {
        if (this.queue.length < this.MAX_QUEUE_SIZE) {
          this.queue.push({
            jobId: job.id,
            repoId: job.repoId,
            repoOwner: job.repoOwner,
            repoName: job.repoName,
            commitSha: job.commitSha
          });
          queuedPending++;
        }
      }
    }

    if (this.queue.length > 0) {
      this.triggerProcessing();
    }

    return { recoveredRunning, queuedPending };
  }

  /**
   * Enqueue a newly detected or manually requested commit for AI analysis
   */
  public async enqueueCommit(params: {
    repoId: number;
    repoOwner: string;
    repoName: string;
    commitSha: string;
    branch?: string;
  }): Promise<AiAnalysisJob> {
    const { repoId, repoOwner, repoName, commitSha, branch } = params;

    // Enforce bounded queue size
    if (this.queue.length >= this.MAX_QUEUE_SIZE) {
      throw new Error(`AI analysis queue capacity limit (${this.MAX_QUEUE_SIZE}) reached. Please retry shortly.`);
    }

    // Check if job already exists in SQLite
    const existingJob = this.aiRepo.getJobByRepoAndCommit(repoId, commitSha);
    if (existingJob) {
      // If failed and not currently in memory queue, check retry exhaustion
      if (existingJob.status === 'FAILED') {
        const retries = this.retryCounts.get(existingJob.id) || 0;
        if (retries >= this.MAX_RETRIES) {
          throw new Error(`Maximum retry attempts (${this.MAX_RETRIES}) exhausted for job ${existingJob.id}.`);
        }

        const item: QueueItem = {
          jobId: existingJob.id,
          repoId,
          repoOwner,
          repoName,
          commitSha,
          branch
        };
        this.aiRepo.updateJobStatus(existingJob.id, 'PENDING');
        this.queue.push(item);
        this.triggerProcessing();
        return { ...existingJob, status: 'PENDING', error: null };
      }
      return existingJob;
    }

    // Create new job
    const jobId = `job_ai_${repoId}_${commitSha.slice(0, 10)}`;
    const nowIso = new Date().toISOString();

    const job: AiAnalysisJob = {
      id: jobId,
      repoId,
      repoOwner,
      repoName,
      commitSha,
      status: 'PENDING',
      error: null,
      createdAt: nowIso,
      startedAt: null,
      completedAt: null
    };

    this.aiRepo.createJob(job);

    const item: QueueItem = {
      jobId,
      repoId,
      repoOwner,
      repoName,
      commitSha,
      branch
    };

    this.queue.push(item);
    this.triggerProcessing();

    return job;
  }

  /**
   * Get queue health and current operational metrics
   */
  public getStatus(): {
    isProcessing: boolean;
    pendingCount: number;
    currentJob: QueueItem | null;
  } {
    return {
      isProcessing: this.isProcessing,
      pendingCount: this.queue.length,
      currentJob: this.currentJob
    };
  }

  /**
   * Retry a failed job by ID, with retry exhaustion guard
   */
  public async retryJob(jobId: string): Promise<boolean> {
    const currentRetries = this.retryCounts.get(jobId) || 0;
    if (currentRetries >= this.MAX_RETRIES) {
      throw new Error(`Retry limit (${this.MAX_RETRIES}) exhausted for job ${jobId}`);
    }

    const db = (this.aiRepo as any).db;
    const row = db.prepare('SELECT * FROM ai_analysis_jobs WHERE id = ?').get(jobId);
    if (!row) {
      return false;
    }

    this.retryCounts.set(jobId, currentRetries + 1);

    const item: QueueItem = {
      jobId: row.id,
      repoId: row.repo_id,
      repoOwner: row.repo_owner,
      repoName: row.repo_name,
      commitSha: row.commit_sha
    };

    this.aiRepo.updateJobStatus(jobId, 'PENDING');
    this.queue.push(item);
    this.triggerProcessing();
    return true;
  }

  /**
   * Non-blocking trigger to process queue items with concurrency = 1
   */
  private triggerProcessing(): void {
    if (this.isProcessing) {
      return;
    }
    // Launch worker asynchronously on next event loop tick
    setImmediate(() => {
      this.processNext().catch((err) => {
        console.error('[AI Queue] Unexpected worker error:', err);
      });
    });
  }

  /**
   * Worker loop executing jobs one-at-a-time (Strict concurrency = 1)
   */
  private async processNext(): Promise<void> {
    if (this.isProcessing || this.queue.length === 0) {
      return;
    }

    this.isProcessing = true;
    const item = this.queue.shift()!;
    this.currentJob = item;

    try {
      this.aiRepo.updateJobStatus(item.jobId, 'RUNNING');
      console.log(`[AI Queue] Processing commit analysis for ${item.repoOwner}/${item.repoName}@${item.commitSha.slice(0, 7)}...`);

      await this.analysisService.analyzeCommit({
        owner: item.repoOwner,
        repo: item.repoName,
        sha: item.commitSha,
        branch: item.branch,
        repoId: item.repoId
      });

      this.aiRepo.updateJobStatus(item.jobId, 'COMPLETED');
      // Reset retry count on success
      this.retryCounts.delete(item.jobId);
      console.log(`[AI Queue] Successfully analyzed ${item.repoOwner}/${item.repoName}@${item.commitSha.slice(0, 7)}`);
    } catch (err: any) {
      const errMsg = err?.message || 'Unknown analysis error';
      console.error(`[AI Queue] Failed analyzing ${item.repoOwner}/${item.repoName}@${item.commitSha.slice(0, 7)}:`, errMsg);
      
      const currentRetries = (this.retryCounts.get(item.jobId) || 0) + 1;
      this.retryCounts.set(item.jobId, currentRetries);

      this.aiRepo.updateJobStatus(item.jobId, 'FAILED', errMsg);
    } finally {
      this.currentJob = null;
      this.isProcessing = false;

      // Continue to next item if present
      if (this.queue.length > 0) {
        this.triggerProcessing();
      }
    }
  }
}

export const aiQueueService = new AiQueueService();
