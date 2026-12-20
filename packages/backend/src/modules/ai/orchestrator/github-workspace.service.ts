import { githubAccountService, GitHubAccountService } from '../../../services/github/github.account.service.js';
import { githubWorkflowService, GitHubWorkflowService } from '../../../services/github/github.workflow.service.js';
import { githubClient, GitHubClient } from '../../../services/github/github.client.js';
import { githubTokenVaultService } from '../../../services/github/github-token-vault.service.js';
import { githubRepositoryService, GitHubRepositoryService } from '../../../services/github/github.repository.service.js';
import { monitoringRepository, MonitoringRepository } from '../../../database/repositories/monitoring.repository.js';
import { analysisRepository, AnalysisRepository } from '../../../database/repositories/analysis.repository.js';
import { aiRepository, AiRepository } from '../../../database/repositories/ai.repository.js';
import type { WorkspaceScopeMode, WorkspacePreferences } from '../../../database/repositories/ai-workspace.repository.js';
import type { GitHubRepositoryItem } from '@deploypulse/shared';

export type CapabilityAvailability =
  | 'AVAILABLE'
  | 'INSUFFICIENT_PERMISSION'
  | 'NOT_CONFIGURED'
  | 'NOT_SUPPORTED'
  | 'TEMPORARILY_UNAVAILABLE';

export interface GitHubCapabilityStatus {
  id: string;
  label: string;
  requiredPermission: string;
  status: CapabilityAvailability;
  detail: string;
}

export interface GitHubWorkspaceInventoryResponse {
  connected: boolean;
  authenticatedUser: string | null;
  tokenType: string;
  source: 'github_live' | 'local_cache' | 'unconfigured';
  page: number;
  perPage: number;
  totalCount: number;
  hasNextPage: boolean;
  repositories: GitHubRepositoryItem[];
  capabilities: GitHubCapabilityStatus[];
  rateLimit: { remaining: number; limit: number; reset: number } | null;
  error?: string;
}

export interface ScopeCoverageReport {
  scopeMode: WorkspaceScopeMode;
  discoveredRepos: number;
  analyzedRepos: number;
  skippedRepos: number;
  unavailableRepos: Array<{ fullName: string; reason: string }>;
  lastRefreshedAt: string;
  source: 'github_live' | 'local_cache' | 'mixed';
}

const MAX_REPOS_DEEP_FETCH = 6;

export class GitHubWorkspaceService {
  constructor(
    private readonly accountService: GitHubAccountService = githubAccountService,
    private readonly workflowService: GitHubWorkflowService = githubWorkflowService,
    private readonly monRepo: MonitoringRepository = monitoringRepository,
    private readonly analysisRepo: AnalysisRepository = analysisRepository,
    private readonly aiRepo: AiRepository = aiRepository,
    private readonly client: GitHubClient = githubClient,
    private readonly repoService: GitHubRepositoryService = githubRepositoryService
  ) {}

