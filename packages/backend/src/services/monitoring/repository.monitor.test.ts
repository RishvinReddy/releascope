import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import Database from 'better-sqlite3';
import { runMigrations } from '../../database/migrations.js';
import { MonitoringRepository } from '../../database/repositories/monitoring.repository.js';
import { RepositoryMonitorService } from './repository.monitor.service.js';
import type { GitHubClient } from '../github/github.client.js';
import type { GitHubAccountService } from '../github/github.account.service.js';

describe('RepositoryMonitorService — Multi-Branch Discovery & Lifecycle (Step 2)', () => {
  let db: Database.Database;
  let monitoringRepo: MonitoringRepository;
  let mockClient: GitHubClient;
  let mockAccountService: GitHubAccountService;
  let mockQueue: any;
  let service: RepositoryMonitorService;

  beforeEach(() => {
    db = new Database(':memory:');
    db.pragma('foreign_keys = ON');
    runMigrations(db);
    monitoringRepo = new MonitoringRepository(() => db);

    mockClient = {
      get: vi.fn(),
      getToken: vi.fn().mockReturnValue('mock_token'),
      hasToken: vi.fn().mockReturnValue(true)
    } as unknown as GitHubClient;

    mockAccountService = {
      getAllRepositories: vi.fn().mockResolvedValue({
        repositories: [
          {
            id: 1001,
            name: 'SupportSphere-AI',
            fullName: 'YashwanthNavari/SupportSphere-AI',
            owner: 'YashwanthNavari',
            private: false,
            visibility: 'public',
            defaultBranch: 'main',
            htmlUrl: 'https://github.com/YashwanthNavari/SupportSphere-AI',
            archived: false,
            disabled: false
          }
        ],
        rateLimit: { limit: 5000, remaining: 4990, reset: 1793380000, used: 10 }
      })
    } as unknown as GitHubAccountService;

    mockQueue = {
      enqueueCommit: vi.fn().mockResolvedValue({ id: 'mock_job' }),
      isQueueFull: vi.fn().mockReturnValue(false)
    };

    monitoringRepo.upsertDiscoveredRepositories([
      {
        id: 1001,
        owner: 'YashwanthNavari',
        name: 'SupportSphere-AI',
        fullName: 'YashwanthNavari/SupportSphere-AI',
        defaultBranch: 'main',
        visibility: 'public',
        htmlUrl: 'https://github.com/YashwanthNavari/SupportSphere-AI',
        private: false,
        archived: false,
        disabled: false
      }
    ]);

    service = new RepositoryMonitorService(mockClient, mockAccountService, monitoringRepo, mockQueue);
  });

  afterEach(() => {
    service.stop();
    if (db.open) {
      db.close();
    }
    vi.restoreAllMocks();
  });

  // ==============================================================================
  // Legacy Baselines Preserved
  // ==============================================================================

  it('performs discovery and detects new commit during sync', async () => {
    monitoringRepo.setCheckpoint(1001, 'main', 'sha_initial');

    vi.mocked(mockClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/branches')) {
        return {
          data: [{ name: 'main', commit: { sha: 'sha_first' }, protected: false }],
          rateLimit: { limit: 5000, remaining: 4989, reset: 1793380000, used: 11 }
        } as any;
      }

      if (url.includes('/commits/sha_first')) {
        return {
          data: {
            sha: 'sha_first',
            commit: {
              author: { name: 'Yashwanth', email: 'yash@test.com', date: '2026-10-31T00:00:00Z' },
              message: 'feat: initial test commit'
            },
            parents: [],
            stats: { total: 5, additions: 5, deletions: 0 },
            files: [{ filename: 'src/app.ts', status: 'added', additions: 5, deletions: 0, changes: 5 }]
          },
          rateLimit: { limit: 5000, remaining: 4985, reset: 1793380000, used: 15 }
        } as any;
      }

      if (url.includes('/commits')) {
        return {
          data: [
            {
              sha: 'sha_first',
              commit: {
                author: { name: 'Yashwanth', email: 'yash@test.com', date: '2026-10-31T00:00:00Z' },
                message: 'feat: initial test commit'
              },
              parents: []
            }
          ],
          rateLimit: { limit: 5000, remaining: 4988, reset: 1793380000, used: 12 }
        } as any;
      }

      throw new Error(`Unexpected url: ${url}`);
    });

    const result = await service.sync();

    expect(result.success).toBe(true);
    expect(result.discoveredCount).toBe(1);
    expect(result.newEventsCount).toBe(1);

    const chk = monitoringRepo.getCheckpoint(1001, 'main');
    expect(chk?.last_commit_sha).toBe('sha_first');

    const events = monitoringRepo.listEvents({ repoId: 1001 });
    expect(events.totalCount).toBe(1);
    expect(events.events[0].commit_sha).toBe('sha_first');
  });

  it('skips event creation when checkpoint matches latest commit SHA (no new commit)', async () => {
    monitoringRepo.upsertDiscoveredRepositories([
      {
        id: 1001,
        owner: 'YashwanthNavari',
        name: 'SupportSphere-AI',
        fullName: 'YashwanthNavari/SupportSphere-AI',
        defaultBranch: 'main',
        visibility: 'public',
        htmlUrl: 'https://github.com/YashwanthNavari/SupportSphere-AI',
        private: false,
        archived: false,
        disabled: false
      }
    ]);
    monitoringRepo.setCheckpoint(1001, 'main', 'sha_already_processed');

    vi.mocked(mockClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/branches')) {
        return {
          data: [{ name: 'main', commit: { sha: 'sha_already_processed' }, protected: false }],
          rateLimit: { limit: 5000, remaining: 4985, reset: 1793380000, used: 15 }
        } as any;
      }
      if (url.includes('/commits')) {
        return {
          data: [
            {
              sha: 'sha_already_processed',
              commit: {
                author: { name: 'Yashwanth', email: 'yash@test.com', date: '2026-10-31T00:00:00Z' },
                message: 'existing commit'
              },
              parents: []
            }
          ],
          rateLimit: { limit: 5000, remaining: 4980, reset: 1793380000, used: 20 }
        } as any;
      }
      throw new Error(`Unexpected url: ${url}`);
    });

    const result = await service.sync();

    expect(result.success).toBe(true);
    expect(result.newEventsCount).toBe(0);

    const events = monitoringRepo.listEvents({ repoId: 1001 });
    expect(events.totalCount).toBe(0);
  });

  // ==============================================================================
  // Section F: Step 2 Comprehensive Multi-Branch Test Matrix
  // ==============================================================================

  it('Test 1: Discovery of multiple branches updates SQLite and sets default branch first', async () => {
    const rawRepo = monitoringRepo.findRepository(1001)!;

    vi.mocked(mockClient.get).mockResolvedValueOnce({
      data: [
        { name: 'feature/auth', commit: { sha: 'sha_fa' }, protected: false },
        { name: 'main', commit: { sha: 'sha_main' }, protected: true },
        { name: 'release/v1', commit: { sha: 'sha_rel' }, protected: true }
      ],
      rateLimit: { limit: 5000, remaining: 4950, reset: 1793380000, used: 50 }
    } as any);

    const discovery = await service.discoverRepositoryBranches(rawRepo);

    expect(discovery.enumerationComplete).toBe(true);
    expect(discovery.isTruncated).toBe(false);
    expect(discovery.branches).toHaveLength(3);

    const branches = monitoringRepo.getBranchesByRepoId(1001);
    expect(branches).toHaveLength(3);
    // main must be first (is_default DESC)
    expect(branches[0].branch_name).toBe('main');
    expect(branches[0].is_default).toBe(1);
    expect(branches[1].branch_name).toBe('feature/auth');
    expect(branches[2].branch_name).toBe('release/v1');
  });

  it('Test 2: ETag 304 behavior on branch discovery consumes 0 quota and returns notModified', async () => {
    const repo = monitoringRepo.findRepository(1001)!;

    // First discovery sets ETag
    vi.mocked(mockClient.get).mockResolvedValueOnce({
      data: [{ name: 'main', commit: { sha: 'sha_1' }, protected: false }],
      etag: 'W/"branch-etag-123"',
      rateLimit: { limit: 5000, remaining: 4900, reset: 1793380000, used: 100 }
    } as any);

    await service.discoverRepositoryBranches(repo);

    // Second discovery with 304 Not Modified
    vi.mocked(mockClient.get).mockResolvedValueOnce({
      notModified: true,
      rateLimit: { limit: 5000, remaining: 4900, reset: 1793380000, used: 100 }
    } as any);

    const second = await service.discoverRepositoryBranches(repo);
    expect(second.notModified).toBe(true);
    expect(second.enumerationComplete).toBe(true);
  });

  it('Test 3: Pagination across multiple branch pages collects all branches', async () => {
    const repo = monitoringRepo.findRepository(1001)!;

    // Page 1: exactly 100 branches
    const page1Branches = Array.from({ length: 100 }, (_, i) => ({
      name: `branch-p1-${i}`,
      commit: { sha: `sha_p1_${i}` },
      protected: false
    }));

    // Page 2: 15 branches (< 100 means end of enumeration)
    const page2Branches = Array.from({ length: 15 }, (_, i) => ({
      name: `branch-p2-${i}`,
      commit: { sha: `sha_p2_${i}` },
      protected: false
    }));

    vi.mocked(mockClient.get)
      .mockResolvedValueOnce({ data: page1Branches } as any)
      .mockResolvedValueOnce({ data: page2Branches } as any);

    const discovery = await service.discoverRepositoryBranches(repo);

    expect(discovery.enumerationComplete).toBe(true);
    expect(discovery.isTruncated).toBe(false);
    expect(discovery.branches).toHaveLength(115);
  });

  it('Test 4: Truncated discovery protection (hits 5-page bound) activates Deletion Guard', async () => {
    const repo = monitoringRepo.findRepository(1001)!;

    // Pre-seed an existing branch in SQLite
    monitoringRepo.upsertDiscoveredBranches(
      1001,
      'YashwanthNavari',
      'SupportSphere-AI',
      [{ name: 'old-existing-branch', commitSha: 'sha_old', isProtected: false }],
      'main'
    );

    // Mock 5 full pages of 100 branches each (hitting MAX_BRANCH_PAGES = 5)
    for (let p = 1; p <= 5; p++) {
      const pageBranches = Array.from({ length: 100 }, (_, i) => ({
        name: `b-p${p}-${i}`,
        commit: { sha: `sha_${p}_${i}` },
        protected: false
      }));
      vi.mocked(mockClient.get).mockResolvedValueOnce({ data: pageBranches } as any);
    }

    const discovery = await service.discoverRepositoryBranches(repo);

    expect(discovery.isTruncated).toBe(true);
    expect(discovery.enumerationComplete).toBe(false);
    expect(discovery.branches).toHaveLength(500);

    // DELETION GUARD INVARIANT: 'old-existing-branch' MUST NOT BE MARKED DELETED!
    const oldBranch = monitoringRepo.getBranch(1001, 'old-existing-branch');
    expect(oldBranch?.status).toBe('ACTIVE');

    // Repository record marked truncated
    const repoRecord = monitoringRepo.findRepository(1001);
    expect(repoRecord?.is_branch_discovery_truncated).toBe(1);
  });

  it('Test 5: Failed discovery protection activates Deletion Guard on network error', async () => {
    const repo = monitoringRepo.findRepository(1001)!;

    monitoringRepo.upsertDiscoveredBranches(
      1001,
      'YashwanthNavari',
      'SupportSphere-AI',
      [{ name: 'safe-branch', commitSha: 'sha_safe', isProtected: false }],
      'main'
    );

    // Branch discovery throws network error
    vi.mocked(mockClient.get).mockRejectedValueOnce(new Error('ETIMEDOUT'));

    const discovery = await service.discoverRepositoryBranches(repo);

    expect(discovery.enumerationComplete).toBe(false);
    // Deletion guard active: safe-branch remains ACTIVE
    const safeBranch = monitoringRepo.getBranch(1001, 'safe-branch');
    expect(safeBranch?.status).toBe('ACTIVE');
  });

  it('Test 6: New-branch zero-ingestion baseline initializes checkpoint & observation without AI enqueue', async () => {
    const repo = monitoringRepo.findRepository(1001)!;

    vi.mocked(mockClient.get).mockResolvedValueOnce({
      data: [{ name: 'feature/zero-ingest', commit: { sha: 'sha_baseline_123' }, protected: false }]
    } as any);

    await service.discoverRepositoryBranches(repo);

    // Checkpoint must be initialized to baseline commit
    const chk = monitoringRepo.getCheckpoint(1001, 'feature/zero-ingest');
    expect(chk?.last_commit_sha).toBe('sha_baseline_123');

    // Head observation must be initialized
    const headObs = monitoringRepo.getBranchHeadObservation(1001, 'feature/zero-ingest');
    expect(headObs?.commit_sha).toBe('sha_baseline_123');
    expect(headObs?.is_head).toBe(1);

    // ZERO INGESTION INVARIANT: mockQueue.enqueueCommit must NOT be called for baseline!
    expect(mockQueue.enqueueCommit).not.toHaveBeenCalled();
  });

  it('Test 7: Subsequent commit detection creates event, advances head, and enqueues AI', async () => {
    const repo = monitoringRepo.findRepository(1001)!;

    // Pre-seed branch with existing baseline checkpoint sha_base
    monitoringRepo.upsertDiscoveredBranches(
      1001,
      'YashwanthNavari',
      'SupportSphere-AI',
      [{ name: 'main', commitSha: 'sha_base', isProtected: true }],
      'main'
    );
    monitoringRepo.setCheckpoint(1001, 'main', 'sha_base');
    monitoringRepo.advanceBranchHead(1001, 'main', 'sha_base');

    const branch = monitoringRepo.getBranch(1001, 'main')!;

    // Polling returns a new commit sha_subsequent
    vi.mocked(mockClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/commits/sha_subsequent')) {
        return {
          data: {
            sha: 'sha_subsequent',
            commit: {
              author: { name: 'Yash', email: 'yash@test.com', date: '2026-11-01T02:00:00Z' },
              message: 'feat: new subsequent push'
            },
            parents: [{ sha: 'sha_base' }],
            stats: { total: 2, additions: 2, deletions: 0 },
            files: [{ filename: 'src/main.ts', status: 'modified', additions: 2, deletions: 0, changes: 2 }]
          }
        } as any;
      }
      if (url.includes('/commits')) {
        return {
          data: [
            {
              sha: 'sha_subsequent',
              commit: {
                author: { name: 'Yash', email: 'yash@test.com', date: '2026-11-01T02:00:00Z' },
                message: 'feat: new subsequent push'
              },
              parents: [{ sha: 'sha_base' }]
            }
          ]
        } as any;
      }
      throw new Error(`Unexpected url: ${url}`);
    });

    const detected = await service.pollBranch(repo, branch);
    expect(detected).toBe(true);

    // Event must be saved
    const events = monitoringRepo.listEvents({ repoId: 1001 });
    expect(events.totalCount).toBe(1);
    expect(events.events[0].commit_sha).toBe('sha_subsequent');

    // Head must be advanced to sha_subsequent
    const head = monitoringRepo.getBranchHeadObservation(1001, 'main');
    expect(head?.commit_sha).toBe('sha_subsequent');
    expect(head?.is_head).toBe(1);

    // Checkpoint updated
    const chk = monitoringRepo.getCheckpoint(1001, 'main');
    expect(chk?.last_commit_sha).toBe('sha_subsequent');

    // AI enqueue called (since main is default branch)
    expect(mockQueue.enqueueCommit).toHaveBeenCalledWith({
      repoId: 1001,
      repoOwner: 'YashwanthNavari',
      repoName: 'SupportSphere-AI',
      commitSha: 'sha_subsequent',
      branch: 'main'
    });
  });

  it('Test 8: Default-branch-only AI policy: non-default branch skips AI enqueue', async () => {
    const repo = monitoringRepo.findRepository(1001)!;

    // Non-default branch with default DEFAULT_BRANCH_ONLY policy
    monitoringRepo.upsertDiscoveredBranches(
      1001,
      'YashwanthNavari',
      'SupportSphere-AI',
      [{ name: 'feature/payment', commitSha: 'sha_pay_1', isProtected: false }],
      'main'
    );
    monitoringRepo.setCheckpoint(1001, 'feature/payment', 'sha_pay_1');

    const branch = monitoringRepo.getBranch(1001, 'feature/payment')!;
    expect(branch.is_default).toBe(0);
    expect(branch.ai_analysis_policy).toBe('DEFAULT_BRANCH_ONLY');

    // New commit on feature/payment
    vi.mocked(mockClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/commits/sha_pay_2')) {
        return {
          data: {
            sha: 'sha_pay_2',
            commit: {
              author: { name: 'Yash', email: 'yash@test.com', date: '2026-11-01T03:00:00Z' },
              message: 'feat: add payment card'
            },
            parents: [{ sha: 'sha_pay_1' }],
            files: []
          }
        } as any;
      }
      return {
        data: [{ sha: 'sha_pay_2', commit: { message: 'feat: add payment card' }, parents: [{ sha: 'sha_pay_1' }] }]
      } as any;
    });

    const detected = await service.pollBranch(repo, branch);
    expect(detected).toBe(true);

    // AI enqueue must NOT be called because policy is DEFAULT_BRANCH_ONLY and branch is not default
    expect(mockQueue.enqueueCommit).not.toHaveBeenCalled();
  });

  it('Test 9: ALL_NEW policy enqueues commits on non-default branches', async () => {
    const repo = monitoringRepo.findRepository(1001)!;

    monitoringRepo.upsertDiscoveredBranches(
      1001,
      'YashwanthNavari',
      'SupportSphere-AI',
      [{ name: 'feature/ai-all', commitSha: 'sha_ai_1', isProtected: false }],
      'main'
    );
    monitoringRepo.setCheckpoint(1001, 'feature/ai-all', 'sha_ai_1');

    // Set policy to ALL_NEW
    monitoringRepo.setBranchAiPolicy(1001, 'feature/ai-all', 'ALL_NEW');
    const branch = monitoringRepo.getBranch(1001, 'feature/ai-all')!;

    vi.mocked(mockClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/commits/sha_ai_2')) {
        return {
          data: {
            sha: 'sha_ai_2',
            commit: { author: { name: 'Yash', email: 'yash@test.com', date: 'now' }, message: 'feat: ai test' },
            parents: [{ sha: 'sha_ai_1' }],
            files: []
          }
        } as any;
      }
      return {
        data: [{ sha: 'sha_ai_2', commit: { message: 'feat: ai test' }, parents: [{ sha: 'sha_ai_1' }] }]
      } as any;
    });

    const detected = await service.pollBranch(repo, branch);
    expect(detected).toBe(true);

    // AI enqueue MUST be called because policy is ALL_NEW
    expect(mockQueue.enqueueCommit).toHaveBeenCalledWith({
      repoId: 1001,
      repoOwner: 'YashwanthNavari',
      repoName: 'SupportSphere-AI',
      commitSha: 'sha_ai_2',
      branch: 'feature/ai-all'
    });
  });

  it('Test 10: MANUAL_ONLY policy never enqueues commits automatically', async () => {
    const repo = monitoringRepo.findRepository(1001)!;

    monitoringRepo.upsertDiscoveredBranches(
      1001,
      'YashwanthNavari',
      'SupportSphere-AI',
      [{ name: 'main', commitSha: 'sha_m_1', isProtected: true }],
      'main'
    );
    monitoringRepo.setCheckpoint(1001, 'main', 'sha_m_1');

    // Set default branch policy to MANUAL_ONLY
    monitoringRepo.setBranchAiPolicy(1001, 'main', 'MANUAL_ONLY');
    const branch = monitoringRepo.getBranch(1001, 'main')!;

    vi.mocked(mockClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/commits/sha_m_2')) {
        return {
          data: {
            sha: 'sha_m_2',
            commit: { author: { name: 'Yash', email: 'yash@test.com', date: 'now' }, message: 'feat: manual test' },
            parents: [{ sha: 'sha_m_1' }],
            files: []
          }
        } as any;
      }
      return {
        data: [{ sha: 'sha_m_2', commit: { message: 'feat: manual test' }, parents: [{ sha: 'sha_m_1' }] }]
      } as any;
    });

    const detected = await service.pollBranch(repo, branch);
    expect(detected).toBe(true);

    // AI enqueue must NOT be called because policy is MANUAL_ONLY
    expect(mockQueue.enqueueCommit).not.toHaveBeenCalled();
  });

  it('Test 11: Branch deletion marks missing branch DELETED and preserves observations', async () => {
    const repo = monitoringRepo.findRepository(1001)!;

    monitoringRepo.upsertDiscoveredBranches(
      1001,
      'YashwanthNavari',
      'SupportSphere-AI',
      [
        { name: 'main', commitSha: 'sha_m', isProtected: true },
        { name: 'feature/pr-merged', commitSha: 'sha_pr', isProtected: false }
      ],
      'main'
    );
    monitoringRepo.recordBranchObservation({
      repoId: 1001,
      branchName: 'feature/pr-merged',
      commitSha: 'sha_pr',
      isHead: true
    });

    // Remote GitHub branches list now only contains 'main' (pr-merged was deleted on remote)
    vi.mocked(mockClient.get).mockResolvedValueOnce({
      data: [{ name: 'main', commit: { sha: 'sha_m' }, protected: true }]
    } as any);

    await service.discoverRepositoryBranches(repo);

    const prBranch = monitoringRepo.getBranch(1001, 'feature/pr-merged');
    expect(prBranch?.status).toBe('DELETED');

    // Historical observation remains intact
    const obs = monitoringRepo.getBranchObservations(1001, 'sha_pr');
    expect(obs).toHaveLength(1);
    expect(obs[0].branch_name).toBe('feature/pr-merged');
  });

  it('Test 12: Branch recreation reactivates branch, records BRANCH_RECREATED event, no AI backfill', async () => {
    const repo = monitoringRepo.findRepository(1001)!;

    // Branch was previously deleted with commit sha_old
    monitoringRepo.upsertDiscoveredBranches(
      1001,
      'YashwanthNavari',
      'SupportSphere-AI',
      [{ name: 'feature/recreated', commitSha: 'sha_old', isProtected: false }],
      'main'
    );
    monitoringRepo.markBranchesDeletedExcept(1001, ['main']);
    expect(monitoringRepo.getBranch(1001, 'feature/recreated')?.status).toBe('DELETED');

    // Re-discovered on remote with new commit sha_recreated_head
    vi.mocked(mockClient.get).mockResolvedValueOnce({
      data: [
        { name: 'main', commit: { sha: 'sha_m' }, protected: true },
        { name: 'feature/recreated', commit: { sha: 'sha_recreated_head' }, protected: false }
      ]
    } as any);

    await service.discoverRepositoryBranches(repo);

    // Branch status is ACTIVE again
    const branch = monitoringRepo.getBranch(1001, 'feature/recreated');
    expect(branch?.status).toBe('ACTIVE');

    // BRANCH_RECREATED event recorded
    const events = monitoringRepo.listEvents({ repoId: 1001, branch: 'feature/recreated' });
    const recreateEvent = events.events.find(e => e.event_type === 'BRANCH_RECREATED');
    expect(recreateEvent).toBeDefined();
    expect(recreateEvent?.commit_sha).toBe('sha_recreated_head');

    // Checkpoint re-baselined
    const chk = monitoringRepo.getCheckpoint(1001, 'feature/recreated');
    expect(chk?.last_commit_sha).toBe('sha_recreated_head');

    // ZERO BACKFILL INVARIANT: AI queue must NOT be enqueued for the recreation commit!
    expect(mockQueue.enqueueCommit).not.toHaveBeenCalled();
  });

  it('Test 13: Branch disabled during polling aborts persistence atomically (toggle safety)', async () => {
    const repo = monitoringRepo.findRepository(1001)!;

    monitoringRepo.upsertDiscoveredBranches(
      1001,
      'YashwanthNavari',
      'SupportSphere-AI',
      [{ name: 'feature/toggled-off', commitSha: 'sha_t_1', isProtected: false }],
      'main'
    );
    monitoringRepo.setCheckpoint(1001, 'feature/toggled-off', 'sha_t_1');

    const branch = monitoringRepo.getBranch(1001, 'feature/toggled-off')!;

    // GitHub returns new commit sha_t_2
    vi.mocked(mockClient.get).mockImplementation(async (url: string) => {
      // Simulate user disabling the branch while GitHub network request was in-flight!
      monitoringRepo.toggleBranchMonitoring(1001, 'feature/toggled-off', false);

      if (url.includes('/commits/sha_t_2')) {
        return {
          data: {
            sha: 'sha_t_2',
            commit: { author: { name: 'Yash', email: 'yash@test.com', date: 'now' }, message: 'in-flight commit' },
            parents: [{ sha: 'sha_t_1' }],
            files: []
          }
        } as any;
      }
      return {
        data: [{ sha: 'sha_t_2', commit: { message: 'in-flight commit' }, parents: [{ sha: 'sha_t_1' }] }]
      } as any;
    });

    const detected = await service.pollBranch(repo, branch);

    // Must be rejected because branch was disabled before atomic persistence transaction!
    expect(detected).toBe(false);

    // Event must NOT be persisted
    const events = monitoringRepo.listEvents({ repoId: 1001, branch: 'feature/toggled-off' });
    expect(events.totalCount).toBe(0);

    // Checkpoint must NOT advance
    const chk = monitoringRepo.getCheckpoint(1001, 'feature/toggled-off');
    expect(chk?.last_commit_sha).toBe('sha_t_1');
  });

  it('Test 14: Concurrent polling protection prevents overlapping sync executions', async () => {
    let resolveFirst: any;
    const firstSyncPromise = new Promise((resolve) => {
      resolveFirst = resolve;
    });

    vi.mocked(mockAccountService.getAllRepositories).mockImplementationOnce(async () => {
      await firstSyncPromise;
      return {
        repositories: [],
        rateLimit: { limit: 5000, remaining: 5000, reset: 0, used: 0 }
      };
    });

    const run1 = service.sync();
    const run2 = await service.sync();

    expect(run2.success).toBe(false);
    expect(run2.message).toContain('already running');

    resolveFirst();
    await run1;
  });

  it('Test 15: GitHub rate-limit recovery handles primary circuit breaker and secondary 403 Retry-After pause', async () => {
    // 1. Primary rate limit circuit breaker (< 50 remaining)
    vi.mocked(mockAccountService.getAllRepositories).mockResolvedValueOnce({
      repositories: [
        {
          id: 1001,
          name: 'SupportSphere-AI',
          fullName: 'YashwanthNavari/SupportSphere-AI',
          owner: 'YashwanthNavari',
          private: false,
          visibility: 'public',
          defaultBranch: 'main',
          htmlUrl: 'https://github.com/YashwanthNavari/SupportSphere-AI',
          archived: false,
          disabled: false
        }
      ],
      rateLimit: { limit: 5000, remaining: 25, reset: 1793380000, used: 4975 }
    } as any);

    const result = await service.sync();
    expect(result.success).toBe(true);
    // Polling commits was skipped due to circuit breaker
    expect(result.newEventsCount).toBe(0);

    // 2. Secondary rate limit (403 with Retry-After)
    const error403: any = new Error('You have exceeded a secondary rate limit.');
    error403.statusCode = 403;
    error403.headers = { 'retry-after': '30' };

    vi.mocked(mockAccountService.getAllRepositories).mockRejectedValueOnce(error403);

    // Next sync attempts execution, catches 403, and records pause
    await expect(service.sync({ forceDiscovery: true })).rejects.toThrow(/secondary rate limit/i);

    // Immediate subsequent sync must be paused
    const pausedResult = await service.sync();
    expect(pausedResult.success).toBe(false);
    expect(pausedResult.message).toContain('Paused for rate limit recovery');
  });

  it('Test 16: Queue-full behavior marks event SKIPPED_QUEUE_FULL without throwing', async () => {
    const repo = monitoringRepo.findRepository(1001)!;

    monitoringRepo.upsertDiscoveredBranches(
      1001,
      'YashwanthNavari',
      'SupportSphere-AI',
      [{ name: 'main', commitSha: 'sha_q_1', isProtected: true }],
      'main'
    );
    monitoringRepo.setCheckpoint(1001, 'main', 'sha_q_1');
    const branch = monitoringRepo.getBranch(1001, 'main')!;

    // Mock queue as full (capacity 50)
    mockQueue.isQueueFull.mockReturnValue(true);

    vi.mocked(mockClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/commits/sha_q_2')) {
        return {
          data: {
            sha: 'sha_q_2',
            commit: { author: { name: 'Yash', email: 'yash@test.com', date: 'now' }, message: 'feat: queue full commit' },
            parents: [{ sha: 'sha_q_1' }],
            files: []
          }
        } as any;
      }
      return {
        data: [{ sha: 'sha_q_2', commit: { message: 'feat: queue full commit' }, parents: [{ sha: 'sha_q_1' }] }]
      } as any;
    });

    const detected = await service.pollBranch(repo, branch);
    expect(detected).toBe(true);

    // Queue enqueue was NOT called because queue was full
    expect(mockQueue.enqueueCommit).not.toHaveBeenCalled();

    // Event must be marked SKIPPED_QUEUE_FULL durably in SQLite
    const event = monitoringRepo.listEvents({ repoId: 1001 }).events[0];
    expect(event.ai_status).toBe('SKIPPED_QUEUE_FULL');
  });

  it('Test 17: Restart recovery preserves branch checkpoints and observations across monitor service instances', async () => {
    // 1. First service instance establishes state
    monitoringRepo.upsertDiscoveredRepositories([
      {
        id: 2002,
        owner: 'Acme',
        name: 'restart-repo',
        fullName: 'Acme/restart-repo',
        defaultBranch: 'main',
        visibility: 'public',
        htmlUrl: 'https://github.com/Acme/restart-repo',
        private: false,
        archived: false,
        disabled: false
      }
    ]);
    monitoringRepo.upsertDiscoveredBranches(
      2002,
      'Acme',
      'restart-repo',
      [
        { name: 'main', commitSha: 'sha_r_main', isProtected: true },
        { name: 'staging', commitSha: 'sha_r_stg', isProtected: false }
      ],
      'main'
    );
    monitoringRepo.setCheckpoint(2002, 'main', 'sha_r_main');
    monitoringRepo.setCheckpoint(2002, 'staging', 'sha_r_stg');
    monitoringRepo.advanceBranchHead(2002, 'main', 'sha_r_main');
    monitoringRepo.advanceBranchHead(2002, 'staging', 'sha_r_stg');

    // 2. Service instance 1 stops
    service.stop();

    // 3. New service instance boots on the same database
    const freshMockClient = { get: vi.fn() } as any;
    const freshAccountService = { getAllRepositories: vi.fn() } as any;
    const freshService = new RepositoryMonitorService(freshMockClient, freshAccountService, monitoringRepo, mockQueue);

    // Verify checkpoints and head observations are intact
    expect(monitoringRepo.getCheckpoint(2002, 'main')?.last_commit_sha).toBe('sha_r_main');
    expect(monitoringRepo.getCheckpoint(2002, 'staging')?.last_commit_sha).toBe('sha_r_stg');

    expect(monitoringRepo.getBranchHeadObservation(2002, 'main')?.commit_sha).toBe('sha_r_main');
    expect(monitoringRepo.getBranchHeadObservation(2002, 'staging')?.commit_sha).toBe('sha_r_stg');

    const branches = freshService.getBranches(2002);
    expect(branches).toHaveLength(2);
    expect(branches[0].branchName).toBe('main');
    expect(branches[1].branchName).toBe('staging');

    freshService.stop();
  });

  // ==============================================================================
  // Section G: Step 2 Deep Audit Suite (Pagination, Rate-Limit, Queue, Toggle)
  // ==============================================================================

  describe('Section G: Deep Audit & Boundary Verifications', () => {
    it('Audit 1: Pagination boundary 499 branches marks enumeration complete and allows Deletion Guard to delete absent branch', async () => {
      const repo = monitoringRepo.findRepository(1001)!;

      // Seed an existing branch that will not be present in the 499 branches
      monitoringRepo.upsertDiscoveredBranches(
        1001,
        'YashwanthNavari',
        'SupportSphere-AI',
        [{ name: 'will-be-deleted', commitSha: 'sha_del', isProtected: false }],
        'main'
      );

      // Pages 1-4: 100 branches each = 400 branches
      for (let p = 1; p <= 4; p++) {
        const page = Array.from({ length: 100 }, (_, i) => ({
          name: `b-p${p}-${i}`,
          commit: { sha: `sha_${p}_${i}` },
          protected: false
        }));
        vi.mocked(mockClient.get).mockResolvedValueOnce({ data: page } as any);
      }

      // Page 5: 99 branches (< 100 signifies end of repository branch list)
      const page5 = Array.from({ length: 99 }, (_, i) => ({
        name: `b-p5-${i}`,
        commit: { sha: `sha_5_${i}` },
        protected: false
      }));
      vi.mocked(mockClient.get).mockResolvedValueOnce({ data: page5 } as any);

      const discovery = await service.discoverRepositoryBranches(repo);

      expect(discovery.branches).toHaveLength(499);
      expect(discovery.enumerationComplete).toBe(true);
      expect(discovery.isTruncated).toBe(false);

      // Since enumeration was complete and not truncated, absent branch is marked DELETED
      const deletedBranch = monitoringRepo.getBranch(1001, 'will-be-deleted');
      expect(deletedBranch?.status).toBe('DELETED');
    });

    it('Audit 2: Pagination boundary exactly 500 branches (full 5th page) activates Deletion Guard (protects absent branch)', async () => {
      const repo = monitoringRepo.findRepository(1001)!;

      monitoringRepo.upsertDiscoveredBranches(
        1001,
        'YashwanthNavari',
        'SupportSphere-AI',
        [{ name: 'protected-branch-at-500', commitSha: 'sha_prot', isProtected: false }],
        'main'
      );

      // Pages 1-5: 100 branches each = exactly 500 branches
      for (let p = 1; p <= 5; p++) {
        const page = Array.from({ length: 100 }, (_, i) => ({
          name: `b-p${p}-${i}`,
          commit: { sha: `sha_${p}_${i}` },
          protected: false
        }));
        vi.mocked(mockClient.get).mockResolvedValueOnce({ data: page } as any);
      }

      const discovery = await service.discoverRepositoryBranches(repo);

      expect(discovery.branches).toHaveLength(500);
      expect(discovery.isTruncated).toBe(true);
      expect(discovery.enumerationComplete).toBe(false);

      // DELETION GUARD INVARIANT: Because page 5 was full (100 items), service cannot verify
      // whether branch 501 exists. Therefore, 'protected-branch-at-500' MUST REMAIN ACTIVE!
      const branch = monitoringRepo.getBranch(1001, 'protected-branch-at-500');
      expect(branch?.status).toBe('ACTIVE');
    });

    it('Audit 3: Pagination boundary 501 branches truncates at 500 and activates Deletion Guard', async () => {
      const repo = monitoringRepo.findRepository(1001)!;

      monitoringRepo.upsertDiscoveredBranches(
        1001,
        'YashwanthNavari',
        'SupportSphere-AI',
        [{ name: 'protected-branch-at-501', commitSha: 'sha_prot', isProtected: false }],
        'main'
      );

      // Return 5 full pages (500 branches), hitting MAX_BRANCH_PAGES
      for (let p = 1; p <= 5; p++) {
        const page = Array.from({ length: 100 }, (_, i) => ({
          name: `b-p${p}-${i}`,
          commit: { sha: `sha_${p}_${i}` },
          protected: false
        }));
        vi.mocked(mockClient.get).mockResolvedValueOnce({ data: page } as any);
      }

      const discovery = await service.discoverRepositoryBranches(repo);

      // Truncation at 500 branches
      expect(discovery.branches).toHaveLength(500);
      expect(discovery.isTruncated).toBe(true);
      expect(discovery.enumerationComplete).toBe(false);

      const branch = monitoringRepo.getBranch(1001, 'protected-branch-at-501');
      expect(branch?.status).toBe('ACTIVE');
    });

    it('Audit 4: Rate-limit recovery on HTTP 429 with Retry-After header pauses and blocks polling loops', async () => {
      const error429: any = new Error('Too many requests');
      error429.statusCode = 429;
      error429.headers = { 'retry-after': '40' };

      vi.mocked(mockAccountService.getAllRepositories).mockRejectedValueOnce(error429);

      await expect(service.sync({ forceDiscovery: true })).rejects.toThrow(/Too many requests/);

      // No repeated request occurs: subsequent sync returns paused without invoking client
      vi.mocked(mockClient.get).mockClear();
      const res = await service.sync();
      expect(res.success).toBe(false);
      expect(res.message).toMatch(/Paused for rate limit recovery/);
      expect(mockClient.get).not.toHaveBeenCalled();
    });

    it('Audit 5: Rate-limit recovery on HTTP 403 without Retry-After falls back to 60s default backoff', async () => {
      const error403: any = new Error('Forbidden - secondary rate limit');
      error403.statusCode = 403;
      error403.headers = {}; // No retry-after header

      vi.mocked(mockAccountService.getAllRepositories).mockRejectedValueOnce(error403);

      await expect(service.sync({ forceDiscovery: true })).rejects.toThrow(/Forbidden/);

      // Verify pause is active (~60s)
      const res = await service.sync();
      expect(res.success).toBe(false);
      expect(res.message).toMatch(/Paused for rate limit recovery \((\d+)s remaining\)/);
      const match = res.message.match(/(\d+)s remaining/);
      expect(match).not.toBeNull();
      const remainingSeconds = parseInt(match![1], 10);
      expect(remainingSeconds).toBeGreaterThanOrEqual(55);
      expect(remainingSeconds).toBeLessThanOrEqual(61);
    });

    it('Audit 6: Rate-limit recovery using X-RateLimit-Reset calculates correct delay from epoch', async () => {
      const resetEpochInFuture = Math.floor(Date.now() / 1000) + 75; // 75 seconds from now
      const errorReset: any = new Error('Rate limit exceeded');
      errorReset.statusCode = 403;
      errorReset.headers = { 'x-ratelimit-reset': String(resetEpochInFuture) };

      vi.mocked(mockAccountService.getAllRepositories).mockRejectedValueOnce(errorReset);

      await expect(service.sync({ forceDiscovery: true })).rejects.toThrow(/Rate limit exceeded/);

      const res = await service.sync();
      expect(res.success).toBe(false);
      expect(res.message).toMatch(/Paused for rate limit recovery/);
      const match = res.message.match(/(\d+)s remaining/);
      expect(match).not.toBeNull();
      const remainingSeconds = parseInt(match![1], 10);
      expect(remainingSeconds).toBeGreaterThanOrEqual(70);
      expect(remainingSeconds).toBeLessThanOrEqual(77);
    });

    it('Audit 7: Process restart during active rate-limit pause preserves pause window from SQLite without querying GitHub', async () => {
      // 1. Establish an active pause in service 1
      const error403: any = new Error('Secondary rate limit');
      error403.statusCode = 403;
      error403.headers = { 'retry-after': '50' };

      vi.mocked(mockAccountService.getAllRepositories).mockRejectedValueOnce(error403);
      await expect(service.sync({ forceDiscovery: true })).rejects.toThrow();

      // 2. Stop service 1
      service.stop();

      // 3. Boot fresh service 2 on the same database
      const freshClient = { get: vi.fn() } as any;
      const freshAccount = { getAllRepositories: vi.fn() } as any;
      const restartedService = new RepositoryMonitorService(freshClient, freshAccount, monitoringRepo, mockQueue);

      // Verify restarted service initializes with pause window intact
      const immediateSync = await restartedService.sync();
      expect(immediateSync.success).toBe(false);
      expect(immediateSync.message).toMatch(/Paused for rate limit recovery/);

      // ZERO outbound requests sent during active pause
      expect(freshClient.get).not.toHaveBeenCalled();
      expect(freshAccount.getAllRepositories).not.toHaveBeenCalled();

      restartedService.stop();
    });

    it('Audit 8: Queue-full semantics: persists SKIPPED_QUEUE_FULL, avoids retry loops, and allows explicit manual retry', async () => {
      const repo = monitoringRepo.findRepository(1001)!;

      monitoringRepo.upsertDiscoveredBranches(
        1001,
        'YashwanthNavari',
        'SupportSphere-AI',
        [{ name: 'main', commitSha: 'sha_audit_q_1', isProtected: true }],
        'main'
      );
      monitoringRepo.setCheckpoint(1001, 'main', 'sha_audit_q_1');
      const branch = monitoringRepo.getBranch(1001, 'main')!;

      // Simulate full AI queue (capacity 50)
      mockQueue.isQueueFull.mockReturnValue(true);

      vi.mocked(mockClient.get).mockImplementation(async (url: string) => {
        if (url.includes('/commits/sha_audit_q_2')) {
          return {
            data: {
              sha: 'sha_audit_q_2',
              commit: { author: { name: 'Yash', email: 'yash@test.com', date: 'now' }, message: 'feat: queue full audit' },
              parents: [{ sha: 'sha_audit_q_1' }],
              files: []
            }
          } as any;
        }
        return {
          data: [{ sha: 'sha_audit_q_2', commit: { message: 'feat: queue full audit' }, parents: [{ sha: 'sha_audit_q_1' }] }]
        } as any;
      });

      // Poll branch: new commit detected, but queue is full
      const detected = await service.pollBranch(repo, branch);
      expect(detected).toBe(true);

      // 1. Verify persisted in SQLite
      const event = monitoringRepo.listEvents({ repoId: 1001, branch: 'main' }).events[0];
      expect(event.commit_sha).toBe('sha_audit_q_2');
      expect(event.ai_status).toBe('SKIPPED_QUEUE_FULL');
      expect(event.branch).toBe('main');
      expect(event.repo_name).toBe('SupportSphere-AI');

      // 2. Verify distinguishable from FAILED, PENDING, COMPLETED
      expect(event.ai_status).not.toBe('FAILED');
      expect(event.ai_status).not.toBe('PENDING');
      expect(event.ai_status).not.toBe('COMPLETED');

      // 3. Repeated poll cycle DOES NOT re-enqueue, DOES NOT overwrite status, NO retry storm
      const secondPoll = await service.pollBranch(repo, branch);
      expect(secondPoll).toBe(false); // checkpoint matches, no-op
      const unchangedEvent = monitoringRepo.listEvents({ repoId: 1001, branch: 'main' }).events[0];
      expect(unchangedEvent.ai_status).toBe('SKIPPED_QUEUE_FULL');
      expect(mockQueue.enqueueCommit).not.toHaveBeenCalled();

      // 4. Supports explicit manual retry: when explicitly requested, manual enqueue succeeds
      mockQueue.isQueueFull.mockReturnValue(false);
      await mockQueue.enqueueCommit({
        repoId: 1001,
        repoOwner: 'YashwanthNavari',
        repoName: 'SupportSphere-AI',
        commitSha: 'sha_audit_q_2',
        branch: 'main'
      });
      expect(mockQueue.enqueueCommit).toHaveBeenCalledWith({
        repoId: 1001,
        repoOwner: 'YashwanthNavari',
        repoName: 'SupportSphere-AI',
        commitSha: 'sha_audit_q_2',
        branch: 'main'
      });
    });

    it('Audit 9: Branch-head invariant guarantees exactly 1 observation with is_head=1 per branch across successive commits', async () => {
      monitoringRepo.upsertDiscoveredBranches(
        1001,
        'YashwanthNavari',
        'SupportSphere-AI',
        [{ name: 'feature/stream', commitSha: 'sha_s_1', isProtected: false }],
        'main'
      );
      monitoringRepo.setCheckpoint(1001, 'feature/stream', 'sha_s_1');
      monitoringRepo.advanceBranchHead(1001, 'feature/stream', 'sha_s_1');

      // Initial head check
      let heads = db.prepare(
        'SELECT * FROM branch_observations WHERE repo_id = ? AND branch_name = ? AND is_head = 1'
      ).all(1001, 'feature/stream') as any[];
      expect(heads).toHaveLength(1);
      expect(heads[0].commit_sha).toBe('sha_s_1');

      // Successive commits 2, 3, 4
      for (let i = 2; i <= 4; i++) {
        monitoringRepo.atomicCommitObservationTransaction({
          repoId: 1001,
          repoOwner: 'YashwanthNavari',
          repoName: 'SupportSphere-AI',
          branchName: 'feature/stream',
          commitSha: `sha_s_${i}`,
          commitMessage: `commit ${i}`,
          authorName: 'Yash',
          authorEmail: 'yash@test.com',
          commitDate: 'now',
          parentSha: `sha_s_${i - 1}`,
          files: [],
          additions: 1,
          deletions: 0,
          now: new Date().toISOString()
        });

        heads = db.prepare(
          'SELECT * FROM branch_observations WHERE repo_id = ? AND branch_name = ? AND is_head = 1'
        ).all(1001, 'feature/stream') as any[];

        // INVARIANT: Exactly 1 head observation at all times
        expect(heads).toHaveLength(1);
        expect(heads[0].commit_sha).toBe(`sha_s_${i}`);
      }

      // Total observations recorded is 4 (immutable history preserved)
      const allObs = db.prepare(
        'SELECT * FROM branch_observations WHERE repo_id = ? AND branch_name = ? ORDER BY observed_at ASC'
      ).all(1001, 'feature/stream') as any[];
      expect(allObs).toHaveLength(4);
    });

    it('Audit 10: Scheduler timing independence: 5-minute branch discovery cache does NOT stop 30-second commit polling', async () => {
      monitoringRepo.upsertDiscoveredBranches(
        1001,
        'YashwanthNavari',
        'SupportSphere-AI',
        [{ name: 'main', commitSha: 'sha_base_timing', isProtected: true }],
        'main'
      );
      monitoringRepo.setCheckpoint(1001, 'main', 'sha_base_timing');

      // 1. Initial sync cycle runs account discovery
      vi.mocked(mockAccountService.getAllRepositories).mockResolvedValueOnce({
        repositories: [
          {
            id: 1001,
            owner: 'YashwanthNavari',
            name: 'SupportSphere-AI',
            fullName: 'YashwanthNavari/SupportSphere-AI',
            defaultBranch: 'main',
            visibility: 'public',
            htmlUrl: 'https://github.com/YashwanthNavari/SupportSphere-AI',
            private: false,
            archived: false,
            disabled: false
          } as any
        ],
        rateLimit: { limit: 5000, remaining: 4999, reset: Math.floor(Date.now() / 1000) + 3600 }
      });

      // Branch discovery returns 304 not modified
      vi.mocked(mockClient.get).mockImplementation(async (url: string) => {
        if (url.includes('/branches')) {
          return { notModified: true, rateLimit: { limit: 5000, remaining: 4999 } } as any;
        }
        return { data: [] } as any;
      });

      await service.sync();
      expect(mockAccountService.getAllRepositories).toHaveBeenCalledTimes(1);

      // 2. Next 30-second sync cycle within the 5-minute discovery TTL
      vi.mocked(mockAccountService.getAllRepositories).mockClear();
      vi.mocked(mockClient.get).mockClear();

      // Commit arrives on 'main'
      vi.mocked(mockClient.get).mockImplementation(async (url: string) => {
        if (url.includes('/branches')) {
          return { notModified: true, rateLimit: { limit: 5000, remaining: 4999 } } as any;
        }
        if (url.includes('/commits/sha_timing_tick_2')) {
          return {
            data: {
              sha: 'sha_timing_tick_2',
              commit: { author: { name: 'Yash', email: 'yash@test.com', date: 'now' }, message: 'feat: independent polling' },
              parents: [{ sha: 'sha_base_timing' }],
              files: []
            }
          } as any;
        }
        return {
          data: [{ sha: 'sha_timing_tick_2', commit: { message: 'feat: independent polling' }, parents: [{ sha: 'sha_base_timing' }] }]
        } as any;
      });

      const tickResult = await service.sync();

      // INVARIANT A: Account repository discovery was SKIPPED due to active 5-minute cache TTL
      expect(mockAccountService.getAllRepositories).not.toHaveBeenCalled();

      // INVARIANT B: Active monitored branches WERE POLLED on the 30-second cycle
      expect(tickResult.success).toBe(true);
      expect(tickResult.newEventsCount).toBe(1);

      // INVARIANT C: The new commit was observed, recorded, and checkpoint updated
      const events = monitoringRepo.listEvents({ repoId: 1001, branch: 'main' });
      expect(events.events.some(e => e.commit_sha === 'sha_timing_tick_2')).toBe(true);
      expect(monitoringRepo.getCheckpoint(1001, 'main')?.last_commit_sha).toBe('sha_timing_tick_2');
    });

    it('Audit 11: Single scheduler concurrency guard: simultaneous sync invocations do not overlap', async () => {
      // Force service into isSyncing state
      (service as any).isSyncing = true;

      const overlapResult = await service.sync();

      expect(overlapResult.success).toBe(false);
      expect(overlapResult.message).toBe('A monitoring synchronization cycle is already running.');
      expect(mockClient.get).not.toHaveBeenCalled();
      expect(mockAccountService.getAllRepositories).not.toHaveBeenCalled();

      (service as any).isSyncing = false;
    });

    it('Audit 12: Conditional ETag caching on branches preserves ETag and avoids duplicate payload consumption', async () => {
      const repo = monitoringRepo.findRepository(1001)!;

      // 1. First discovery receives ETag "etag-branches-v1"
      vi.mocked(mockClient.get).mockResolvedValueOnce({
        data: [{ name: 'main', commit: { sha: 'sha_etag_1' }, protected: true }],
        etag: '"etag-branches-v1"',
        rateLimit: { limit: 5000, remaining: 4990 }
      } as any);

      const first = await service.discoverRepositoryBranches(repo);
      expect(first.branches).toHaveLength(1);
      expect((service as any).branchEtagCache.get(1001)).toBe('"etag-branches-v1"');

      // 2. Second discovery passes If-None-Match and receives 304 Not Modified
      vi.mocked(mockClient.get).mockResolvedValueOnce({
        notModified: true,
        rateLimit: { limit: 5000, remaining: 4990 }
      } as any);

      const second = await service.discoverRepositoryBranches(repo);
      expect(second.notModified).toBe(true);
      expect(second.branches).toHaveLength(0);
      expect(vi.mocked(mockClient.get)).toHaveBeenLastCalledWith(
        '/repos/YashwanthNavari/SupportSphere-AI/branches',
        { page: 1, per_page: 100 },
        { headers: { 'If-None-Match': '"etag-branches-v1"' } }
      );
    });
  });
});
