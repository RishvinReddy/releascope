import type Database from 'better-sqlite3';
import { getDatabase } from '../database.js';
import { aiSchemaValidator } from '../../modules/ai/ai-schemas.js';
import { analysisRepository, AnalysisRepository } from './analysis.repository.js';
import { directionalDiffGrounder } from '../../modules/ai/diff-grounder.js';
import type {
  AiCommitAnalysis,
  AiFinding,
  AiAnalysisJob,
  AiLifecycleStage,
  AiCiStatus,
  AiDeploymentStatus,
  DeterministicDiagnosticItem,
  GroundedDiffSummary
} from '@deploypulse/shared';

export interface StoredAiJobRow {
  id: string;
  repo_id: number;
  repo_owner: string;
  repo_name: string;
  commit_sha: string;
  status: string;
  error: string | null;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
}

export interface StoredAiAnalysisRow {
  id: string;
  repo_id: number;
  repo_owner: string;
  repo_name: string;
  commit_sha: string;
  parent_sha: string | null;
  branch: string;
  commit_message: string;
  author_name: string;
  commit_timestamp: string;
  model_name: string;
  model_version: string;
  lifecycle_stage: string;
  commit_summary_json: string;
  functional_changes_json: string;
  architecture_review_json: string;
  ci_status: string;
  ci_workflow_name: string | null;
  ci_run_id: number | null;
  ci_job_failures_count: number;
  deterministic_correlation_json: string | null;
  directional_diff_json?: string | null;
  deployment_status: string;
  deployment_environment: string | null;
  deployment_details: string | null;
  final_assessment_json: string;
  limitations_json: string;
  created_at: string;
  updated_at: string;
}

export interface StoredAiFindingRow {
  id: string;
  analysis_id: string;
  title: string;
  category: string;
  severity: string;
  confidence: string;
  file_path: string;
  line_start: number | null;
  line_end: number | null;
  evidence: string;
  explanation: string;
  why_it_matters: string | null;
  recommendation: string;
  suggested_patch: string | null;
  verification_json: string;
  remediation_status: string | null;
  remediation_reason: string | null;
  remediation_checks_json: string | null;
  requires_human_review: number | null;
  created_at: string;
}

export class AiRepository {
  constructor(
    private readonly dbProvider: () => Database.Database = getDatabase,
    private readonly analysisRepo: AnalysisRepository = analysisRepository
  ) {}

  private get db(): Database.Database {
    return this.dbProvider();
  }

  // ============================================================================
  // Job Operations
  // ============================================================================

