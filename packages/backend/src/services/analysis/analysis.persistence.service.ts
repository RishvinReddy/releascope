import type {
  AnalysisResult,
  EvidenceSnippet,
  FailureCategory,
  Severity,
  MatchStrength,
  AnalysesFilterQuery,
  PaginatedAnalysesResponse
} from '@deploypulse/shared';
import {
  analysisRepository,
  AnalysisRepository,
  type StoredAnalysisRecord
} from '../../database/repositories/analysis.repository.js';
import { getCategoryDisplayName } from '../analyzer/analyzer.utils.js';

export class AnalysisPersistenceService {
  constructor(private readonly repo: AnalysisRepository = analysisRepository) {}

  /**
   * Persist a completed AnalysisResult to SQLite.
   * If an analysis for (repo_owner, repo_name, run_id, job_id) already exists,
   * updates the record deterministically.
   */
  public saveAnalysis(analysis: AnalysisResult): AnalysisResult {
    const record: StoredAnalysisRecord = {
      id: analysis.id,
      repo_owner: analysis.repoOwner,
      repo_name: analysis.repoName,
      run_id: analysis.runId,
      job_id: analysis.jobId,
      workflow_name: analysis.workflowName,
      branch: analysis.branch,
      commit_sha: analysis.commitSha,
      job_name: analysis.jobName,
      failure_category: analysis.failureCategory,
      severity: analysis.severity,
      match_strength: analysis.matchStrength,
      summary: analysis.summary,
      evidence_json: JSON.stringify(analysis.evidence || []),
      recommendations_json: JSON.stringify(analysis.recommendations || []),
      is_log_truncated: analysis.isLogTruncated ? 1 : 0,
      html_url: analysis.htmlUrl,
      created_at: analysis.createdAt || new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    const saved = this.repo.upsert(record);
    return this.mapRecordToResult(saved);
  }

  /**
   * Retrieve a stored analysis record by ID.
   */
  public getAnalysisById(id: string): AnalysisResult | null {
    const record = this.repo.findById(id);
    if (!record) {
      return null;
    }
    return this.mapRecordToResult(record);
  }

  /**
   * Retrieve a stored analysis record by repository, run ID, and job ID.
   */
  public getAnalysisByJob(
    owner: string,
    repo: string,
    runId: number,
    jobId: number
  ): AnalysisResult | null {
    const record = this.repo.findByRepoRunJob(owner, repo, runId, jobId);
    if (!record) {
      return null;
    }
    return this.mapRecordToResult(record);
  }

  /**
   * Query paginated and filtered historical analysis results.
   */
  public listAnalyses(query: AnalysesFilterQuery): PaginatedAnalysesResponse {
    const page = Math.max(query.page || 1, 1);
    const perPage = Math.min(Math.max(query.perPage || 20, 1), 100);
    const sortOrder = query.sort === 'oldest' ? 'ASC' : 'DESC';

    const { records, totalCount } = this.repo.findMany({
      repoOwner: query.repoOwner,
      repoName: query.repoName,
      failureCategory: query.failureCategory,
      severity: query.severity,
      page,
      perPage,
      sortOrder
    });

    const analyses = records.map(r => this.mapRecordToResult(r));
    const totalPages = Math.ceil(totalCount / perPage) || 1;

    return {
      analyses,
      totalCount,
      page,
      perPage,
      totalPages
    };
  }

  /**
   * Deserialize database record back to typed AnalysisResult.
   */
  private mapRecordToResult(record: StoredAnalysisRecord): AnalysisResult {
    let evidence: EvidenceSnippet[] = [];
    try {
      const parsed = JSON.parse(record.evidence_json);
      evidence = Array.isArray(parsed) ? parsed : [];
    } catch {
      evidence = [];
    }

    let recommendations: string[] = [];
    try {
      const parsed = JSON.parse(record.recommendations_json);
      recommendations = Array.isArray(parsed) ? parsed : [];
    } catch {
      recommendations = [];
    }

    const failureCategory = (record.failure_category || 'UNKNOWN_ERROR') as FailureCategory;
    const severity = (record.severity || 'LOW') as Severity;
    const matchStrength = (record.match_strength || 'LOW') as MatchStrength;

    return {
      id: record.id,
      repoOwner: record.repo_owner,
      repoName: record.repo_name,
      runId: record.run_id,
      jobId: record.job_id,
      workflowName: record.workflow_name || `${record.repo_name}-workflow`,
      branch: record.branch || 'main',
      commitSha: record.commit_sha || 'unknown',
      jobName: record.job_name || 'job',
      failureCategory,
      categoryDisplayName: getCategoryDisplayName(failureCategory),
      severity,
      matchStrength,
      summary: record.summary || '',
      evidence,
      recommendations,
      createdAt: record.created_at || new Date().toISOString(),
      isLogTruncated: record.is_log_truncated === 1,
      htmlUrl: record.html_url || ''
    };
  }
}

export const analysisPersistenceService = new AnalysisPersistenceService();
