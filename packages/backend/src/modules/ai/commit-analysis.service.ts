import { config } from '../../config.js';
import { githubClient, GitHubClient } from '../../services/github/github.client.js';
import { aiRepository, AiRepository } from '../../database/repositories/ai.repository.js';
import { analysisRepository, AnalysisRepository } from '../../database/repositories/analysis.repository.js';
import { monitoringRepository, MonitoringRepository } from '../../database/repositories/monitoring.repository.js';
import { ollamaClient, OllamaClient } from './ollama.client.js';
import { aiSanitizer, AiSanitizer } from './ai.sanitizer.js';
import { AI_SYSTEM_PROMPT, buildCommitPrompt } from './ai-prompts.js';
import { aiSchemaValidator, AiSchemaValidator } from './ai-schemas.js';
import { directionalDiffGrounder, DirectionalDiffGrounder } from './diff-grounder.js';
import { remediationValidator, RemediationValidator } from './remediation-validator.js';
import type {
  AiCommitAnalysis,
  AiLifecycleStage,
  AiCiStatus,
  AiDeploymentStatus,
  ChangedFileDetail
} from '@deploypulse/shared';

export interface RawCommitResponse {
  sha: string;
  commit: {
    author: {
      name: string;
      email: string;
      date: string;
    };
    message: string;
  };
  parents: Array<{ sha: string }>;
  stats?: {
    total: number;
    additions: number;
    deletions: number;
  };
  files?: Array<{
    filename: string;
    status: string;
    additions: number;
    deletions: number;
    changes: number;
    patch?: string;
  }>;
}

export interface RawWorkflowRunsResponse {
  total_count: number;
  workflow_runs: Array<{
    id: number;
    name: string;
    head_sha: string;
    status: string;
    conclusion: string | null;
    html_url: string;
    created_at: string;
    updated_at: string;
  }>;
}

export class CommitAnalysisService {
  constructor(
    private readonly client: GitHubClient = githubClient,
    private readonly aiRepo: AiRepository = aiRepository,
    private readonly analysisRepo: AnalysisRepository = analysisRepository,
    private readonly monRepo: MonitoringRepository = monitoringRepository,
    private readonly ollama: OllamaClient = ollamaClient,
    private readonly sanitizer: AiSanitizer = aiSanitizer,
    private readonly validator: AiSchemaValidator = aiSchemaValidator,
    private readonly diffGrounder: DirectionalDiffGrounder = directionalDiffGrounder,
    private readonly remediationVal: RemediationValidator = remediationValidator
  ) {}

  /**
   * Run full AI Commit Intelligence analysis on a specific commit
   */
  public async analyzeCommit(params: {
    owner: string;
    repo: string;
    sha: string;
    branch?: string;
    repoId?: number;
    forceRefresh?: boolean;
  }): Promise<AiCommitAnalysis> {
    const { owner, repo, sha, forceRefresh = false } = params;

    // 1. Check if analysis already exists in SQLite (unless force refresh requested)
    if (!forceRefresh) {
      const existing = this.aiRepo.getAnalysisByRepoAndSha(owner, repo, sha);
      if (existing) {
        return existing;
      }
    }

    // 2. Resolve repository ID if not supplied
    let repoId = params.repoId;
    let branch = params.branch || 'main';

    if (!repoId) {
      const storedRepos = this.monRepo.getAllRepositories();
      const match = storedRepos.find(
        (r) => r.repo_owner.toLowerCase() === owner.toLowerCase() && r.repo_name.toLowerCase() === repo.toLowerCase()
      );
      if (match) {
        repoId = match.repo_id;
        branch = match.default_branch || branch;
      } else {
        // Fallback synthetic repoId from string hash
        repoId = Math.abs(this.hashString(`${owner}/${repo}`)) % 1000000;
      }
    }

    // 3. Fetch full commit payload from GitHub API
    const commitEndpoint = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits/${encodeURIComponent(sha)}`;
    const commitRes = await this.client.get<RawCommitResponse>(commitEndpoint);
    const commitData = commitRes.data;

    const commitMessage = commitData.commit?.message || 'No commit message';
    const authorName = commitData.commit?.author?.name || 'Unknown Author';
    const commitTimestamp = commitData.commit?.author?.date || new Date().toISOString();
    const parentSha = commitData.parents && commitData.parents.length > 0 ? commitData.parents[0].sha : null;

    const rawFiles: ChangedFileDetail[] = (commitData.files || []).map((f) => ({
      filename: f.filename,
      status: f.status,
      additions: f.additions,
      deletions: f.deletions,
      changes: f.changes,
      patch: f.patch
    }));

    // 4. Retrieve any deterministic 47-rule diagnostic results for this commit from SQLite
    const deterministicDiagnostics = this.analysisRepo.findByCommitSha(sha);

    // 5. Query GitHub Actions workflow runs for this commit
    let ciStatus: AiCiStatus = 'NO_WORKFLOW';
    let ciWorkflowName: string | undefined;
    let ciRunId: number | undefined;
    let ciJobFailuresCount = 0;

    try {
      const runsRes = await this.client.get<RawWorkflowRunsResponse>(
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions/runs`,
        { head_sha: sha, per_page: 5 }
      );

