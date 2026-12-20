import { config } from '../../config.js';
import { aiRepository, AiRepository } from '../../database/repositories/ai.repository.js';
import { ollamaClient, OllamaClient } from './ollama.client.js';
import { aiQueueService, AiQueueService } from './ai-queue.service.js';
import { commitAnalysisService, CommitAnalysisService } from './commit-analysis.service.js';
import { aiSchemaValidator } from './ai-schemas.js';
import type {
  AiStatusResponse,
  AiCommitAnalysis,
  AiFinding,
  AiAnalysesResponse,
  AiCiStatus
} from '@deploypulse/shared';

export class AiService {
  constructor(
    private readonly repo: AiRepository = aiRepository,
    private readonly ollama: OllamaClient = ollamaClient,
    private readonly queue: AiQueueService = aiQueueService,
    private readonly analysis: CommitAnalysisService = commitAnalysisService
  ) {}

  /**
   * Get operational status of AI subsystem
   */
  public async getStatus(): Promise<AiStatusResponse> {
    const health = await this.ollama.checkHealth();
    const queueStats = this.repo.getQueueStats();
    const stats = this.repo.getStats();

    const activeModel = this.ollama.getTargetModel() || config.ollamaModel || 'qwen2.5-coder:3b';

    return {
      runtimeAvailable: health.status === 'READY',
      modelAvailable: health.modelLoaded,
      modelName: activeModel,
      modelVersion: activeModel,
      lastSuccessfulInferenceAt: stats.totalAnalyses > 0 ? new Date().toISOString() : null,
      queue: {
        pendingJobs: queueStats.pendingJobs,
        runningJobs: queueStats.runningJobs,
        completedJobs: queueStats.completedJobs,
        failedJobs: queueStats.failedJobs
      },
      stats: {
        totalAnalyses: stats.totalAnalyses,
        totalFindings: stats.totalFindings,
        criticalFindings: stats.criticalFindings,
        highFindings: stats.highFindings,
        mediumFindings: stats.mediumFindings,
        lowFindings: stats.lowFindings
      }
    };
  }

  /**
   * Enqueue a commit for asynchronous background review
   */
  public async enqueueCommit(params: {
    repoId: number;
    repoOwner: string;
    repoName: string;
    commitSha: string;
    branch?: string;
  }) {
    return this.queue.enqueueCommit(params);
  }

  /**
   * Execute immediate on-demand analysis for a commit
   */
  public async analyzeCommitDirect(params: {
    owner: string;
    repo: string;
    sha: string;
    branch?: string;
    repoId?: number;
    forceRefresh?: boolean;
  }): Promise<AiCommitAnalysis> {
    return this.analysis.analyzeCommit(params);
  }

  /**
   * Retrieve single analysis record by ID
   */
  public getAnalysisById(id: string): AiCommitAnalysis | null {
    return this.repo.getAnalysisById(id);
  }

  /**
   * Retrieve analysis record by repo and commit SHA
   */
  public getAnalysisByRepoAndSha(owner: string, repo: string, sha: string): AiCommitAnalysis | null {
    return this.repo.getAnalysisByRepoAndSha(owner, repo, sha);
  }

  /**
   * List paginated commit analyses
   */
  public listAnalyses(params?: {
    repoOwner?: string;
    repoName?: string;
    page?: number;
    perPage?: number;
  }): AiAnalysesResponse {
    const page = params?.page ?? 1;
    const perPage = params?.perPage ?? 20;

    const result = this.repo.listAnalyses({
      repoOwner: params?.repoOwner,
      repoName: params?.repoName,
      page,
      perPage
    });

    return {
      analyses: result.analyses,
      totalCount: result.totalCount,
      page,
      perPage
    };
  }

  /**
   * List code findings across all analyses
   */
  public listFindings(params?: {
    analysisId?: string;
    severity?: string;
    category?: string;
    limit?: number;
  }): AiFinding[] {
    return this.repo.listFindings(params || {});
  }

  /**
   * Retry failed analysis job
   */
  public async retryJob(jobId: string): Promise<boolean> {
    return this.queue.retryJob(jobId);
  }

  /**
   * Correlate completed workflow run with existing commit analysis and advance lifecycle
   */
  public correlateWorkflowRun(params: {
    owner: string;
    repo: string;
    sha: string;
    runId: number;
    workflowName: string;
    conclusion: string | null;
  }): void {
    const analysis = this.repo.getAnalysisByRepoAndSha(params.owner, params.repo, params.sha);
    if (!analysis) {
      return;
    }

    const ciStatus: AiCiStatus = params.conclusion === 'success'
      ? 'SUCCESS'
      : params.conclusion === 'failure'
      ? 'FAILURE'
      : 'NO_WORKFLOW';

    // Apply Deterministic Policy Gate: If CI failed, enforce that READY_TO_SHIP cannot stand
    let updatedFinalAssessment = analysis.finalAssessment;
    if (ciStatus === 'FAILURE' && analysis.finalAssessment?.status === 'READY_TO_SHIP') {
      const gated = aiSchemaValidator.applyPolicyGate(analysis.finalAssessment, {
        ciStatus: 'FAILURE',
        ciWorkflowName: params.workflowName,
        ciRunId: params.runId
      });
      updatedFinalAssessment = gated.finalAssessment;
    }

    this.repo.updateAnalysisLifecycle(analysis.id, 'CI_VERIFIED', {
      ciStatus,
      ciWorkflowName: params.workflowName,
      ciRunId: params.runId,
      finalAssessment: updatedFinalAssessment
    });
  }
}

export const aiService = new AiService();