  public createJob(job: AiAnalysisJob): void {
    const stmt = this.db.prepare(`
      INSERT INTO ai_analysis_jobs (
        id, repo_id, repo_owner, repo_name, commit_sha, status, error, created_at, started_at, completed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      job.id,
      job.repoId,
      job.repoOwner,
      job.repoName,
      job.commitSha,
      job.status,
      job.error,
      job.createdAt,
      job.startedAt,
      job.completedAt
    );
  }

  public updateJobStatus(
    id: string,
    status: AiAnalysisJob['status'],
    error?: string | null
  ): void {
    const now = new Date().toISOString();
    if (status === 'RUNNING') {
      this.db.prepare(`
        UPDATE ai_analysis_jobs
        SET status = ?, started_at = ?
        WHERE id = ?
      `).run(status, now, id);
    } else if (status === 'COMPLETED' || status === 'FAILED' || status === 'WAITING_FOR_MODEL') {
      this.db.prepare(`
        UPDATE ai_analysis_jobs
        SET status = ?, error = ?, completed_at = ?
        WHERE id = ?
      `).run(status, error ?? null, now, id);
    } else {
      this.db.prepare(`
        UPDATE ai_analysis_jobs
        SET status = ?, error = ?
        WHERE id = ?
      `).run(status, error ?? null, id);
    }
  }

  public getJobByRepoAndCommit(repoId: number, commitSha: string): AiAnalysisJob | null {
    const row = this.db.prepare(`
      SELECT * FROM ai_analysis_jobs
      WHERE repo_id = ? AND commit_sha = ?
      ORDER BY created_at DESC
      LIMIT 1
    `).get(repoId, commitSha) as StoredAiJobRow | undefined;

    return row ? this.mapStoredJob(row) : null;
  }

  public getPendingJobs(limit = 10): AiAnalysisJob[] {
    const rows = this.db.prepare(`
      SELECT * FROM ai_analysis_jobs
      WHERE status IN ('PENDING', 'WAITING_FOR_MODEL')
      ORDER BY created_at ASC
      LIMIT ?
    `).all(limit) as StoredAiJobRow[];

    return rows.map((r) => this.mapStoredJob(r));
  }

  public resetInterruptedJobs(): number {
    const info = this.db.prepare(`
      UPDATE ai_analysis_jobs
      SET status = 'PENDING', error = 'Recovered after server restart'
      WHERE status = 'RUNNING'
    `).run();
    return info.changes;
  }

  public getQueueStats(): {
    pendingJobs: number;
    runningJobs: number;
    completedJobs: number;
    failedJobs: number;
  } {
    const rows = this.db.prepare(`
      SELECT status, COUNT(*) as count
      FROM ai_analysis_jobs
      GROUP BY status
    `).all() as Array<{ status: string; count: number }>;

    const map = new Map(rows.map((r) => [r.status, r.count]));

    return {
      pendingJobs: (map.get('PENDING') || 0) + (map.get('WAITING_FOR_MODEL') || 0),
      runningJobs: map.get('RUNNING') || 0,
      completedJobs: map.get('COMPLETED') || 0,
      failedJobs: map.get('FAILED') || 0
    };
  }

  // ============================================================================
  // Commit Analysis Operations
  // ============================================================================

  public saveCommitAnalysis(analysis: AiCommitAnalysis): void {
    // Defense-in-depth: Ensure Deterministic Policy Gate is enforced before persistence
    if (analysis.ciStatus === 'FAILURE' && analysis.finalAssessment?.status === 'READY_TO_SHIP') {
      const gated = aiSchemaValidator.applyPolicyGate(analysis.finalAssessment, {
        ciStatus: analysis.ciStatus,
        ciWorkflowName: analysis.ciWorkflowName,
        ciRunId: analysis.ciRunId
      });
      analysis.finalAssessment = gated.finalAssessment;
    }

    const saveTx = this.db.transaction(() => {
      // 1. Insert or Replace Analysis record
      const stmt = this.db.prepare(`
        INSERT INTO ai_commit_analyses (
          id, repo_id, repo_owner, repo_name, commit_sha, parent_sha, branch,
          commit_message, author_name, commit_timestamp, model_name, model_version,
          lifecycle_stage, commit_summary_json, functional_changes_json, architecture_review_json,
          ci_status, ci_workflow_name, ci_run_id, ci_job_failures_count, deterministic_correlation_json,
          directional_diff_json,
          deployment_status, deployment_environment, deployment_details, final_assessment_json,
          limitations_json, created_at, updated_at
        ) VALUES (
          ?, ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?,
          ?, ?, ?, ?,
          ?, ?, ?, ?, ?,
          ?,
          ?, ?, ?, ?,
          ?, ?, ?
        )
        ON CONFLICT(repo_id, commit_sha) DO UPDATE SET
          lifecycle_stage = excluded.lifecycle_stage,
          commit_summary_json = excluded.commit_summary_json,
          functional_changes_json = excluded.functional_changes_json,
          architecture_review_json = excluded.architecture_review_json,
          ci_status = excluded.ci_status,
          ci_workflow_name = excluded.ci_workflow_name,
          ci_run_id = excluded.ci_run_id,
          ci_job_failures_count = excluded.ci_job_failures_count,
          deterministic_correlation_json = excluded.deterministic_correlation_json,
          directional_diff_json = excluded.directional_diff_json,
          deployment_status = excluded.deployment_status,
          deployment_environment = excluded.deployment_environment,
          deployment_details = excluded.deployment_details,
          final_assessment_json = excluded.final_assessment_json,
          limitations_json = excluded.limitations_json,
          updated_at = excluded.updated_at
      `);

      stmt.run(
        analysis.id,
        analysis.repoId,
        analysis.repoOwner,
        analysis.repoName,
        analysis.commitSha,
        analysis.parentSha,
        analysis.branch,
        analysis.commitMessage,
        analysis.authorName,
        analysis.commitTimestamp,
        analysis.modelName,
        analysis.modelVersion,
        analysis.lifecycleStage,
        JSON.stringify(analysis.commitSummary),
        JSON.stringify(analysis.functionalChanges),
        JSON.stringify(analysis.architectureReview),
        analysis.ciStatus,
        analysis.ciWorkflowName || null,
        analysis.ciRunId || null,
        analysis.ciJobFailuresCount || 0,
        analysis.deterministicCorrelation ? JSON.stringify(analysis.deterministicCorrelation) : null,
        analysis.directionalDiff ? JSON.stringify(analysis.directionalDiff) : null,
        analysis.deploymentStatus,
        analysis.deploymentEnvironment || null,
        analysis.deploymentDetails || null,
        JSON.stringify(analysis.finalAssessment),
        JSON.stringify(analysis.limitations || []),
        analysis.createdAt,
        analysis.updatedAt
      );

      // 2. Clear old findings for this analysis ID
      this.db.prepare('DELETE FROM ai_findings WHERE analysis_id = ?').run(analysis.id);

      // 3. Insert new findings
      if (analysis.findings && analysis.findings.length > 0) {
        const insertFinding = this.db.prepare(`
          INSERT INTO ai_findings (
            id, analysis_id, title, category, severity, confidence,
            file_path, line_start, line_end, evidence, explanation,
            why_it_matters, recommendation, suggested_patch, verification_json,
            remediation_status, remediation_reason, remediation_checks_json, requires_human_review,
            created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        for (let i = 0; i < analysis.findings.length; i++) {
          const finding = analysis.findings[i];
          const scopedFindingId = finding.id && finding.id.startsWith(analysis.id)
            ? finding.id
            : `${analysis.id}_${finding.id || `f${i + 1}`}`;

          insertFinding.run(
            scopedFindingId,
            analysis.id,
            finding.title,
            finding.category,
            finding.severity,
            finding.confidence,
            finding.filePath,
            finding.lineStart,
            finding.lineEnd,
            finding.evidence,
            finding.explanation,
            finding.whyItMatters || null,
            finding.recommendation,
            finding.suggestedPatch || null,
            JSON.stringify(finding.verification || []),
            finding.remediationStatus || null,
            finding.remediationReason || null,
            finding.remediationChecks ? JSON.stringify(finding.remediationChecks) : null,
            finding.requiresHumanReview !== undefined ? (finding.requiresHumanReview ? 1 : 0) : 1,
            analysis.updatedAt
          );
        }
      }
    });