      if (runsRes.data && Array.isArray(runsRes.data.workflow_runs) && runsRes.data.workflow_runs.length > 0) {
        const latestRun = runsRes.data.workflow_runs[0];
        ciWorkflowName = latestRun.name;
        ciRunId = latestRun.id;

        if (latestRun.conclusion === 'success') {
          ciStatus = 'SUCCESS';
        } else if (latestRun.conclusion === 'failure') {
          ciStatus = 'FAILURE';
        } else if (latestRun.status === 'in_progress') {
          ciStatus = 'IN_PROGRESS';
        } else if (latestRun.status === 'queued') {
          ciStatus = 'QUEUED';
        } else {
          ciStatus = 'NO_WORKFLOW';
        }
      }
    } catch {
      // If workflow runs query fails or rate-limited, fall back to stored diagnostics
      if (deterministicDiagnostics.length > 0) {
        ciStatus = 'FAILURE';
        ciWorkflowName = deterministicDiagnostics[0].workflow_name;
        ciRunId = deterministicDiagnostics[0].run_id;
      }
    }

    if (deterministicDiagnostics.length > 0) {
      ciJobFailuresCount = deterministicDiagnostics.length;
      if (ciStatus === 'NO_WORKFLOW') {
        ciStatus = 'FAILURE';
      }
    }

    // 6. Explicit deployment check from GitHub Deployments API: never hallucinate deployment!
    let deploymentStatus: AiDeploymentStatus = 'UNKNOWN_OR_NOT_CONFIGURED';
    let deploymentEnvironment: string | undefined;
    let deploymentDetails = 'DEPLOYMENT STATUS UNKNOWN / NOT CONFIGURED: No active GitHub Deployment or target release environment registered for this commit.';

    try {
      const depRes = await this.client.get<Array<{ id: number; environment: string; creator?: { login: string } }>>(
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/deployments`,
        { sha }
      );

      if (depRes.data && Array.isArray(depRes.data) && depRes.data.length > 0) {
        const latestDep = depRes.data[0];
        deploymentEnvironment = latestDep.environment;

        // Query deployment statuses
        const statusRes = await this.client.get<Array<{ state: string; description?: string; environment_url?: string }>>(
          `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/deployments/${latestDep.id}/statuses`
        );

        if (statusRes.data && Array.isArray(statusRes.data) && statusRes.data.length > 0) {
          const st = statusRes.data[0];
          if (st.state === 'success') {
            deploymentStatus = 'SUCCESS';
            deploymentDetails = `Deployment succeeded to ${deploymentEnvironment} via ${latestDep.creator?.login || 'deployment provider'}${st.environment_url ? ` (${st.environment_url})` : ''}.`;
          } else if (st.state === 'failure' || st.state === 'error') {
            deploymentStatus = 'FAILURE';
            deploymentDetails = `Deployment failed for ${deploymentEnvironment}: ${st.description || 'Failure reported by provider'}.`;
          } else if (st.state === 'in_progress' || st.state === 'queued') {
            deploymentStatus = 'IN_PROGRESS';
            deploymentDetails = `Deployment currently in progress to ${deploymentEnvironment}.`;
          }
        }
      }
    } catch {
      // Fallback to explicit unconfigured state
    }

    // 7. Sanitize and bound commit diffs
    const sanitizedDiff = this.sanitizer.sanitizeCommitDiff(rawFiles);

    // Parse directional diff for grounding and remediation validation
    const rawDiffCombined = rawFiles
      .map((f) => `diff --git a/${f.filename} b/${f.filename}\n--- a/${f.filename}\n+++ b/${f.filename}\n${f.patch || ''}`)
      .join('\n');
    const groundedDiff = this.diffGrounder.parseCommitDiff(rawDiffCombined);

    // 8. Construct LLM prompt
    const prompt = buildCommitPrompt({
      repoOwner: owner,
      repoName: repo,
      commitSha: sha,
      parentSha,
      branch,
      commitMessage,
      authorName,
      commitTimestamp,
      sanitizedDiff,
      ciDiagnostics: deterministicDiagnostics,
      workflowName: ciWorkflowName,
      ciStatus
    });

    // 9. Call local Ollama Qwen2.5-Coder model
    const chatResult = await this.ollama.chat(
      [
        { role: 'system', content: AI_SYSTEM_PROMPT },
        { role: 'user', content: prompt }
      ],
      { format: 'json', temperature: 0.1 }
    );

    // 10. Parse and validate JSON structure
    const rawParsed = this.validator.parseRawResponse(chatResult.content);
    const normalized = this.validator.validateAndNormalize(rawParsed, {
      commitMessage,
      filesChangedCount: rawFiles.length
    });

    // Validate remediation guidance and suggested patches deterministically
    const validatedFindings = this.remediationVal.validateAll(normalized.findings, {
      commitFiles: rawFiles,
      directionalDiff: groundedDiff,
      ciDiagnostics: deterministicDiagnostics,
      rawDiff: rawDiffCombined
    });
    normalized.findings = validatedFindings;

    // Enforce Deterministic Policy Gate (CI failures & critical test failures strictly block READY_TO_SHIP)
    const gated = this.validator.applyPolicyGate(normalized.finalAssessment, {
      ciStatus,
      ciWorkflowName,
      ciRunId,
      deterministicDiagnostics,
      findings: validatedFindings
    });

    // 11. Determine lifecycle stage progression
    let lifecycleStage: AiLifecycleStage = 'REVIEWED';
    if (ciStatus === 'SUCCESS' || ciStatus === 'FAILURE') {
      lifecycleStage = 'CI_VERIFIED';
    }
    if (deploymentStatus === 'SUCCESS' || deploymentStatus === 'FAILURE') {
      lifecycleStage = 'DEPLOYMENT_VERIFIED';
    }

    const analysisId = `ai_an_${repoId}_${sha.slice(0, 10)}`;
    const nowIso = new Date().toISOString();

    // 12. Assemble complete AiCommitAnalysis
    const analysis: AiCommitAnalysis = {
      id: analysisId,
      repoId,
      repoOwner: owner,
      repoName: repo,
      commitSha: sha,
      parentSha,
      branch,
      commitMessage,
      authorName,
      commitTimestamp,
      modelName: config.ollamaModel || 'qwen2.5-coder:3b',
      modelVersion: 'qwen2.5-coder-3b-instruct-q4_K_M',
      lifecycleStage,
      commitSummary: normalized.commitSummary,
      functionalChanges: normalized.functionalChanges,
      findings: normalized.findings,
      architectureReview: normalized.architectureReview,
      ciStatus,
      ciWorkflowName,
      ciRunId,
      ciJobFailuresCount,
      deterministicCorrelation: deterministicDiagnostics.length > 0
        ? {
            hasDeterministicMatch: true,
            primaryCategory: deterministicDiagnostics[0].failure_category,
            correlationSummary: `${deterministicDiagnostics.length} runner log failure(s) diagnosed: ${deterministicDiagnostics[0].summary}`,
            diagnostics: deterministicDiagnostics.map((d) => {
              let parsedEv = [];
              try { parsedEv = JSON.parse(d.evidence_json); } catch {}
              return {
                id: d.id,
                jobId: d.job_id,
                jobName: d.job_name,
                workflowName: d.workflow_name,
                runId: d.run_id,
                failureCategory: d.failure_category,
                severity: d.severity,
                matchStrength: d.match_strength,
                summary: d.summary,
                evidence: Array.isArray(parsedEv) ? parsedEv : [],
                htmlUrl: d.html_url
              };
            })
          }
        : {
            hasDeterministicMatch: false,
            diagnostics: []
          },
      directionalDiff: {
        files: groundedDiff.files.map((f) => ({
          oldPath: f.oldPath,
          newPath: f.newPath,
          changeType: f.changeType,
          hunks: f.hunks.map((h) => ({
            header: h.header,
            oldStart: h.oldStart,
            newStart: h.newStart,
            previousCode: h.previousCode,
            introducedCode: h.introducedCode,
            operatorDeltas: h.operatorDeltas
          })),
          allOperatorDeltas: f.allOperatorDeltas
        })),
        totalFiles: groundedDiff.totalFiles,
        totalHunks: groundedDiff.totalHunks,
        hasOperatorChanges: groundedDiff.hasOperatorChanges,
        formattedExplanation: groundedDiff.formattedExplanation
      },
      deploymentStatus,
      deploymentEnvironment,
      deploymentDetails,
      finalAssessment: gated.finalAssessment,
      limitations: [
        ...normalized.limitations,
        `Sanitized ${sanitizedDiff.totalFilesIncluded} files (${sanitizedDiff.totalBytes} bytes). ${sanitizedDiff.redactedTokensCount} secret patterns redacted.`
      ],
      createdAt: nowIso,
      updatedAt: nowIso
    };

    // 13. Persist to SQLite
    this.aiRepo.saveCommitAnalysis(analysis);

    return analysis;
  }

  private hashString(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = (hash << 5) - hash + str.charCodeAt(i);
      hash |= 0;
    }
    return hash;
  }
}

export const commitAnalysisService = new CommitAnalysisService();
