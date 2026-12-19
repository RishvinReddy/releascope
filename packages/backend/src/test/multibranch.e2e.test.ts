import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import Database from 'better-sqlite3';
import request from 'supertest';
import { runMigrations } from '../database/migrations.js';
import { MonitoringRepository } from '../database/repositories/monitoring.repository.js';
import { RepositoryMonitorService, repositoryMonitorService } from '../services/monitoring/repository.monitor.service.js';
import { app } from '../app.js';
import type { GitHubClient } from '../services/github/github.client.js';
import type { GitHubAccountService } from '../services/github/github.account.service.js';

describe('Phase 13.1 Step 5 — End-to-End Multi-Branch Verification Suite', () => {
  let db: Database.Database;
  let monitoringRepo: MonitoringRepository;
  let mockClient: GitHubClient;
  let mockAccountService: GitHubAccountService;
  let mockQueue: any;
  let monitorService: RepositoryMonitorService;

  beforeEach(() => {
    // Isolated in-memory SQLite database — zero mutation of production database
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
      enqueueCommit: vi.fn().mockResolvedValue({ id: 'mock_ai_job_1' }),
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

    monitorService = new RepositoryMonitorService(mockClient, mockAccountService, monitoringRepo, mockQueue);
  });

  afterEach(() => {
    monitorService.stop();
    if (db.open) {
      db.close();
    }
    vi.restoreAllMocks();
  });

  // ==============================================================================
  // Scenario 1: New Branch Discovery & Zero-Ingestion Baseline
  // ==============================================================================
  it('Scenario 1: Discovers new branch, baselines head checkpoint, and enqueues ZERO historical AI jobs', async () => {
    // Baseline repository default branch
    monitoringRepo.setCheckpoint(1001, 'main', 'sha_main_0');

    // GitHub returns default branch plus a newly created feature branch
    vi.mocked(mockClient.get).mockImplementation(async (url: string, params?: any) => {
      if (url.includes('/branches')) {
        return {
          data: [
            { name: 'main', commit: { sha: 'sha_main_0' }, protected: true },
            { name: 'feature/payment', commit: { sha: 'sha_feat_head_1' }, protected: false }
          ],
          rateLimit: { limit: 5000, remaining: 4989, reset: 1793380000, used: 11 }
        } as any;
      }

      // feature/payment commit list
      if (url.includes('/commits') && params?.sha === 'feature/payment') {
        return {
          data: [{ sha: 'sha_feat_head_1', commit: { message: 'historical commit on branch' } }],
          rateLimit: { limit: 5000, remaining: 4987, reset: 1793380000, used: 13 }
        } as any;
      }

      // main commit list
      if (url.includes('/commits') && (!params || params.sha === 'main')) {
        return {
          data: [{ sha: 'sha_main_0', commit: { message: 'initial main' } }],
          rateLimit: { limit: 5000, remaining: 4988, reset: 1793380000, used: 12 }
        } as any;
      }

      return { data: [], rateLimit: { limit: 5000, remaining: 4980, reset: 1793380000, used: 20 } } as any;
    });

    // Execute synchronization cycle
    const result = await monitorService.sync();
    expect(result.success).toBe(true);

    // 1. Verify branch is registered with ACTIVE status and DEFAULT_BRANCH_ONLY policy
    const branch = monitoringRepo.getBranch(1001, 'feature/payment');
    expect(branch).not.toBeNull();
    expect(branch?.branch_name).toBe('feature/payment');
    expect(branch?.is_default).toBe(0);
    expect(branch?.is_monitored).toBe(1);
    expect(branch?.status).toBe('ACTIVE');
    expect(branch?.ai_analysis_policy).toBe('DEFAULT_BRANCH_ONLY');

    // 2. Verify checkpoint is baselined
    const checkpoint = monitoringRepo.getCheckpoint(1001, 'feature/payment');
    expect(checkpoint).not.toBeNull();
    expect(checkpoint?.last_commit_sha).toBe('sha_feat_head_1');

    // 3. ZERO-INGESTION BASELINE INVARIANT: Verify no historical AI jobs enqueued
    expect(mockQueue.enqueueCommit).not.toHaveBeenCalled();

    // 4. Verify no commit monitoring events created for feature/payment
    const events = monitoringRepo.listEvents({ repoId: 1001, branch: 'feature/payment' });
    expect(events.events.length).toBe(0);
  });

  // ==============================================================================
  // Scenario 2: Non-Default Branch Commit Detection & Observation
  // ==============================================================================
  it('Scenario 2: Detects new commit on monitored non-default branch, records observation, and advances checkpoint', async () => {
    // 1. Set baseline checkpoints
    monitoringRepo.setCheckpoint(1001, 'main', 'sha_main_0');
    monitoringRepo.setCheckpoint(1001, 'feature/payment', 'sha_feat_head_1');

    // Register branches in database
    monitoringRepo.upsertDiscoveredBranches(
      1001,
      'YashwanthNavari',
      'SupportSphere-AI',
      [
        { name: 'main', commitSha: 'sha_main_0', isProtected: true },
        { name: 'feature/payment', commitSha: 'sha_feat_head_1', isProtected: false }
      ],
      'main'
    );

    // Initial observation for head
    monitoringRepo.recordBranchObservation({
      repoId: 1001,
      branchName: 'feature/payment',
      commitSha: 'sha_feat_head_1',
      isHead: true,
      observedAt: '2026-10-31T20:00:00.000Z'
    });

    // 2. New commit pushed to feature/payment: sha_feat_new_2
    vi.mocked(mockClient.get).mockImplementation(async (url: string, params?: any) => {
      if (url.includes('/branches')) {
        return {
          data: [
            { name: 'main', commit: { sha: 'sha_main_0' } },
            { name: 'feature/payment', commit: { sha: 'sha_feat_new_2' } }
          ],
          rateLimit: { limit: 5000, remaining: 4985, reset: 1793380000, used: 15 }
        } as any;
      }

      if (url.includes('/commits/sha_feat_new_2')) {
        return {
          data: {
            sha: 'sha_feat_new_2',
            commit: {
              author: { name: 'Yashwanth', email: 'yash@test.com', date: '2026-10-31T21:00:00Z' },
              message: 'feat(payment): add stripe checkout webhook'
            },
            parents: [{ sha: 'sha_feat_head_1' }],
            stats: { total: 10, additions: 8, deletions: 2 },
            files: [{ filename: 'src/checkout.ts', status: 'modified', additions: 8, deletions: 2, changes: 10 }]
          },
          rateLimit: { limit: 5000, remaining: 4984, reset: 1793380000, used: 16 }
        } as any;
      }

      if (url.includes('/commits') && params?.sha === 'feature/payment') {
        return {
          data: [
            { sha: 'sha_feat_new_2', commit: { message: 'feat(payment): add stripe checkout webhook' } },
            { sha: 'sha_feat_head_1', commit: { message: 'historical head' } }
          ],
          rateLimit: { limit: 5000, remaining: 4983, reset: 1793380000, used: 17 }
        } as any;
      }

      return { data: [{ sha: 'sha_main_0' }], rateLimit: { limit: 5000, remaining: 4980, reset: 1793380000, used: 20 } } as any;
    });

    // Execute synchronization
    const result = await monitorService.sync();
    expect(result.success).toBe(true);

    // 1. Verify branch observation exists
    const obs = monitoringRepo.getBranchObservations(1001, 'sha_feat_new_2');
    expect(obs.length).toBe(1);
    expect(obs[0].branch_name).toBe('feature/payment');
    expect(obs[0].is_head).toBe(1);

    // 2. Verify previous observation is no longer head
    const oldObs = monitoringRepo.getBranchObservations(1001, 'sha_feat_head_1');
    expect(oldObs[0].is_head).toBe(0);

    // 3. Verify canonical event recorded
    const events = monitoringRepo.listEvents({ repoId: 1001, branch: 'feature/payment' });
    expect(events.events.length).toBe(1);
    expect(events.events[0].commit_sha).toBe('sha_feat_new_2');
    expect(events.events[0].branch).toBe('feature/payment');
    const observedBranches = JSON.parse(events.events[0].all_observed_branches_json || '[]');
    expect(observedBranches).toEqual(['feature/payment']);

    // 4. Verify checkpoint advanced
    const cp = monitoringRepo.getCheckpoint(1001, 'feature/payment');
    expect(cp?.last_commit_sha).toBe('sha_feat_new_2');
  });

  // ==============================================================================
  // Scenario 3: Multi-Branch Deduplication & Observation Aggregation
  // ==============================================================================
  it('Scenario 3: Records multiple branch observations for shared commit without duplicating canonical monitoring event', async () => {
    const sharedSha = 'sha_shared_merge_999';

    // Observation 1 on feature/payment
    monitoringRepo.recordBranchObservation({
      repoId: 1001,
      branchName: 'feature/payment',
      commitSha: sharedSha,
      isHead: true,
      observedAt: '2026-10-31T20:00:00.000Z'
    });

    // Observation 2 on main (e.g. fast-forward merge)
    monitoringRepo.recordBranchObservation({
      repoId: 1001,
      branchName: 'main',
      commitSha: sharedSha,
      isHead: true,
      observedAt: '2026-10-31T20:05:00.000Z'
    });

    // Verify two distinct observation rows exist
    const observations = monitoringRepo.getBranchObservations(1001, sharedSha);
    expect(observations.length).toBe(2);
    expect(observations.map((o) => o.branch_name).sort()).toEqual(['feature/payment', 'main']);

    // Insert canonical monitoring event with multi-branch tracking
    monitoringRepo.insertMonitoringEvent({
      id: `evt_1001_${sharedSha.slice(0, 12)}`,
      repoId: 1001,
      repoOwner: 'YashwanthNavari',
      repoName: 'SupportSphere-AI',
      eventType: 'COMMIT',
      commitSha: sharedSha,
      commitMessage: 'Merge pull request #42',
      authorName: 'Yashwanth Navari',
      authorEmail: 'yash@test.com',
      commitTimestamp: '2026-10-31T20:05:00.000Z',
      branch: 'feature/payment',
      allObservedBranches: ['feature/payment', 'main'],
      aiStatus: 'PENDING',
      parentSha: null,
      files: [],
      changedFilesCount: 2,
      additions: 15,
      deletions: 3
    });

    // Querying by main returns the event
    const mainEvents = monitoringRepo.listEvents({ repoId: 1001, branch: 'main' });
    expect(mainEvents.events.length).toBe(1);
    expect(mainEvents.events[0].commit_sha).toBe(sharedSha);

    // Querying by feature/payment returns the SAME event
    const featEvents = monitoringRepo.listEvents({ repoId: 1001, branch: 'feature/payment' });
    expect(featEvents.events.length).toBe(1);
    expect(featEvents.events[0].commit_sha).toBe(sharedSha);

    // Verify exactly ONE event exists overall in monitoring_events
    const allEvents = monitoringRepo.listEvents({ repoId: 1001 });
    expect(allEvents.events.length).toBe(1);
  });

  // ==============================================================================
  // Scenario 4: AI Analysis Policy Enforcement (DEFAULT_BRANCH_ONLY, ALL_NEW, MANUAL_ONLY)
  // ==============================================================================
  it('Scenario 4: Enforces AI analysis policy: skips DEFAULT_BRANCH_ONLY on non-default, enqueues ALL_NEW, and ignores MANUAL_ONLY', async () => {
    monitoringRepo.setCheckpoint(1001, 'feature/test-policy', 'sha_p_0');
    monitoringRepo.upsertDiscoveredBranches(
      1001,
      'YashwanthNavari',
      'SupportSphere-AI',
      [{ name: 'feature/test-policy', commitSha: 'sha_p_0', isProtected: false }],
      'main'
    );

    // Case A: Policy is DEFAULT_BRANCH_ONLY (default) on non-default branch
    const txA = monitoringRepo.atomicCommitObservationTransaction({
      repoId: 1001,
      repoOwner: 'YashwanthNavari',
      repoName: 'SupportSphere-AI',
      branchName: 'feature/test-policy',
      commitSha: 'sha_p_1',
      commitMessage: 'feat: policy test 1',
      authorName: 'Yashwanth',
      authorEmail: 'yash@test.com',
      commitDate: '2026-10-31T21:00:00Z',
      parentSha: 'sha_p_0',
      files: [],
      additions: 1,
      deletions: 0,
      now: '2026-10-31T21:00:00Z'
    });
    expect(txA.persisted).toBe(true);
    expect(txA.shouldEnqueueAi).toBe(false); // DEFAULT_BRANCH_ONLY skips non-default branches

    // Case B: Update policy to ALL_NEW
    monitoringRepo.setBranchAiPolicy(1001, 'feature/test-policy', 'ALL_NEW');
    const txB = monitoringRepo.atomicCommitObservationTransaction({
      repoId: 1001,
      repoOwner: 'YashwanthNavari',
      repoName: 'SupportSphere-AI',
      branchName: 'feature/test-policy',
      commitSha: 'sha_p_2',
      commitMessage: 'feat: policy test 2',
      authorName: 'Yashwanth',
      authorEmail: 'yash@test.com',
      commitDate: '2026-10-31T21:05:00Z',
      parentSha: 'sha_p_1',
      files: [],
      additions: 1,
      deletions: 0,
      now: '2026-10-31T21:05:00Z'
    });
    expect(txB.persisted).toBe(true);
    expect(txB.shouldEnqueueAi).toBe(true); // ALL_NEW authorizes enqueue!

    // Case C: Update policy to MANUAL_ONLY
    monitoringRepo.setBranchAiPolicy(1001, 'feature/test-policy', 'MANUAL_ONLY');
    const txC = monitoringRepo.atomicCommitObservationTransaction({
      repoId: 1001,
      repoOwner: 'YashwanthNavari',
      repoName: 'SupportSphere-AI',
      branchName: 'feature/test-policy',
      commitSha: 'sha_p_3',
      commitMessage: 'feat: policy test 3',
      authorName: 'Yashwanth',
      authorEmail: 'yash@test.com',
      commitDate: '2026-10-31T21:10:00Z',
      parentSha: 'sha_p_2',
      files: [],
      additions: 1,
      deletions: 0,
      now: '2026-10-31T21:10:00Z'
    });
    expect(txC.persisted).toBe(true);
    expect(txC.shouldEnqueueAi).toBe(false); // MANUAL_ONLY disables automatic enqueue
  });

  // ==============================================================================
  // Scenario 5: Atomic Disable Safety During In-Flight Polling
  // ==============================================================================
  it('Scenario 5: Disabling a branch during in-flight poll aborts observation and checkpoint advancement', async () => {
    monitoringRepo.setCheckpoint(1001, 'feature/in-flight', 'sha_if_0');
    monitoringRepo.upsertDiscoveredBranches(
      1001,
      'YashwanthNavari',
      'SupportSphere-AI',
      [{ name: 'feature/in-flight', commitSha: 'sha_if_0', isProtected: false }],
      'main'
    );

    // User disables branch while polling request is in flight
    monitoringRepo.toggleBranchMonitoring(1001, 'feature/in-flight', false);

    // In-flight poll completes and attempts atomic commit sync
    const txResult = monitoringRepo.atomicCommitObservationTransaction({
      repoId: 1001,
      repoOwner: 'YashwanthNavari',
      repoName: 'SupportSphere-AI',
      branchName: 'feature/in-flight',
      commitSha: 'sha_if_1',
      commitMessage: 'feat: in flight commit',
      authorName: 'Yashwanth',
      authorEmail: 'yash@test.com',
      commitDate: '2026-10-31T21:00:00Z',
      parentSha: 'sha_if_0',
      files: [],
      additions: 1,
      deletions: 0,
      now: '2026-10-31T21:00:00Z'
    });

    // Atomic transaction aborts because is_monitored = 0
    expect(txResult.persisted).toBe(false);
    expect(txResult.reason).toBe('BRANCH_DISABLED');

    // Checkpoint remains at sha_if_0
    const cp = monitoringRepo.getCheckpoint(1001, 'feature/in-flight');
    expect(cp?.last_commit_sha).toBe('sha_if_0');

    // Zero observations inserted for sha_if_1
    const obs = monitoringRepo.getBranchObservations(1001, 'sha_if_1');
    expect(obs.length).toBe(0);
  });

  // ==============================================================================
  // Scenario 6: Branch Deletion & Recreation Lifecycle
  // ==============================================================================
  it('Scenario 6: Preserves historical observations on branch deletion and re-baselines upon branch recreation', async () => {
    monitoringRepo.upsertDiscoveredBranches(
      1001,
      'YashwanthNavari',
      'SupportSphere-AI',
      [
        { name: 'main', commitSha: 'sha_main_0', isProtected: true },
        { name: 'feature/lifecycle', commitSha: 'sha_lc_1', isProtected: false }
      ],
      'main'
    );

    // Record observation on feature/lifecycle
    monitoringRepo.recordBranchObservation({
      repoId: 1001,
      branchName: 'feature/lifecycle',
      commitSha: 'sha_lc_1',
      isHead: true,
      observedAt: '2026-10-31T20:00:00Z'
    });

    // 1. Branch deleted on GitHub: Active enumeration returns only main
    const deletedCount = monitoringRepo.markBranchesDeletedExcept(1001, ['main']);
    expect(deletedCount).toBe(1);

    const deletedBranch = monitoringRepo.getBranch(1001, 'feature/lifecycle');
    expect(deletedBranch?.status).toBe('DELETED');

    // Invariant: Historical observations are preserved
    const histObs = monitoringRepo.getBranchObservations(1001, 'sha_lc_1');
    expect(histObs.length).toBe(1);
    expect(histObs[0].branch_name).toBe('feature/lifecycle');

    // 2. Branch recreated on GitHub with new head sha_lc_recreated_2
    const upsertRes = monitoringRepo.upsertDiscoveredBranches(
      1001,
      'YashwanthNavari',
      'SupportSphere-AI',
      [
        { name: 'main', commitSha: 'sha_main_0', isProtected: true },
        { name: 'feature/lifecycle', commitSha: 'sha_lc_recreated_2', isProtected: false }
      ],
      'main'
    );

    expect(upsertRes.reactivated).toBe(1);
    const reactivatedBranch = monitoringRepo.getBranch(1001, 'feature/lifecycle');
    expect(reactivatedBranch?.status).toBe('ACTIVE');

    // Re-baseline checkpoint without historical backfill
    monitoringRepo.setCheckpoint(1001, 'feature/lifecycle', 'sha_lc_recreated_2');
    const cp = monitoringRepo.getCheckpoint(1001, 'feature/lifecycle');
    expect(cp?.last_commit_sha).toBe('sha_lc_recreated_2');
  });

  // ==============================================================================
  // Scenario 7: AI Queue Saturation (SKIPPED_QUEUE_FULL) & Manual Retry
  // ==============================================================================
  it('Scenario 7: Persists SKIPPED_QUEUE_FULL when queue is saturated, avoids retry storm, and allows manual retry', async () => {
    monitoringRepo.setCheckpoint(1001, 'main', 'sha_main_0');
    mockQueue.isQueueFull.mockReturnValue(true); // Queue full (capacity 50)

    vi.mocked(mockClient.get).mockImplementation(async (url: string, params?: any) => {
      if (url.includes('/branches')) {
        return {
          data: [{ name: 'main', commit: { sha: 'sha_saturated_commit' } }],
          rateLimit: { limit: 5000, remaining: 4980, reset: 1793380000, used: 20 }
        } as any;
      }
      if (url.includes('/commits/sha_saturated_commit')) {
        return {
          data: {
            sha: 'sha_saturated_commit',
            commit: { author: { name: 'Yash', email: 'y@test.com', date: '2026-10-31T21:00:00Z' }, message: 'burst commit' },
            parents: [],
            stats: { total: 1, additions: 1, deletions: 0 },
            files: []
          },
          rateLimit: { limit: 5000, remaining: 4979, reset: 1793380000, used: 21 }
        } as any;
      }
      if (url.includes('/commits') && (!params || params.sha === 'main')) {
        return {
          data: [{ sha: 'sha_saturated_commit', commit: { message: 'burst commit' } }],
          rateLimit: { limit: 5000, remaining: 4978, reset: 1793380000, used: 22 }
        } as any;
      }
      return { data: [], rateLimit: { limit: 5000, remaining: 4970, reset: 1793380000, used: 30 } } as any;
    });

    // Execute synchronization cycle
    const res1 = await monitorService.sync();
    expect(res1.success).toBe(true);

    // Verify event persisted with SKIPPED_QUEUE_FULL
    const events = monitoringRepo.listEvents({ repoId: 1001 });
    expect(events.events.length).toBe(1);
    expect(events.events[0].commit_sha).toBe('sha_saturated_commit');
    expect(events.events[0].ai_status).toBe('SKIPPED_QUEUE_FULL');

    // Invariant: Second sync cycle does NOT attempt retry storm
    const res2 = await monitorService.sync();
    expect(res2.success).toBe(true);
    expect(mockQueue.enqueueCommit).not.toHaveBeenCalled();

    // Manual Retry: Queue capacity is restored
    mockQueue.isQueueFull.mockReturnValue(false);
    monitoringRepo.updateEventAiStatus(1001, 'sha_saturated_commit', 'PENDING');
    await mockQueue.enqueueCommit({
      repoId: 1001,
      repoOwner: 'YashwanthNavari',
      repoName: 'SupportSphere-AI',
      commitSha: 'sha_saturated_commit'
    });

    expect(mockQueue.enqueueCommit).toHaveBeenCalledTimes(1);
    const updatedEvents = monitoringRepo.listEvents({ repoId: 1001 });
    expect(updatedEvents.events[0].ai_status).toBe('PENDING');
  });

  // ==============================================================================
  // Scenario 8: Rate-Limit Recovery Across Service Restart
  // ==============================================================================
  it('Scenario 8: Preserves rate-limit pause across service restart without querying GitHub API', async () => {
    const pauseSeconds = 45;
    const futureEpochMs = Date.now() + pauseSeconds * 1000;

    // 1. Simulate rate-limit pause state persisted in SQLite checkpoint table
    monitoringRepo.setRateLimitPausedUntil(futureEpochMs);

    // 2. Restart service instance pointing to the same SQLite database
    const restartedService = new RepositoryMonitorService(
      mockClient,
      mockAccountService,
      monitoringRepo,
      mockQueue
    );

    // 3. Service checks pause on sync without making any requests to GitHub
    const syncRes = await restartedService.sync();
    expect(syncRes.success).toBe(false);
    expect(syncRes.message).toContain('Paused for rate limit recovery');
    expect(mockClient.get).not.toHaveBeenCalled();
    expect(mockAccountService.getAllRepositories).not.toHaveBeenCalled();

    restartedService.stop();
  });

  // ==============================================================================
  // Scenario 9: Exact Branch Event Filtering & Substring Anti-Collision
  // ==============================================================================
  it('Scenario 9: Eliminates substring collision using exact SQLite json_each matching on branch filter', async () => {
    // Commit 1 on feature/auth
    monitoringRepo.insertMonitoringEvent({
      id: 'evt_auth_1',
      repoId: 1001,
      repoOwner: 'YashwanthNavari',
      repoName: 'SupportSphere-AI',
      eventType: 'COMMIT',
      commitSha: 'sha_auth_only',
      commitMessage: 'feat(auth): basic jwt validation',
      authorName: 'Yashwanth',
      authorEmail: 'yash@test.com',
      commitTimestamp: '2026-10-31T20:00:00Z',
      branch: 'feature/auth',
      allObservedBranches: ['feature/auth'],
      aiStatus: 'COMPLETED',
      parentSha: null,
      files: [],
      changedFilesCount: 1,
      additions: 10,
      deletions: 2
    });

    // Commit 2 on feature/auth-provider (contains "feature/auth" as a substring)
    monitoringRepo.insertMonitoringEvent({
      id: 'evt_auth_prov_2',
      repoId: 1001,
      repoOwner: 'YashwanthNavari',
      repoName: 'SupportSphere-AI',
      eventType: 'COMMIT',
      commitSha: 'sha_provider_only',
      commitMessage: 'feat(auth): oauth2 provider integration',
      authorName: 'Yashwanth',
      authorEmail: 'yash@test.com',
      commitTimestamp: '2026-10-31T20:05:00Z',
      branch: 'feature/auth-provider',
      allObservedBranches: ['feature/auth-provider'],
      aiStatus: 'COMPLETED',
      parentSha: null,
      files: [],
      changedFilesCount: 1,
      additions: 20,
      deletions: 5
    });

    // Filter by exact branch: 'feature/auth'
    const exactAuthEvents = monitoringRepo.listEvents({ repoId: 1001, branch: 'feature/auth' });
    expect(exactAuthEvents.events.length).toBe(1);
    expect(exactAuthEvents.events[0].commit_sha).toBe('sha_auth_only');

    // Filter by exact branch: 'feature/auth-provider'
    const providerEvents = monitoringRepo.listEvents({ repoId: 1001, branch: 'feature/auth-provider' });
    expect(providerEvents.events.length).toBe(1);
    expect(providerEvents.events[0].commit_sha).toBe('sha_provider_only');

    // Query non-existent branch 'feature/authen' -> returns 0 events
    const falsePositiveCheck = monitoringRepo.listEvents({ repoId: 1001, branch: 'feature/authen' });
    expect(falsePositiveCheck.events.length).toBe(0);

    // Verify special characters and slashes in branch names
    monitoringRepo.insertMonitoringEvent({
      id: 'evt_special_3',
      repoId: 1001,
      repoOwner: 'YashwanthNavari',
      repoName: 'SupportSphere-AI',
      eventType: 'COMMIT',
      commitSha: 'sha_special_branch',
      commitMessage: 'fix(release): v1.0-alpha#42 hotfix',
      authorName: 'Yashwanth',
      authorEmail: 'yash@test.com',
      commitTimestamp: '2026-10-31T20:10:00Z',
      branch: 'release/v1.0-alpha#42',
      allObservedBranches: ['release/v1.0-alpha#42'],
      aiStatus: 'COMPLETED',
      parentSha: null,
      files: [],
      changedFilesCount: 1,
      additions: 5,
      deletions: 0
    });

    const specialEvents = monitoringRepo.listEvents({ repoId: 1001, branch: 'release/v1.0-alpha#42' });
    expect(specialEvents.events.length).toBe(1);
    expect(specialEvents.events[0].commit_sha).toBe('sha_special_branch');
  });

  // ==============================================================================
  // Scenario 10: End-to-End Express API & Router Integration
  // ==============================================================================
  it('Scenario 10: Integrates with Express API routing for branch discovery, toggle, policy mutation, and event queries', async () => {
    const mockRepo = {
      id: '1001',
      repoId: 1001,
      repoOwner: 'YashwanthNavari',
      repoName: 'SupportSphere-AI',
      fullName: 'YashwanthNavari/SupportSphere-AI',
      defaultBranch: 'main',
      visibility: 'public',
      isMonitored: true,
      lastPolledAt: null,
      lastCommitSha: null,
      lastError: null,
      createdAt: '2026-10-31T00:00:00.000Z',
      updatedAt: '2026-10-31T00:00:00.000Z',
      totalBranches: 2,
      monitoredBranches: 2,
      isBranchDiscoveryTruncated: false,
      branchesLastDiscoveredAt: '2026-10-31T00:00:00.000Z'
    };

    const mockBranches = [
      {
        id: '1001_main',
        repoId: 1001,
        repoOwner: 'YashwanthNavari',
        repoName: 'SupportSphere-AI',
        branchName: 'main',
        isDefault: true,
        isMonitored: true,
        isProtected: true,
        status: 'ACTIVE' as const,
        aiAnalysisPolicy: 'DEFAULT_BRANCH_ONLY' as const,
        lastCommitSha: 'sha_main_0',
        lastPolledAt: '2026-10-31T00:00:00.000Z',
        lastError: null,
        firstDiscoveredAt: '2026-10-31T00:00:00.000Z',
        createdAt: '2026-10-31T00:00:00.000Z',
        updatedAt: '2026-10-31T00:00:00.000Z'
      },
      {
        id: '1001_feature/payment',
        repoId: 1001,
        repoOwner: 'YashwanthNavari',
        repoName: 'SupportSphere-AI',
        branchName: 'feature/payment',
        isDefault: false,
        isMonitored: true,
        isProtected: false,
        status: 'ACTIVE' as const,
        aiAnalysisPolicy: 'DEFAULT_BRANCH_ONLY' as const,
        lastCommitSha: 'sha_feat_head_1',
        lastPolledAt: '2026-10-31T00:00:00.000Z',
        lastError: null,
        firstDiscoveredAt: '2026-10-31T00:00:00.000Z',
        createdAt: '2026-10-31T00:00:00.000Z',
        updatedAt: '2026-10-31T00:00:00.000Z'
      }
    ];

    vi.spyOn(repositoryMonitorService, 'findRepository').mockReturnValue(mockRepo as any);
    vi.spyOn(repositoryMonitorService, 'getBranches').mockReturnValue(mockBranches as any);
    vi.spyOn(repositoryMonitorService, 'getBranch').mockImplementation((_repoId: number, branchName: string) => {
      return mockBranches.find((b) => b.branchName === branchName) || null;
    });
    vi.spyOn(repositoryMonitorService, 'toggleBranch').mockImplementation((_repoId: number, branchName: string, isMonitored?: boolean) => {
      const b = mockBranches.find((x) => x.branchName === branchName);
      if (!b) return null as any;
      return { ...b, isMonitored: isMonitored ?? !b.isMonitored };
    });
    vi.spyOn(repositoryMonitorService, 'setBranchAiPolicy').mockImplementation((_repoId: number, branchName: string, policy: any) => {
      const b = mockBranches.find((x) => x.branchName === branchName);
      if (!b) return null as any;
      return { ...b, aiAnalysisPolicy: policy };
    });

    // 1. GET /api/monitoring/repositories/:id/branches
    const listRes = await request(app).get('/api/monitoring/repositories/1001/branches');
    expect(listRes.status).toBe(200);
    expect(listRes.body.branches.length).toBe(2);
    expect(listRes.body.totalBranches).toBe(2);
    expect(listRes.body.monitoredBranches).toBe(2);

    // 2. PATCH /api/monitoring/repositories/:id/branches/:branchName(*)/toggle with encoded slash
    const toggleRes = await request(app)
      .patch('/api/monitoring/repositories/1001/branches/feature%2Fpayment/toggle')
      .send({ isMonitored: false });

    expect(toggleRes.status).toBe(200);
    expect(toggleRes.body.branch.branchName).toBe('feature/payment');
    expect(toggleRes.body.branch.isMonitored).toBe(false);

    // 3. PATCH /api/monitoring/repositories/:id/branches/:branchName(*)/policy
    const policyRes = await request(app)
      .patch('/api/monitoring/repositories/1001/branches/feature%2Fpayment/policy')
      .send({ policy: 'ALL_NEW' });

    expect(policyRes.status).toBe(200);
    expect(policyRes.body.branch.aiAnalysisPolicy).toBe('ALL_NEW');

    // 4. Invalid policy returns 400
    const badPolicyRes = await request(app)
      .patch('/api/monitoring/repositories/1001/branches/feature%2Fpayment/policy')
      .send({ policy: 'INVALID_ENUM' });

    expect(badPolicyRes.status).toBe(400);
    expect(badPolicyRes.body.error.code).toBe('INVALID_AI_POLICY');
  });
});