    saveTx();
  }

  public updateAnalysisLifecycle(
    id: string,
    stage: AiLifecycleStage,
    updates?: {
      ciStatus?: AiCiStatus;
      ciWorkflowName?: string;
      ciRunId?: number;
      ciJobFailuresCount?: number;
      deterministicCorrelation?: any;
      deploymentStatus?: AiDeploymentStatus;
      deploymentEnvironment?: string;
      deploymentDetails?: string;
      finalAssessment?: any;
    }
  ): void {
    const now = new Date().toISOString();
    const sets = ['lifecycle_stage = ?', 'updated_at = ?'];
    const values: any[] = [stage, now];

    if (updates?.ciStatus) {
      sets.push('ci_status = ?');
      values.push(updates.ciStatus);
    }
    if (updates?.ciWorkflowName !== undefined) {
      sets.push('ci_workflow_name = ?');
      values.push(updates.ciWorkflowName);
    }
    if (updates?.ciRunId !== undefined) {
      sets.push('ci_run_id = ?');
      values.push(updates.ciRunId);
    }
    if (updates?.ciJobFailuresCount !== undefined) {
      sets.push('ci_job_failures_count = ?');
      values.push(updates.ciJobFailuresCount);
    }
    if (updates?.deterministicCorrelation !== undefined) {
      sets.push('deterministic_correlation_json = ?');
      values.push(JSON.stringify(updates.deterministicCorrelation));
    }
    if (updates?.deploymentStatus) {
      sets.push('deployment_status = ?');
      values.push(updates.deploymentStatus);
    }
    if (updates?.deploymentEnvironment !== undefined) {
      sets.push('deployment_environment = ?');
      values.push(updates.deploymentEnvironment);
    }
    if (updates?.deploymentDetails !== undefined) {
      sets.push('deployment_details = ?');
      values.push(updates.deploymentDetails);
    }
    if (updates?.finalAssessment) {
      sets.push('final_assessment_json = ?');
      values.push(JSON.stringify(updates.finalAssessment));
    }

    values.push(id);
    this.db.prepare(`UPDATE ai_commit_analyses SET ${sets.join(', ')} WHERE id = ?`).run(...values);
  }

  public getAnalysisById(id: string): AiCommitAnalysis | null {
    const row = this.db.prepare('SELECT * FROM ai_commit_analyses WHERE id = ?').get(id) as StoredAiAnalysisRow | undefined;
    if (!row) return null;

    const findings = this.getFindingsByAnalysisId(id);
    return this.mapStoredAnalysis(row, findings);
  }

  public getAnalysisByRepoAndSha(
    repoOwner: string,
    repoName: string,
    commitSha: string
  ): AiCommitAnalysis | null {
    const row = this.db.prepare(`
      SELECT * FROM ai_commit_analyses
      WHERE repo_owner = ? COLLATE NOCASE AND repo_name = ? COLLATE NOCASE AND commit_sha = ?
    `).get(repoOwner, repoName, commitSha) as StoredAiAnalysisRow | undefined;

    if (!row) return null;
    const findings = this.getFindingsByAnalysisId(row.id);
    return this.mapStoredAnalysis(row, findings);
  }

  public listAnalyses(params: {
    repoOwner?: string;
    repoName?: string;
    page: number;
    perPage: number;
  }): { analyses: AiCommitAnalysis[]; totalCount: number } {
    const page = Math.max(params.page, 1);
    const perPage = Math.min(Math.max(params.perPage, 1), 100);
    const offset = (page - 1) * perPage;

    let whereClause = '';
    const args: any[] = [];

    if (params.repoOwner && params.repoName) {
      whereClause = 'WHERE repo_owner = ? COLLATE NOCASE AND repo_name = ? COLLATE NOCASE';
      args.push(params.repoOwner, params.repoName);
    } else if (params.repoOwner) {
      whereClause = 'WHERE repo_owner = ? COLLATE NOCASE';
      args.push(params.repoOwner);
    }

    const countRow = this.db.prepare(`SELECT COUNT(*) as count FROM ai_commit_analyses ${whereClause}`).get(...args) as { count: number };
    const totalCount = countRow?.count || 0;

    const rows = this.db.prepare(`
      SELECT * FROM ai_commit_analyses
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?
    `).all(...args, perPage, offset) as StoredAiAnalysisRow[];

    const analyses = rows.map((r) => {
      const findings = this.getFindingsByAnalysisId(r.id);
      return this.mapStoredAnalysis(r, findings);
    });

    return { analyses, totalCount };
  }

  public getStats(): {
    totalAnalyses: number;
    totalFindings: number;
    criticalFindings: number;
    highFindings: number;
    mediumFindings: number;
    lowFindings: number;
  } {
    const totalAnalyses = (this.db.prepare('SELECT COUNT(*) as count FROM ai_commit_analyses').get() as any)?.count || 0;
    const totalFindings = (this.db.prepare('SELECT COUNT(*) as count FROM ai_findings').get() as any)?.count || 0;

    const severityRows = this.db.prepare(`
      SELECT severity, COUNT(*) as count
      FROM ai_findings
      GROUP BY severity
    `).all() as Array<{ severity: string; count: number }>;

    const map = new Map(severityRows.map((r) => [r.severity, r.count]));

    return {
      totalAnalyses,
      totalFindings,
      criticalFindings: map.get('CRITICAL') || 0,
      highFindings: map.get('HIGH') || 0,
      mediumFindings: map.get('MEDIUM') || 0,
      lowFindings: map.get('LOW') || 0
    };
  }

  public listFindings(params: { severity?: string; category?: string; limit?: number }): AiFinding[] {
    const limit = Math.min(params.limit || 50, 100);
    const where: string[] = [];
    const args: any[] = [];

    if (params.severity) {
      where.push('severity = ?');
      args.push(params.severity);
    }
    if (params.category) {
      where.push('category = ?');
      args.push(params.category);
    }

    const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const rows = this.db.prepare(`
      SELECT * FROM ai_findings
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT ?
    `).all(...args, limit) as StoredAiFindingRow[];

    return rows.map((r) => this.mapStoredFinding(r));
  }

  // ============================================================================
  // Helpers
  // ============================================================================

  private getFindingsByAnalysisId(analysisId: string): AiFinding[] {
    const rows = this.db.prepare(`
      SELECT * FROM ai_findings
      WHERE analysis_id = ?
      ORDER BY CASE severity
        WHEN 'CRITICAL' THEN 1
        WHEN 'HIGH' THEN 2
        WHEN 'MEDIUM' THEN 3
        WHEN 'LOW' THEN 4
        ELSE 5
      END ASC, created_at ASC
    `).all(analysisId) as StoredAiFindingRow[];

    return rows.map((r) => this.mapStoredFinding(r));
  }

  private mapStoredJob(row: StoredAiJobRow): AiAnalysisJob {
    return {
      id: row.id,
      repoId: row.repo_id,
      repoOwner: row.repo_owner,
      repoName: row.repo_name,
      commitSha: row.commit_sha,
      status: row.status as AiAnalysisJob['status'],
      error: row.error,
      createdAt: row.created_at,
      startedAt: row.started_at,
      completedAt: row.completed_at
    };
  }

  private mapStoredFinding(row: StoredAiFindingRow): AiFinding {
    let verification: string[] = [];
    try {
      verification = JSON.parse(row.verification_json);
    } catch {}

    let remediationChecks: any = undefined;
    if (row.remediation_checks_json) {
      try {
        remediationChecks = JSON.parse(row.remediation_checks_json);
      } catch {}
    }

    return {
      id: row.id,
      title: row.title,
      category: row.category as any,
      severity: row.severity as any,
      confidence: row.confidence as any,
      filePath: row.file_path,
      lineStart: row.line_start,
      lineEnd: row.line_end,
      evidence: row.evidence,
      explanation: row.explanation,
      whyItMatters: row.why_it_matters || undefined,
      recommendation: row.recommendation,
      suggestedPatch: row.suggested_patch,
      verification,
      remediationStatus: (row.remediation_status as any) || undefined,
      remediationReason: row.remediation_reason || undefined,
      remediationChecks,
      requiresHumanReview: row.requires_human_review !== null ? Boolean(row.requires_human_review) : true
    };
  }

  private mapStoredAnalysis(row: StoredAiAnalysisRow, findings: AiFinding[]): AiCommitAnalysis {
    let commitSummary = { title: 'Commit Analysis', description: row.commit_message, filesChanged: 0, changeType: ['other' as const] };
    let functionalChanges: any[] = [];
    let architectureReview = { assessment: 'Standard commit analysis', concerns: [] };
    let finalAssessment = { status: 'REVIEW_REQUIRED' as const, summary: 'Awaiting human review' };
    let limitations: string[] = [];
    let deterministicCorrelation: any = undefined;
    let directionalDiff: GroundedDiffSummary | undefined = undefined;

    try { commitSummary = JSON.parse(row.commit_summary_json); } catch {}
    try { functionalChanges = JSON.parse(row.functional_changes_json); } catch {}
    try { architectureReview = JSON.parse(row.architecture_review_json); } catch {}
    try { finalAssessment = JSON.parse(row.final_assessment_json); } catch {}
    try { limitations = JSON.parse(row.limitations_json); } catch {}
    if (row.deterministic_correlation_json) {
      try { deterministicCorrelation = JSON.parse(row.deterministic_correlation_json); } catch {}
    }
    if (row.directional_diff_json) {
      try { directionalDiff = JSON.parse(row.directional_diff_json); } catch {}
    }

    // Enrich deterministic diagnostics from analysis repository if not already stored
    try {
      const records = this.analysisRepo.findByCommitSha(row.commit_sha);
      if (records && records.length > 0) {
        const diagnostics: DeterministicDiagnosticItem[] = records.map((r) => {
          let evidence = [];
          try { evidence = JSON.parse(r.evidence_json); } catch {}
          return {
            id: r.id,
            jobId: r.job_id,
            jobName: r.job_name,
            workflowName: r.workflow_name,
            runId: r.run_id,
            failureCategory: r.failure_category,
            severity: r.severity,
            matchStrength: r.match_strength,
            summary: r.summary,
            evidence: Array.isArray(evidence) ? evidence : [],
            htmlUrl: r.html_url
          };
        });

        if (!deterministicCorrelation) {
          deterministicCorrelation = {
            hasDeterministicMatch: true,
            primaryCategory: records[0].failure_category,
            correlationSummary: `${records.length} runner log failure(s) diagnosed: ${records[0].summary}`,
            diagnostics
          };
        } else if (!deterministicCorrelation.diagnostics || deterministicCorrelation.diagnostics.length === 0) {
          deterministicCorrelation.diagnostics = diagnostics;
        }
      }
    } catch {}

    // Fallback directional diff reconstruction from findings if not stored
    if (!directionalDiff && findings && findings.length > 0) {
      for (const f of findings) {
        if (f.filePath && f.evidence) {
          try {
            const raw = `diff --git a/${f.filePath} b/${f.filePath}\n--- a/${f.filePath}\n+++ b/${f.filePath}\n${f.evidence}`;
            const parsed = directionalDiffGrounder.parseCommitDiff(raw);
            if (parsed && parsed.files.length > 0 && parsed.hasOperatorChanges) {
              directionalDiff = {
                files: parsed.files.map((file) => ({
                  oldPath: file.oldPath,
                  newPath: file.newPath,
                  changeType: file.changeType,
                  hunks: file.hunks.map((h) => ({
                    header: h.header,
                    oldStart: h.oldStart,
                    newStart: h.newStart,
                    previousCode: h.previousCode,
                    introducedCode: h.introducedCode,
                    operatorDeltas: h.operatorDeltas
                  })),
                  allOperatorDeltas: file.allOperatorDeltas
                })),
                totalFiles: parsed.totalFiles,
                totalHunks: parsed.totalHunks,
                hasOperatorChanges: parsed.hasOperatorChanges,
                formattedExplanation: parsed.formattedExplanation
              };
              break;
            }
          } catch {}
        }
      }
    }

    return {
      id: row.id,
      repoId: row.repo_id,
      repoOwner: row.repo_owner,
      repoName: row.repo_name,
      commitSha: row.commit_sha,
      parentSha: row.parent_sha,
      branch: row.branch,
      commitMessage: row.commit_message,
      authorName: row.author_name,
      commitTimestamp: row.commit_timestamp,
      modelName: row.model_name,
      modelVersion: row.model_version,
      lifecycleStage: row.lifecycle_stage as any,
      commitSummary,
      functionalChanges,
      findings,
      architectureReview,
      ciStatus: row.ci_status as any,
      ciWorkflowName: row.ci_workflow_name || undefined,
      ciRunId: row.ci_run_id || undefined,
      ciJobFailuresCount: row.ci_job_failures_count,
      deterministicCorrelation,
      directionalDiff,
      deploymentStatus: row.deployment_status as any,
      deploymentEnvironment: row.deployment_environment || undefined,
      deploymentDetails: row.deployment_details || undefined,
      finalAssessment,
      limitations,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }
}

export const aiRepository = new AiRepository();