  public async getInventory(params?: {
    page?: number;
    perPage?: number;
    all?: boolean;
    search?: string;
    visibility?: 'all' | 'public' | 'private' | 'internal';
    owner?: string;
    archived?: 'all' | 'active' | 'archived';
  }): Promise<GitHubWorkspaceInventoryResponse> {
    const page = Math.max(1, params?.page ?? 1);
    const perPage = Math.min(100, Math.max(1, params?.perPage ?? 30));

    const conn = await this.accountService.verifyConnection().catch(() => ({
      connected: false,
      authenticatedUser: null,
      tokenType: 'none',
      rateLimit: { remaining: 0, limit: 0, reset: 0 },
      error: 'GitHub connection check failed.'
    }));

    const capabilities: GitHubCapabilityStatus[] = !conn.connected
      ? [
          {
            id: 'repository_metadata',
            label: 'Repository Metadata & Inventory',
            requiredPermission: 'Metadata: Read',
            status: conn.tokenType === 'none' ? 'NOT_CONFIGURED' : 'INSUFFICIENT_PERMISSION',
            detail: ('error' in conn && typeof conn.error === 'string' && conn.error) || 'Configure GITHUB_TOKEN on the backend to list accessible repositories.'
          },
          {
            id: 'actions_workflows',
            label: 'GitHub Actions Runs & Logs',
            requiredPermission: 'Actions: Read',
            status: conn.tokenType === 'none' ? 'NOT_CONFIGURED' : 'INSUFFICIENT_PERMISSION',
            detail: 'Requires authenticated GitHub token with Actions read access.'
          },
          {
            id: 'repository_contents',
            label: 'Repository Contents & Commit Diffs',
            requiredPermission: 'Contents: Read',
            status: conn.tokenType === 'none' ? 'NOT_CONFIGURED' : 'INSUFFICIENT_PERMISSION',
            detail: 'Optional read-only Contents permission for code and commit inspection.'
          },
          {
            id: 'security_alerts',
            label: 'Dependabot & Secret Scanning Alerts',
            requiredPermission: 'Security Events: Read',
            status: 'NOT_SUPPORTED',
            detail: 'GitHub security alert endpoints are not yet wired into this read-only client.'
          }
        ]
      : [
          {
            id: 'repository_metadata',
            label: 'Repository Metadata & Inventory',
            requiredPermission: 'Metadata: Read',
            status: 'AVAILABLE',
            detail: `Authenticated as ${conn.authenticatedUser}.`
          },
          {
            id: 'actions_workflows',
            label: 'GitHub Actions Runs & Logs',
            requiredPermission: 'Actions: Read',
            status: 'AVAILABLE',
            detail: 'Checked per repository when workflow runs are queried.'
          },
          {
            id: 'repository_contents',
            label: 'Repository Contents & Commit Diffs',
            requiredPermission: 'Contents: Read',
            status: 'AVAILABLE',
            detail: 'Available for repositories where the token grants Contents read access.'
          },
          {
            id: 'security_alerts',
            label: 'Dependabot & Secret Scanning Alerts',
            requiredPermission: 'Security Events: Read',
            status: 'NOT_SUPPORTED',
            detail: 'Only source-level secret indicators and CI findings are inspected; GitHub security alert APIs are not wired.'
          }
        ];

    let rawRepos: GitHubRepositoryItem[] = [];
    let source: 'github_live' | 'local_cache' | 'unconfigured' = 'unconfigured';

    if (conn.connected) {
      try {
        const pool = githubTokenVaultService.getEnabledPoolTokens();
        if (pool.length > 1) {
          const seenRepoNames = new Set<string>();
          const aggregated: GitHubRepositoryItem[] = [];
          for (const entry of pool) {
            try {
              const poolClient = new GitHubClient({ token: entry.token });
              const poolAccountSvc = new GitHubAccountService(poolClient);
              const poolRes = await poolAccountSvc.getRepositories({ all: true });
              for (const repoItem of poolRes.repositories) {
                const key = repoItem.fullName.toLowerCase();
                if (!seenRepoNames.has(key)) {
                  seenRepoNames.add(key);
                  aggregated.push(repoItem);
                }
              }
            } catch {
              // Skip failing pool token and continue with remaining tokens
            }
          }
          if (aggregated.length > 0) {
            rawRepos = aggregated;
            source = 'github_live';
          }
        }

        if (rawRepos.length === 0) {
          const res = await this.accountService.getRepositories({
            all: true
          });
          rawRepos = res.repositories;
          source = 'github_live';
        }
      } catch {
        source = 'local_cache';
      }
    }

    if (rawRepos.length === 0) {
      const localRepos = this.monRepo.getAllRepositories();
      if (localRepos.length > 0) {
        source = 'local_cache';
        rawRepos = localRepos.map((r) => ({
          id: r.repo_id,
          name: r.repo_name,
          fullName: r.full_name,
          owner: r.repo_owner,
          private: Boolean(r.is_private),
          visibility: (r.visibility as 'public' | 'private' | 'internal') || 'public',
          description: null,
          defaultBranch: r.default_branch,
          htmlUrl: r.html_url,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
          pushedAt: r.updated_at,
          accountPermissions: { admin: false, push: false, pull: true },
          tokenEffectiveAccess: { readOnly: true, canReadActions: false },
          fork: false,
          archived: Boolean(r.is_archived),
          disabled: Boolean(r.is_disabled),
          openIssuesCount: 0,
          stargazersCount: 0
        }));
      }
    }

    const q = (params?.search || '').trim().toLowerCase();
    const vis = params?.visibility || 'all';
    const ownerFilter = (params?.owner || '').trim().toLowerCase();
    const archivedFilter = params?.archived || 'all';

    const filtered = rawRepos.filter((r) => {
      if (q && !r.fullName.toLowerCase().includes(q) && !(r.description || '').toLowerCase().includes(q)) {
        return false;
      }
      if (vis !== 'all' && r.visibility !== vis) return false;
      if (ownerFilter && r.owner.toLowerCase() !== ownerFilter) return false;
      if (archivedFilter === 'active' && r.archived) return false;
      if (archivedFilter === 'archived' && !r.archived) return false;
      return true;
    });

    const totalCount = filtered.length;
    const pagedRepos = params?.all ? filtered : filtered.slice((page - 1) * perPage, page * perPage);
    const hasNextPage = !params?.all && page * perPage < totalCount;

    return {
      connected: conn.connected,
      authenticatedUser: conn.authenticatedUser,
      tokenType: conn.tokenType,
      source,
      page,
      perPage,
      totalCount,
      hasNextPage,
      repositories: pagedRepos,
      capabilities,
      rateLimit: conn.rateLimit && conn.rateLimit.limit > 0 ? conn.rateLimit : null,
      error: 'error' in conn && typeof conn.error === 'string' ? conn.error : undefined
    };
  }

