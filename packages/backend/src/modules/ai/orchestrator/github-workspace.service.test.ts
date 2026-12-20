import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import { runMigrations } from '../../../database/migrations.js';
import { AiWorkspaceRepository } from '../../../database/repositories/ai-workspace.repository.js';
import { GitHubWorkspaceService } from './github-workspace.service.js';

describe('GitHubWorkspaceService & AiWorkspaceRepository', () => {
  let db: Database.Database;
  let wsRepo: AiWorkspaceRepository;

  const mockAccount = {
    verifyConnection: vi.fn(),
    getRepositories: vi.fn()
  };
  const mockWorkflow = {
    getWorkflowRuns: vi.fn()
  };
  const mockMonRepo = {
    getAllRepositories: vi.fn((): any[] => []),
    listEvents: vi.fn((): { events: any[] } => ({ events: [] }))
  };
  const mockAnalysisRepo = {
    findMany: vi.fn((): { records: any[] } => ({ records: [] }))
  };
  const mockAiRepo = {
    listAnalyses: vi.fn((): { analyses: any[] } => ({ analyses: [] }))
  };

  beforeEach(() => {
    vi.clearAllMocks();
    db = new Database(':memory:');
    db.pragma('foreign_keys = ON');
    runMigrations(db);
    wsRepo = new AiWorkspaceRepository(() => db);
  });

  afterEach(() => {
    if (db.open) db.close();
  });

  it('reports NOT_CONFIGURED permissions when GitHub token is absent and falls back to local cache', async () => {
    mockAccount.verifyConnection.mockResolvedValue({
      connected: false,
      authenticatedUser: null,
      tokenType: 'none',
      rateLimit: { remaining: 0, limit: 0, reset: 0 },
      error: 'GITHUB_TOKEN not configured'
    });
    mockMonRepo.getAllRepositories.mockReturnValue([
      {
        repo_id: 1,
        repo_name: 'winter-relief-dispatch',
        full_name: 'build-bros/winter-relief-dispatch',
        repo_owner: 'build-bros',
        is_private: 0,
        visibility: 'public',
        default_branch: 'main',
        html_url: 'https://github.com/build-bros/winter-relief-dispatch',
        created_at: '2026-12-01T00:00:00Z',
        updated_at: '2026-12-20T00:00:00Z',
        is_archived: 0,
        is_disabled: 0
      }
    ]);

    const svc = new GitHubWorkspaceService(
      mockAccount as any,
      mockWorkflow as any,
      mockMonRepo as any,
      mockAnalysisRepo as any,
      mockAiRepo as any
    );

    const inv = await svc.getInventory();
    expect(inv.connected).toBe(false);
    expect(inv.source).toBe('local_cache');
    expect(inv.repositories).toHaveLength(1);
    expect(inv.capabilities.find((c) => c.id === 'repository_metadata')?.status).toBe('NOT_CONFIGURED');
  });

  it('builds Entire GitHub progressive context and tracks unavailable repositories in coverage', async () => {
    mockAccount.verifyConnection.mockResolvedValue({
      connected: true,
      authenticatedUser: 'RishvinReddy',
      tokenType: 'fine-grained-pat',
      rateLimit: { remaining: 4900, limit: 5000, reset: 1797750000 }
    });
    mockAccount.getRepositories.mockResolvedValue({
      repositories: [
        { id: 1, name: 'releascope', fullName: 'RishvinReddy/releascope', owner: 'RishvinReddy', private: false, visibility: 'public', defaultBranch: 'main', archived: false, updatedAt: '2026-12-20T00:00:00Z' },
        { id: 2, name: 'restricted-repo', fullName: 'org/restricted-repo', owner: 'org', private: true, visibility: 'private', defaultBranch: 'main', archived: false, updatedAt: '2026-12-19T00:00:00Z' }
      ],
      totalCount: 2,
      page: 1,
      perPage: 100,
      hasNextPage: false
    });
    mockWorkflow.getWorkflowRuns
      .mockResolvedValueOnce({ runs: [{ id: 10, runNumber: 42, name: 'CI', branch: 'main', status: 'completed', conclusion: 'success' }] })
      .mockRejectedValueOnce(new Error('403 Forbidden: Actions permission not granted'));

    const svc = new GitHubWorkspaceService(
      mockAccount as any,
      mockWorkflow as any,
      mockMonRepo as any,
      mockAnalysisRepo as any,
      mockAiRepo as any
    );

    const ctx = await svc.buildScopeContext({
      scopeMode: 'entire_github',
      selectedRepos: []
    });

    expect(ctx.coverage.discoveredRepos).toBe(2);
    expect(ctx.coverage.unavailableRepos).toHaveLength(1);
    expect(ctx.coverage.unavailableRepos[0].fullName).toBe('org/restricted-repo');
    expect(ctx.evidenceTokens).toContain('RishvinReddy/releascope');
  });

  it('creates, updates, duplicates, lists, and deletes saved AI workspaces', () => {
    const created = wsRepo.create({
      name: 'Release Triage',
      scopeMode: 'multi_repo',
      selectedRepos: ['RishvinReddy/releascope', 'build-bros/winter-relief-dispatch'],
      preferences: { analysisFocus: 'reliability', timeRange: '7d' }
    });

    expect(wsRepo.list()).toHaveLength(1);
    const updated = wsRepo.update(created.id, { name: 'Release Triage v2' });
    expect(updated?.name).toBe('Release Triage v2');

    const copy = wsRepo.duplicate(created.id);
    expect(copy?.name).toBe('Release Triage v2 (Copy)');
    expect(wsRepo.list()).toHaveLength(2);

    expect(wsRepo.delete(created.id)).toBe(true);
    expect(wsRepo.list()).toHaveLength(1);
  });
});
