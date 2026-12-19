import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import { runMigrations } from '../migrations.js';
import {
  MonitoringRepository,
  generateBranchId,
  generateObservationId
} from './monitoring.repository.js';
import type { AiAnalysisPolicy } from '@deploypulse/shared';

describe('MonitoringRepository', () => {
  let db: Database.Database;
  let repo: MonitoringRepository;

  beforeEach(() => {
    db = new Database(':memory:');
    db.pragma('foreign_keys = ON');
    runMigrations(db);
    repo = new MonitoringRepository(() => db);
  });

  afterEach(() => {
    if (db.open) {
      db.close();
    }
  });

  it('upserts discovered repositories and retrieves them with default branch seeded', () => {
    const rawRepos = [
      {
        id: 101,
        owner: 'YashwanthNavari',
        name: 'SupportSphere-AI',
        fullName: 'YashwanthNavari/SupportSphere-AI',
        defaultBranch: 'main',
        visibility: 'public',
        htmlUrl: 'https://github.com/YashwanthNavari/SupportSphere-AI',
        private: false,
        archived: false,
        disabled: false
      },
      {
        id: 102,
        owner: 'YashwanthNavari',
        name: 'SKILLS',
        fullName: 'YashwanthNavari/SKILLS',
        defaultBranch: 'master',
        visibility: 'private',
        htmlUrl: 'https://github.com/YashwanthNavari/SKILLS',
        private: true,
        archived: false,
        disabled: false
      }
    ];

    const insertedCount = repo.upsertDiscoveredRepositories(rawRepos);
    expect(insertedCount).toBe(2);

    const all = repo.getAllRepositories();
    expect(all).toHaveLength(2);
    expect(all[0].full_name).toBe('YashwanthNavari/SKILLS');
    expect(all[1].full_name).toBe('YashwanthNavari/SupportSphere-AI');

    // Verify default branches were seeded into monitored_branches
    const branches101 = repo.getBranchesByRepoId(101);
    expect(branches101).toHaveLength(1);
    expect(branches101[0].branch_name).toBe('main');
    expect(branches101[0].is_default).toBe(1);
    expect(branches101[0].ai_analysis_policy).toBe('DEFAULT_BRANCH_ONLY');
    expect(branches101[0].id).toBe(generateBranchId(101, 'main'));

    const branches102 = repo.getBranchesByRepoId(102);
    expect(branches102).toHaveLength(1);
    expect(branches102[0].branch_name).toBe('master');
    expect(branches102[0].is_default).toBe(1);
    expect(branches102[0].ai_analysis_policy).toBe('DEFAULT_BRANCH_ONLY');
  });

  it('preserves user manual is_monitored toggle when updating discovered repository', () => {
    repo.upsertDiscoveredRepositories([
      {
        id: 101,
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

    // User disables monitoring manually
    const disabled = repo.toggleRepositoryMonitoring('101', false);
    expect(disabled?.is_monitored).toBe(0);

    // Another discovery cycle occurs
    repo.upsertDiscoveredRepositories([
      {
        id: 101,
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

    // Check that is_monitored remains 0 (disabled), not reverted to default 1
    const current = repo.findRepository(101);
    expect(current?.is_monitored).toBe(0);
  });

  it('manages repository checkpoints per branch', () => {
    expect(repo.getCheckpoint(101, 'main')).toBeNull();

    const chk1 = repo.setCheckpoint(101, 'main', 'sha_1111');
    expect(chk1.last_commit_sha).toBe('sha_1111');
    expect(chk1.branch).toBe('main');

    // Update checkpoint on new commit
    const chk2 = repo.setCheckpoint(101, 'main', 'sha_2222');
    expect(chk2.last_commit_sha).toBe('sha_2222');

    const retrieved = repo.getCheckpoint(101, 'main');
    expect(retrieved?.last_commit_sha).toBe('sha_2222');
  });

  it('prevents duplicate monitoring events for the same commit SHA', () => {
    // Seed repository first for foreign key integrity
    repo.upsertDiscoveredRepositories([
      {
        id: 101,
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

    const eventInput = {
      id: 'evt_1',
      repoId: 101,
      repoOwner: 'YashwanthNavari',
      repoName: 'SupportSphere-AI',
      eventType: 'COMMIT' as const,
      commitSha: 'sha_abc123',
      commitMessage: 'feat: add monitoring',
      authorName: 'Yashwanth',
      authorEmail: 'yash@example.com',
      commitTimestamp: '2026-10-31T00:00:00Z',
      parentSha: 'sha_000000',
      branch: 'main',
      changedFilesCount: 2,
      additions: 15,
      deletions: 3,
      files: [
        { filename: 'src/index.ts', status: 'modified', additions: 10, deletions: 2, changes: 12 },
        { filename: 'README.md', status: 'modified', additions: 5, deletions: 1, changes: 6 }
      ]
    };

    const first = repo.insertMonitoringEvent(eventInput);
    expect(first.inserted).toBe(true);
    expect(first.record?.commit_sha).toBe('sha_abc123');

    // Attempt inserting the exact same commit again
    const second = repo.insertMonitoringEvent({
      ...eventInput,
      id: 'evt_2_duplicate'
    });
    expect(second.inserted).toBe(false);
    expect(second.record?.commit_sha).toBe('sha_abc123');

    // Confirm table contains strictly 1 event
    const events = repo.listEvents({ repoId: 101 });
    expect(events.totalCount).toBe(1);
    expect(events.events).toHaveLength(1);
  });

  it('retrieves monitoring status metrics including branches', () => {
    repo.upsertDiscoveredRepositories([
      {
        id: 101,
        owner: 'YashwanthNavari',
        name: 'Repo1',
        fullName: 'YashwanthNavari/Repo1',
        defaultBranch: 'main',
        visibility: 'public',
        htmlUrl: 'https://github.com/YashwanthNavari/Repo1',
        private: false,
        archived: false,
        disabled: false
      },
      {
        id: 102,
        owner: 'YashwanthNavari',
        name: 'Repo2',
        fullName: 'YashwanthNavari/Repo2',
        defaultBranch: 'main',
        visibility: 'public',
        htmlUrl: 'https://github.com/YashwanthNavari/Repo2',
        private: false,
        archived: false,
        disabled: false
      }
    ]);

    repo.toggleRepositoryMonitoring('102', false);

    const metrics = repo.getStatusMetrics();
    expect(metrics.totalRepositories).toBe(2);
    expect(metrics.monitoredCount).toBe(1);
    expect(metrics.totalBranches).toBe(2);
    expect(metrics.monitoredBranches).toBe(2);
  });

  // ==============================================================================
  // Phase 13.1 Step 1 Checkpoint Tests
  // ==============================================================================

  it('enforces collision-safe branch identity and exact (repo_id, branch_name) uniqueness', () => {
    repo.upsertDiscoveredRepositories([
      {
        id: 200,
        owner: 'Acme',
        name: 'core',
        fullName: 'Acme/core',
        defaultBranch: 'main',
        visibility: 'public',
        htmlUrl: 'https://github.com/Acme/core',
        private: false,
        archived: false,
        disabled: false
      }
    ]);

    // Two branches with special characters and slashes
    const result = repo.upsertDiscoveredBranches(
      200,
      'Acme',
      'core',
      [
        { name: 'release/v1.0.0', commitSha: 'sha_r1', isProtected: true },
        { name: 'feature/login-oauth', commitSha: 'sha_f1', isProtected: false }
      ],
      'main'
    );

    expect(result.inserted).toBe(2);

    const branches = repo.getBranchesByRepoId(200);
    // main, release/v1.0.0, feature/login-oauth (main is first because is_default DESC)
    expect(branches).toHaveLength(3);
    expect(branches[0].branch_name).toBe('main');
    expect(branches[0].is_default).toBe(1);

    const relBranch = repo.getBranch(200, 'release/v1.0.0');
    expect(relBranch).not.toBeNull();
    expect(relBranch?.id).toBe(generateBranchId(200, 'release/v1.0.0'));
    expect(relBranch?.is_protected).toBe(1);
    expect(relBranch?.ai_analysis_policy).toBe('DEFAULT_BRANCH_ONLY');

    // Attempting direct raw insert of duplicate (repo_id, branch_name) fails UNIQUE constraint
    expect(() => {
      db.prepare(`
        INSERT INTO monitored_branches (
          id, repo_id, repo_owner, repo_name, branch_name, is_default, is_monitored, status, created_at, updated_at
        ) VALUES ('br_custom_duplicate', 200, 'Acme', 'core', 'release/v1.0.0', 0, 1, 'ACTIVE', 'now', 'now')
      `).run();
    }).toThrow(/UNIQUE constraint failed/i);
  });

  it('enforces cascading foreign key deletion from repository to branches and observations', () => {
    repo.upsertDiscoveredRepositories([
      {
        id: 300,
        owner: 'Acme',
        name: 'to-delete',
        fullName: 'Acme/to-delete',
        defaultBranch: 'main',
        visibility: 'public',
        htmlUrl: 'https://github.com/Acme/to-delete',
        private: false,
        archived: false,
        disabled: false
      }
    ]);

    repo.upsertDiscoveredBranches(
      300,
      'Acme',
      'to-delete',
      [{ name: 'develop', commitSha: 'sha_dev', isProtected: false }],
      'main'
    );

    const obsResult = repo.recordBranchObservation({
      repoId: 300,
      branchName: 'develop',
      commitSha: 'sha_dev',
      isHead: true
    });
    expect(obsResult.record.id).toBe(generateObservationId(300, 'sha_dev', 'develop'));

    expect(repo.getBranchesByRepoId(300).length).toBe(2); // main and develop
    expect(repo.getBranchObservations(300, 'sha_dev').length).toBe(1);

    // Delete parent repository
    db.prepare('DELETE FROM monitored_repositories WHERE repo_id = 300').run();

    // Cascading deletion check
    expect(repo.getBranchesByRepoId(300)).toHaveLength(0);
    expect(repo.getBranchObservations(300, 'sha_dev')).toHaveLength(0);
  });

  it('toggles branch monitoring and updates repository monitored_branches_count', () => {
    repo.upsertDiscoveredRepositories([
      {
        id: 400,
        owner: 'Acme',
        name: 'app',
        fullName: 'Acme/app',
        defaultBranch: 'main',
        visibility: 'public',
        htmlUrl: 'https://github.com/Acme/app',
        private: false,
        archived: false,
        disabled: false
      }
    ]);

    repo.upsertDiscoveredBranches(
      400,
      'Acme',
      'app',
      [
        { name: 'staging', commitSha: 'sha_stg', isProtected: false },
        { name: 'experimental', commitSha: 'sha_exp', isProtected: false }
      ],
      'main'
    );

    // Initial count: main, staging, experimental = 3 monitored
    let repoRow = repo.findRepository(400);
    expect(repoRow?.monitored_branches_count).toBe(3);

    // Disable monitoring on 'experimental'
    const updated = repo.toggleBranchMonitoring(400, 'experimental', false);
    expect(updated?.is_monitored).toBe(0);

    repoRow = repo.findRepository(400);
    expect(repoRow?.monitored_branches_count).toBe(2);

    // Toggle again (should flip back to 1)
    const toggled = repo.toggleBranchMonitoring(400, 'experimental');
    expect(toggled?.is_monitored).toBe(1);

    repoRow = repo.findRepository(400);
    expect(repoRow?.monitored_branches_count).toBe(3);
  });

  it('updates branch AI analysis policy with validation', () => {
    repo.upsertDiscoveredRepositories([
      {
        id: 500,
        owner: 'Acme',
        name: 'ai-repo',
        fullName: 'Acme/ai-repo',
        defaultBranch: 'main',
        visibility: 'public',
        htmlUrl: 'https://github.com/Acme/ai-repo',
        private: false,
        archived: false,
        disabled: false
      }
    ]);

    repo.upsertDiscoveredBranches(
      500,
      'Acme',
      'ai-repo',
      [{ name: 'feature/smart', commitSha: 'sha_sm', isProtected: false }],
      'main'
    );

    const initial = repo.getBranch(500, 'feature/smart');
    expect(initial?.ai_analysis_policy).toBe('DEFAULT_BRANCH_ONLY');

    // Update to ALL_NEW
    const updated = repo.setBranchAiPolicy(500, 'feature/smart', 'ALL_NEW');
    expect(updated?.ai_analysis_policy).toBe('ALL_NEW');

    // Update to MANUAL_ONLY
    const updated2 = repo.setBranchAiPolicy(500, 'feature/smart', 'MANUAL_ONLY');
    expect(updated2?.ai_analysis_policy).toBe('MANUAL_ONLY');

    // Reject invalid policy
    expect(() => {
      repo.setBranchAiPolicy(500, 'feature/smart', 'INVALID_POLICY' as unknown as AiAnalysisPolicy);
    }).toThrow(/Invalid AI analysis policy/i);
  });

  it('handles branch soft-deletion and subsequent recreation reactivation', () => {
    repo.upsertDiscoveredRepositories([
      {
        id: 600,
        owner: 'Acme',
        name: 'lifecycle-repo',
        fullName: 'Acme/lifecycle-repo',
        defaultBranch: 'main',
        visibility: 'public',
        htmlUrl: 'https://github.com/Acme/lifecycle-repo',
        private: false,
        archived: false,
        disabled: false
      }
    ]);

    repo.upsertDiscoveredBranches(
      600,
      'Acme',
      'lifecycle-repo',
      [
        { name: 'feat/temp-1', commitSha: 'sha_t1', isProtected: false },
        { name: 'feat/temp-2', commitSha: 'sha_t2', isProtected: false }
      ],
      'main'
    );

    expect(repo.getMonitoredBranchesByRepoId(600)).toHaveLength(3); // main + temp-1 + temp-2

    // Remote GitHub enumeration returns only main and feat/temp-2 (feat/temp-1 was deleted)
    const deletedCount = repo.markBranchesDeletedExcept(600, ['main', 'feat/temp-2']);
    expect(deletedCount).toBe(1);

    const branchTemp1 = repo.getBranch(600, 'feat/temp-1');
    expect(branchTemp1?.status).toBe('DELETED');

    const activeBranches = repo.getMonitoredBranchesByRepoId(600);
    expect(activeBranches).toHaveLength(2); // main and feat/temp-2

    // Now branch feat/temp-1 is recreated on remote GitHub!
    const recreateResult = repo.upsertDiscoveredBranches(
      600,
      'Acme',
      'lifecycle-repo',
      [{ name: 'feat/temp-1', commitSha: 'sha_new_recreated', isProtected: false }],
      'main'
    );

    expect(recreateResult.reactivated).toBe(1);

    const reactivatedBranch = repo.getBranch(600, 'feat/temp-1');
    expect(reactivatedBranch?.status).toBe('ACTIVE');
  });

  it('Case 1: Same-Commit Multi-Branch Observation records 1 commit entity and 2 branch observations', () => {
    repo.upsertDiscoveredRepositories([
      {
        id: 700,
        owner: 'Acme',
        name: 'multi-branch',
        fullName: 'Acme/multi-branch',
        defaultBranch: 'main',
        visibility: 'public',
        htmlUrl: 'https://github.com/Acme/multi-branch',
        private: false,
        archived: false,
        disabled: false
      }
    ]);

    repo.upsertDiscoveredBranches(
      700,
      'Acme',
      'multi-branch',
      [
        { name: 'main', commitSha: 'sha_shared_c1', isProtected: true },
        { name: 'feature/shared', commitSha: 'sha_shared_c1', isProtected: false }
      ],
      'main'
    );

    // 1. Commit C1 is observed on branch 'main'
    const event1 = repo.insertMonitoringEvent({
      id: 'evt_c1_main',
      repoId: 700,
      repoOwner: 'Acme',
      repoName: 'multi-branch',
      eventType: 'COMMIT',
      commitSha: 'sha_shared_c1',
      commitMessage: 'fix: shared fix',
      authorName: 'Developer',
      authorEmail: 'dev@example.com',
      commitTimestamp: '2026-11-01T00:00:00Z',
      parentSha: 'sha_parent',
      branch: 'main',
      changedFilesCount: 1,
      additions: 5,
      deletions: 1,
      files: [{ filename: 'src/lib.ts', status: 'modified', additions: 5, deletions: 1, changes: 6 }]
    });

    expect(event1.inserted).toBe(true);

    // 2. Exact same commit C1 is subsequently observed on branch 'feature/shared'
    const event2 = repo.insertMonitoringEvent({
      id: 'evt_c1_feature',
      repoId: 700,
      repoOwner: 'Acme',
      repoName: 'multi-branch',
      eventType: 'COMMIT',
      commitSha: 'sha_shared_c1',
      commitMessage: 'fix: shared fix',
      authorName: 'Developer',
      authorEmail: 'dev@example.com',
      commitTimestamp: '2026-11-01T00:00:00Z',
      parentSha: 'sha_parent',
      branch: 'feature/shared',
      changedFilesCount: 1,
      additions: 5,
      deletions: 1,
      files: [{ filename: 'src/lib.ts', status: 'modified', additions: 5, deletions: 1, changes: 6 }]
    });

    // Event is deduplicated as expected (single commit entity)
    expect(event2.inserted).toBe(false);

    // Verify commit entity in monitoring_events is exactly 1
    const eventList = repo.listEvents({ repoId: 700 });
    expect(eventList.totalCount).toBe(1);

    const domainEvent = repo.toDomainEvent(eventList.events[0]);
    expect(domainEvent.commitSha).toBe('sha_shared_c1');
    expect(domainEvent.initialBranch).toBe('main');
    // Both branches are recorded in allObservedBranches
    expect(domainEvent.allObservedBranches).toContain('main');
    expect(domainEvent.allObservedBranches).toContain('feature/shared');

    // Verify branch_observations table has strictly 2 distinct observations for C1
    const observations = repo.getBranchObservations(700, 'sha_shared_c1');
    expect(observations).toHaveLength(2);
    const branchNames = observations.map(o => o.branch_name);
    expect(branchNames).toContain('main');
    expect(branchNames).toContain('feature/shared');

    // Verify listEvents filtering by branch
    const mainOnly = repo.listEvents({ repoId: 700, branch: 'main' });
    expect(mainOnly.totalCount).toBe(1);

    const featureOnly = repo.listEvents({ repoId: 700, branch: 'feature/shared' });
    expect(featureOnly.totalCount).toBe(1);

    const otherBranch = repo.listEvents({ repoId: 700, branch: 'nonexistent' });
    expect(otherBranch.totalCount).toBe(0);
  });

  // ==============================================================================
  // Phase 13.1 Step 1 Audit & Hardening Regression Tests
  // ==============================================================================

  it('Audit 1: updating/re-recording an existing branch observation preserves original observed_at timestamp (immutability)', () => {
    repo.upsertDiscoveredRepositories([
      {
        id: 801,
        owner: 'Acme',
        name: 'immutable-test',
        fullName: 'Acme/immutable-test',
        defaultBranch: 'main',
        visibility: 'public',
        htmlUrl: 'https://github.com/Acme/immutable-test',
        private: false,
        archived: false,
        disabled: false
      }
    ]);

    const originalTimestamp = '2026-10-31T12:00:00.000Z';
    const laterTimestamp = '2026-10-31T15:30:00.000Z';

    // First observation recorded at 12:00
    const first = repo.recordBranchObservation({
      repoId: 801,
      branchName: 'main',
      commitSha: 'sha_imm_1',
      observedAt: originalTimestamp,
      isHead: true
    });
    expect(first.inserted).toBe(true);
    expect(first.record.observed_at).toBe(originalTimestamp);

    // Re-record identical observation at later time 15:30
    const second = repo.recordBranchObservation({
      repoId: 801,
      branchName: 'main',
      commitSha: 'sha_imm_1',
      observedAt: laterTimestamp,
      isHead: true
    });
    expect(second.inserted).toBe(false);

    // Timestamp must remain exactly the original timestamp
    const fetched = repo.getBranchObservations(801, 'sha_imm_1');
    expect(fetched).toHaveLength(1);
    expect(fetched[0].observed_at).toBe(originalTimestamp);
  });

  it('Audit 2: advancing a branch head sets previous head is_head = 0 and new head is_head = 1 (single active head)', () => {
    repo.upsertDiscoveredRepositories([
      {
        id: 802,
        owner: 'Acme',
        name: 'head-advance',
        fullName: 'Acme/head-advance',
        defaultBranch: 'main',
        visibility: 'public',
        htmlUrl: 'https://github.com/Acme/head-advance',
        private: false,
        archived: false,
        disabled: false
      }
    ]);

    // 1. First commit C1 is head
    const c1Obs = repo.advanceBranchHead(802, 'main', 'sha_c1', '2026-11-01T01:00:00Z');
    expect(c1Obs.commit_sha).toBe('sha_c1');
    expect(c1Obs.is_head).toBe(1);

    let head = repo.getBranchHeadObservation(802, 'main');
    expect(head?.commit_sha).toBe('sha_c1');

    // 2. Second commit C2 arrives and becomes new head
    const c2Obs = repo.advanceBranchHead(802, 'main', 'sha_c2', '2026-11-01T02:00:00Z');
    expect(c2Obs.commit_sha).toBe('sha_c2');
    expect(c2Obs.is_head).toBe(1);

    head = repo.getBranchHeadObservation(802, 'main');
    expect(head?.commit_sha).toBe('sha_c2');

    // Verify all observations on 'main'
    const allMain = db.prepare(
      'SELECT commit_sha, is_head FROM branch_observations WHERE repo_id = ? AND branch_name = ? ORDER BY observed_at ASC'
    ).all(802, 'main') as { commit_sha: string; is_head: number }[];

    expect(allMain).toHaveLength(2);
    expect(allMain[0]).toEqual({ commit_sha: 'sha_c1', is_head: 0 }); // Demoted
    expect(allMain[1]).toEqual({ commit_sha: 'sha_c2', is_head: 1 }); // Current head

    // Strictly 1 head
    const headCount = allMain.filter(o => o.is_head === 1).length;
    expect(headCount).toBe(1);
  });

  it('Audit 3: deleting a branch does NOT delete its historical branch observations', () => {
    repo.upsertDiscoveredRepositories([
      {
        id: 803,
        owner: 'Acme',
        name: 'branch-delete-test',
        fullName: 'Acme/branch-delete-test',
        defaultBranch: 'main',
        visibility: 'public',
        htmlUrl: 'https://github.com/Acme/branch-delete-test',
        private: false,
        archived: false,
        disabled: false
      }
    ]);

    repo.upsertDiscoveredBranches(
      803,
      'Acme',
      'branch-delete-test',
      [{ name: 'feat/to-be-deleted', commitSha: 'sha_del_1', isProtected: false }],
      'main'
    );

    repo.recordBranchObservation({
      repoId: 803,
      branchName: 'feat/to-be-deleted',
      commitSha: 'sha_del_1',
      isHead: true
    });

    expect(repo.getBranchObservations(803, 'sha_del_1')).toHaveLength(1);

    // 1. Soft-delete the branch
    repo.markBranchesDeletedExcept(803, ['main']);
    const softDelBranch = repo.getBranch(803, 'feat/to-be-deleted');
    expect(softDelBranch?.status).toBe('DELETED');

    // Observations remain completely intact
    let obs = repo.getBranchObservations(803, 'sha_del_1');
    expect(obs).toHaveLength(1);
    expect(obs[0].branch_name).toBe('feat/to-be-deleted');

    // 2. Even if row is hard-deleted from monitored_branches table
    db.prepare("DELETE FROM monitored_branches WHERE repo_id = 803 AND branch_name = 'feat/to-be-deleted'").run();
    expect(repo.getBranch(803, 'feat/to-be-deleted')).toBeNull();

    // Observations STILL remain completely intact (no ON DELETE CASCADE between branches and observations)
    obs = repo.getBranchObservations(803, 'sha_del_1');
    expect(obs).toHaveLength(1);
    expect(obs[0].branch_name).toBe('feat/to-be-deleted');
  });

  it('Audit 4: recreating a branch with a different head SHA preserves old observations and tracks new head', () => {
    repo.upsertDiscoveredRepositories([
      {
        id: 804,
        owner: 'Acme',
        name: 'recreation-test',
        fullName: 'Acme/recreation-test',
        defaultBranch: 'main',
        visibility: 'public',
        htmlUrl: 'https://github.com/Acme/recreation-test',
        private: false,
        archived: false,
        disabled: false
      }
    ]);

    // Initial branch lifecycle with commit C1
    repo.upsertDiscoveredBranches(
      804,
      'Acme',
      'recreation-test',
      [{ name: 'feature/ephemeral', commitSha: 'sha_c1_old', isProtected: false }],
      'main'
    );
    repo.advanceBranchHead(804, 'feature/ephemeral', 'sha_c1_old', '2026-11-01T01:00:00Z');

    // Branch is deleted
    repo.markBranchesDeletedExcept(804, ['main']);
    expect(repo.getBranch(804, 'feature/ephemeral')?.status).toBe('DELETED');

    // Branch is recreated days later with new commit C2
    repo.upsertDiscoveredBranches(
      804,
      'Acme',
      'recreation-test',
      [{ name: 'feature/ephemeral', commitSha: 'sha_c2_new', isProtected: false }],
      'main'
    );
    repo.advanceBranchHead(804, 'feature/ephemeral', 'sha_c2_new', '2026-11-01T05:00:00Z');

    // Branch is ACTIVE again
    const branch = repo.getBranch(804, 'feature/ephemeral');
    expect(branch?.status).toBe('ACTIVE');
    expect(branch?.last_commit_sha).toBe('sha_c2_new');

    // Observations on feature/ephemeral: both C1 (historical, is_head=0) and C2 (current, is_head=1)
    const allObs = db.prepare(
      'SELECT commit_sha, is_head FROM branch_observations WHERE repo_id = ? AND branch_name = ? ORDER BY observed_at ASC'
    ).all(804, 'feature/ephemeral') as { commit_sha: string; is_head: number }[];

    expect(allObs).toHaveLength(2);
    expect(allObs[0]).toEqual({ commit_sha: 'sha_c1_old', is_head: 0 });
    expect(allObs[1]).toEqual({ commit_sha: 'sha_c2_new', is_head: 1 });
  });

  it('Audit 5: multiple branch observations accumulate monotonically in all_observed_branches_json without data loss', () => {
    repo.upsertDiscoveredRepositories([
      {
        id: 805,
        owner: 'Acme',
        name: 'accumulation-test',
        fullName: 'Acme/accumulation-test',
        defaultBranch: 'main',
        visibility: 'public',
        htmlUrl: 'https://github.com/Acme/accumulation-test',
        private: false,
        archived: false,
        disabled: false
      }
    ]);

    // Insert commit C_multi initially observed on 'feature/auth'
    repo.insertMonitoringEvent({
      id: 'evt_multi_1',
      repoId: 805,
      repoOwner: 'Acme',
      repoName: 'accumulation-test',
      eventType: 'COMMIT',
      commitSha: 'sha_multi',
      commitMessage: 'feat: auth logic',
      authorName: 'Yash',
      authorEmail: 'yash@example.com',
      commitTimestamp: '2026-11-01T00:00:00Z',
      parentSha: null,
      branch: 'feature/auth',
      changedFilesCount: 1,
      additions: 10,
      deletions: 0,
      files: []
    });

    let event = repo.listEvents({ repoId: 805 }).events[0];
    let domainEvent = repo.toDomainEvent(event);
    expect(domainEvent.initialBranch).toBe('feature/auth');
    expect(domainEvent.allObservedBranches).toEqual(['feature/auth']);

    // Observe same commit on 'main'
    repo.recordBranchObservation({
      repoId: 805,
      branchName: 'main',
      commitSha: 'sha_multi'
    });

    event = repo.listEvents({ repoId: 805 }).events[0];
    domainEvent = repo.toDomainEvent(event);
    expect(domainEvent.allObservedBranches).toEqual(['feature/auth', 'main']);

    // Observe same commit on 'release/v1'
    repo.recordBranchObservation({
      repoId: 805,
      branchName: 'release/v1',
      commitSha: 'sha_multi'
    });

    event = repo.listEvents({ repoId: 805 }).events[0];
    domainEvent = repo.toDomainEvent(event);
    expect(domainEvent.allObservedBranches).toEqual(['feature/auth', 'main', 'release/v1']);

    // Re-observe on 'main' again (should not duplicate 'main')
    repo.recordBranchObservation({
      repoId: 805,
      branchName: 'main',
      commitSha: 'sha_multi'
    });

    event = repo.listEvents({ repoId: 805 }).events[0];
    domainEvent = repo.toDomainEvent(event);
    expect(domainEvent.allObservedBranches).toEqual(['feature/auth', 'main', 'release/v1']);
  });

  it('Audit 5: exact JSON membership in listEvents prevents substring collision and handles %, _, quotes, and slashes', () => {
    repo.upsertDiscoveredRepositories([
      {
        id: 806,
        owner: 'Acme',
        name: 'json-membership-test',
        fullName: 'Acme/json-membership-test',
        defaultBranch: 'main',
        visibility: 'public',
        htmlUrl: 'https://github.com/Acme/json-membership-test',
        private: false,
        archived: false,
        disabled: false
      }
    ]);

    repo.upsertDiscoveredBranches(
      806,
      'Acme',
      'json-membership-test',
      [
        { name: 'main', commitSha: 'sha_base', isProtected: true },
        { name: 'feature/authentication', commitSha: 'sha_base', isProtected: false },
        { name: 'feature/auth', commitSha: 'sha_base', isProtected: false },
        { name: 'feature%special', commitSha: 'sha_base', isProtected: false },
        { name: 'feature_underscore', commitSha: 'sha_base', isProtected: false },
        { name: 'branch"with"quotes', commitSha: 'sha_base', isProtected: false }
      ],
      'main'
    );

    // Enable monitoring for test branches
    repo.toggleBranchMonitoring(806, 'feature/authentication', true);
    repo.toggleBranchMonitoring(806, 'feature/auth', true);
    repo.toggleBranchMonitoring(806, 'feature%special', true);
    repo.toggleBranchMonitoring(806, 'feature_underscore', true);
    repo.toggleBranchMonitoring(806, 'branch"with"quotes', true);

    // 1. Commit with branch 'feature/authentication' (superstring)
    repo.atomicCommitObservationTransaction({
      repoId: 806,
      repoOwner: 'Acme',
      repoName: 'json-membership-test',
      branchName: 'feature/authentication',
      commitSha: 'sha_auth_long',
      commitMessage: 'feat: full authentication system',
      authorName: 'Yash',
      authorEmail: 'yash@test.com',
      commitDate: '2026-10-31T10:00:00Z',
      parentSha: null,
      files: [],
      additions: 10,
      deletions: 0,
      now: '2026-10-31T10:00:00Z'
    });

    // 2. Commit with branch 'feature/auth' (substring)
    repo.atomicCommitObservationTransaction({
      repoId: 806,
      repoOwner: 'Acme',
      repoName: 'json-membership-test',
      branchName: 'feature/auth',
      commitSha: 'sha_auth_short',
      commitMessage: 'feat: basic auth',
      authorName: 'Yash',
      authorEmail: 'yash@test.com',
      commitDate: '2026-10-31T11:00:00Z',
      parentSha: null,
      files: [],
      additions: 5,
      deletions: 0,
      now: '2026-10-31T11:00:00Z'
    });

    // 3. Commit observed on branch with '%' in name: 'feature%special'
    repo.atomicCommitObservationTransaction({
      repoId: 806,
      repoOwner: 'Acme',
      repoName: 'json-membership-test',
      branchName: 'feature%special',
      commitSha: 'sha_percent',
      commitMessage: 'feat: percent branch',
      authorName: 'Yash',
      authorEmail: 'yash@test.com',
      commitDate: '2026-10-31T12:00:00Z',
      parentSha: null,
      files: [],
      additions: 1,
      deletions: 0,
      now: '2026-10-31T12:00:00Z'
    });

    // 4. Commit observed on branch with '_' in name: 'feature_underscore'
    repo.atomicCommitObservationTransaction({
      repoId: 806,
      repoOwner: 'Acme',
      repoName: 'json-membership-test',
      branchName: 'feature_underscore',
      commitSha: 'sha_underscore',
      commitMessage: 'feat: underscore branch',
      authorName: 'Yash',
      authorEmail: 'yash@test.com',
      commitDate: '2026-10-31T13:00:00Z',
      parentSha: null,
      files: [],
      additions: 1,
      deletions: 0,
      now: '2026-10-31T13:00:00Z'
    });

    // 5. Commit observed on branch with quotes: 'branch"with"quotes' and 'branch\'with\'single'
    repo.atomicCommitObservationTransaction({
      repoId: 806,
      repoOwner: 'Acme',
      repoName: 'json-membership-test',
      branchName: 'branch"with"quotes',
      commitSha: 'sha_quotes',
      commitMessage: 'feat: quoted branch',
      authorName: 'Yash',
      authorEmail: 'yash@test.com',
      commitDate: '2026-10-31T14:00:00Z',
      parentSha: null,
      files: [],
      additions: 1,
      deletions: 0,
      now: '2026-10-31T14:00:00Z'
    });

    // 6. Multi-branch observation: commit sha_multi observed initially on 'main', then subsequently on 'feature/auth'
    repo.atomicCommitObservationTransaction({
      repoId: 806,
      repoOwner: 'Acme',
      repoName: 'json-membership-test',
      branchName: 'main',
      commitSha: 'sha_subsequent',
      commitMessage: 'feat: shared commit',
      authorName: 'Yash',
      authorEmail: 'yash@test.com',
      commitDate: '2026-10-31T15:00:00Z',
      parentSha: null,
      files: [],
      additions: 2,
      deletions: 0,
      now: '2026-10-31T15:00:00Z'
    });
    repo.recordBranchObservation({
      repoId: 806,
      branchName: 'feature/auth',
      commitSha: 'sha_subsequent'
    });

    // TEST A: Exact membership: 'feature/auth' MUST NOT match 'feature/authentication'
    const authResults = repo.listEvents({ repoId: 806, branch: 'feature/auth' });
    // Should match sha_auth_short (initial) and sha_subsequent (subsequent observation)
    expect(authResults.totalCount).toBe(2);
    const authShas = authResults.events.map(e => e.commit_sha);
    expect(authShas).toContain('sha_auth_short');
    expect(authShas).toContain('sha_subsequent');
    expect(authShas).not.toContain('sha_auth_long'); // ZERO substring leakage!

    // TEST B: Exact membership: 'feature/authentication' MUST NOT match 'feature/auth'
    const authenticationResults = repo.listEvents({ repoId: 806, branch: 'feature/authentication' });
    expect(authenticationResults.totalCount).toBe(1);
    expect(authenticationResults.events[0].commit_sha).toBe('sha_auth_long');

    // TEST C: Exact matching with '%' character (no LIKE wildcard behaviour)
    const percentResults = repo.listEvents({ repoId: 806, branch: 'feature%special' });
    expect(percentResults.totalCount).toBe(1);
    expect(percentResults.events[0].commit_sha).toBe('sha_percent');

    // Searching for prefix 'feature%' should NOT match 'feature%special' unless exact
    const prefixResults = repo.listEvents({ repoId: 806, branch: 'feature%' });
    expect(prefixResults.totalCount).toBe(0);

    // TEST D: Exact matching with '_' character (no single-char LIKE wildcard behaviour)
    const underscoreResults = repo.listEvents({ repoId: 806, branch: 'feature_underscore' });
    expect(underscoreResults.totalCount).toBe(1);
    expect(underscoreResults.events[0].commit_sha).toBe('sha_underscore');

    const wildcardPattern = repo.listEvents({ repoId: 806, branch: 'feature_underscor%' });
    expect(wildcardPattern.totalCount).toBe(0);

    // TEST E: Exact matching with double quotes
    const quoteResults = repo.listEvents({ repoId: 806, branch: 'branch"with"quotes' });
    expect(quoteResults.totalCount).toBe(1);
    expect(quoteResults.events[0].commit_sha).toBe('sha_quotes');

    // TEST F: Pagination and sorting compatibility
    const page1 = repo.listEvents({ repoId: 806, page: 1, perPage: 2 });
    expect(page1.events).toHaveLength(2);
    expect(page1.totalCount).toBe(6); // 6 distinct commits in repo 806
    // Events are ordered by commit_timestamp DESC: 15:00, 14:00
    expect(page1.events[0].commit_sha).toBe('sha_subsequent');
    expect(page1.events[1].commit_sha).toBe('sha_quotes');

    const page2 = repo.listEvents({ repoId: 806, page: 2, perPage: 2 });
    expect(page2.events).toHaveLength(2);
    expect(page2.events[0].commit_sha).toBe('sha_underscore');
    expect(page2.events[1].commit_sha).toBe('sha_percent');
  });
});