  public async buildScopeContext(params: {
    scopeMode: WorkspaceScopeMode;
    selectedRepos: string[];
    branchByRepo?: Record<string, string>;
    preferences?: Partial<WorkspacePreferences>;
  }): Promise<{
    contextText: string;
    evidenceTokens: string[];
    hasEvidence: boolean;
    coverage: ScopeCoverageReport;
  }> {
    const now = new Date().toISOString();
    const evidenceTokens: string[] = [];
    const lines: string[] = [];
    const unavailableRepos: Array<{ fullName: string; reason: string }> = [];

    let targetRepos = [...params.selectedRepos];
    let discoveredRepos = targetRepos.length;
    let source: 'github_live' | 'local_cache' | 'mixed' = 'local_cache';

    if (params.scopeMode === 'entire_github') {
      const inv = await this.getInventory({ all: true, perPage: 100 });
      discoveredRepos = inv.repositories.length;
      targetRepos = inv.repositories.map((r) => r.fullName);
      source = inv.source === 'github_live' ? 'github_live' : 'local_cache';
      lines.push(
        `Entire Accessible GitHub Scope: ${discoveredRepos} repositories discovered (User: ${inv.authenticatedUser || 'local cache'}).`
      );
      for (const r of inv.repositories.slice(0, 30)) {
        evidenceTokens.push(r.fullName, r.defaultBranch);
        lines.push(
          `- Repo ${r.fullName} (${r.visibility}, default: ${r.defaultBranch}, archived: ${r.archived}, updated: ${r.updatedAt})`
        );
      }
    }

    const deepRepos = targetRepos.slice(0, MAX_REPOS_DEEP_FETCH);
    const skippedRepos = Math.max(0, targetRepos.length - deepRepos.length);
    let analyzedRepos = 0;

    const allEvents = this.monRepo.listEvents({ page: 1, perPage: 25 }).events;
    const allAnalyses = this.analysisRepo.findMany({ page: 1, perPage: 25 }).records;
    const allCommits = this.aiRepo.listAnalyses({ page: 1, perPage: 25 }).analyses;

    for (const fullName of deepRepos) {
      const [owner, repo] = fullName.split('/');
      if (!owner || !repo) continue;
      evidenceTokens.push(fullName);
      const branch = params.branchByRepo?.[fullName];
      if (branch) evidenceTokens.push(branch);

      let repoHasData = false;

      if (params.preferences?.contextDepth !== 'metadata') {
        let activeBranch = branch || 'main';
        const includeCodeContext = params.scopeMode !== 'entire_github' && deepRepos.length <= 3;

        if (includeCodeContext) {
          try {
            const repoRes = await this.repoService.getRepository(owner, repo);
            const repoInfo = repoRes.repo;
            activeBranch = branch || repoInfo.defaultBranch || 'main';
            repoHasData = true;
            evidenceTokens.push(repoInfo.fullName, activeBranch);
            if (repoInfo.language) evidenceTokens.push(repoInfo.language);
            lines.push(
              `Repository Metadata (${fullName}): branch=${activeBranch}, language=${repoInfo.language || 'unknown'}, stars=${repoInfo.starsCount}, openIssues=${repoInfo.openIssuesCount}, description=${repoInfo.description || 'none'}`
            );
          } catch {
            // Non-fatal: continue with workflow runs and local cache
          }

          try {
            const commitsRes = await this.client.get<
              Array<{ sha: string; commit: { message: string; author?: { name?: string } } }>
            >(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits`, {
              sha: activeBranch,
              per_page: 5
            });
            if (Array.isArray(commitsRes.data) && commitsRes.data.length > 0) {
              repoHasData = true;
              for (const c of commitsRes.data) {
                const shortSha = c.sha.slice(0, 7);
                evidenceTokens.push(c.sha, shortSha);
                lines.push(
                  `Recent Commit ${fullName}@${shortSha} (${activeBranch}) by ${c.commit.author?.name || 'unknown'}: ${c.commit.message.split('\n')[0]}`
                );
              }
            }
          } catch {
            // Non-fatal
          }

          try {
            const treeRes = await this.client.getTree(owner, repo, activeBranch, true);
            const entries = treeRes.data?.tree || [];
            if (entries.length > 0) {
              repoHasData = true;
              const samplePaths = entries
                .filter((e) => e.type === 'blob' || e.type === 'tree')
                .slice(0, 60)
                .map((e) => e.path);
              for (const p of samplePaths) {
                evidenceTokens.push(p);
              }
              lines.push(`Repository File Tree (${fullName}:${activeBranch}, ${entries.length} items, showing ${samplePaths.length}):\n${samplePaths.join('\n')}`);

              const docTargets = entries.filter(
                (e) =>
                  e.type === 'blob' &&
                  /^(readme\.md|package\.json|pyproject\.toml|requirements\.txt|dockerfile|docker-compose\.ya?ml)$/i.test(e.path)
              );
              for (const docNode of docTargets.slice(0, 3)) {
                try {
                  const blobRes = await this.client.getBlob(owner, repo, docNode.sha);
                  if (blobRes.data?.content) {
                    const decoded = Buffer.from(blobRes.data.content, 'base64').toString('utf8');
                    const limit = docNode.path.toLowerCase().includes('readme') ? 1400 : 900;
                    const snippet = decoded.length > limit ? `${decoded.slice(0, limit)}\n...[truncated]` : decoded;
                    evidenceTokens.push(docNode.path);
                    lines.push(`File Content (${fullName}/${docNode.path}):\n${snippet}`);
                  }
                } catch {
                  // Non-fatal
                }
              }
            }
          } catch {
            // Non-fatal
          }
        }

        try {
          const runsRes = await this.workflowService.getWorkflowRuns(owner, repo, {
            page: 1,
            perPage: 5,
            branch
          });
          source = source === 'local_cache' ? 'mixed' : 'github_live';
          if (runsRes.runs.length > 0) {
            repoHasData = true;
            for (const run of runsRes.runs) {
              evidenceTokens.push(String(run.id), run.name, run.branch);
              lines.push(
                `Workflow Run #${run.runNumber} (${fullName}:${run.branch}): ${run.name} — status=${run.status}, conclusion=${run.conclusion || 'in_progress'}`
              );
            }
          }
        } catch (err: unknown) {
          unavailableRepos.push({
            fullName,
            reason: err instanceof Error ? err.message : 'GitHub workflow runs inaccessible'
          });
        }
      }

      const repoAnalyses = allAnalyses.filter(
        (a) => `${a.repo_owner}/${a.repo_name}`.toLowerCase() === fullName.toLowerCase()
      );
      for (const a of repoAnalyses.slice(0, 4)) {
        repoHasData = true;
        evidenceTokens.push(a.id, a.workflow_name, a.failure_category, String(a.run_id));
        lines.push(`Deterministic Analysis [${a.id}] (${fullName}): ${a.workflow_name} / ${a.job_name} — ${a.failure_category} (${a.severity}): ${a.summary}`);
      }

      const repoEvents = allEvents.filter(
        (e) => `${e.repo_owner}/${e.repo_name}`.toLowerCase() === fullName.toLowerCase()
      );
      for (const e of repoEvents.slice(0, 4)) {
        repoHasData = true;
        evidenceTokens.push(e.commit_sha, e.commit_sha.slice(0, 7), e.branch);
        lines.push(`Commit Event ${fullName}@${e.commit_sha.slice(0, 7)} (${e.branch}): ${e.commit_message.split('\n')[0]}`);
      }

      const repoCommits = allCommits.filter(
        (c) => `${c.repoOwner}/${c.repoName}`.toLowerCase() === fullName.toLowerCase()
      );
      for (const c of repoCommits.slice(0, 4)) {
        repoHasData = true;
        evidenceTokens.push(c.commitSha, c.commitSha.slice(0, 7), c.finalAssessment.status);
        lines.push(`AI Commit Review ${fullName}@${c.commitSha.slice(0, 7)}: ${c.commitSummary.title} [${c.finalAssessment.status}]`);
      }

      if (repoHasData || params.scopeMode === 'entire_github') {
        analyzedRepos++;
      }
    }

    return {
      contextText: lines.join('\n'),
      evidenceTokens,
      hasEvidence: lines.length > 0,
      coverage: {
        scopeMode: params.scopeMode,
        discoveredRepos,
        analyzedRepos,
        skippedRepos,
        unavailableRepos,
        lastRefreshedAt: now,
        source
      }
    };
  }
}

export const githubWorkspaceService = new GitHubWorkspaceService();
