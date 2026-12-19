import type Database from 'better-sqlite3';
import { createHash } from 'node:crypto';
import { getDatabase } from '../database.js';
import type {
  MonitoredRepository,
  MonitoringEventItem,
  ChangedFileDetail,
  MonitoredBranch,
  BranchObservation,
  AiAnalysisPolicy,
  BranchLifecycleStatus
} from '@deploypulse/shared';

export interface StoredMonitoredRepo {
  id: string;
  repo_id: number;
  repo_owner: string;
  repo_name: string;
  full_name: string;
  is_monitored: number;
  default_branch: string;
  visibility: string;
  html_url: string;
  is_private: number;
  is_archived: number;
  is_disabled: number;
  last_polled_at: string | null;
  last_commit_sha: string | null;
  last_error: string | null;
  monitored_branches_count?: number;
  total_branches_count?: number;
  is_branch_discovery_truncated?: number;
  last_branch_discovery_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface StoredCheckpoint {
  id: string;
  repo_id: number;
  branch: string;
  last_commit_sha: string;
  last_polled_at: string;
  created_at: string;
  updated_at: string;
}

export interface StoredMonitoringEvent {
  id: string;
  repo_id: number;
  repo_owner: string;
  repo_name: string;
  event_type: string;
  commit_sha: string;
  commit_message: string;
  author_name: string;
  author_email: string;
  commit_timestamp: string;
  parent_sha: string | null;
  branch: string;
  initial_branch?: string | null;
  all_observed_branches_json?: string | null;
  ai_status?: string | null;
  changed_files_count: number;
  additions: number;
  deletions: number;
  files_json: string;
  created_at: string;
}

export interface StoredMonitoredBranch {
  id: string;
  repo_id: number;
  repo_owner: string;
  repo_name: string;
  branch_name: string;
  is_default: number;
  is_monitored: number;
  is_protected: number;
  status: string; // 'ACTIVE' | 'DELETED' | 'INACTIVE'
  last_commit_sha: string | null;
  last_polled_at: string | null;
  last_error: string | null;
  ai_analysis_policy: string; // 'DEFAULT_BRANCH_ONLY' | 'ALL_NEW' | 'MANUAL_ONLY'
  created_at: string;
  updated_at: string;
}

export interface StoredBranchObservation {
  id: string;
  repo_id: number;
  branch_name: string;
  commit_sha: string;
  observed_at: string;
  is_head: number;
}

export interface DiscoveredBranchInput {
  name: string;
  commitSha: string;
  isProtected?: boolean;
}

export interface CreateBranchObservationInput {
  repoId: number;
  branchName: string;
  commitSha: string;
  observedAt?: string;
  isHead?: boolean;
}

export interface CreateEventInput {
  id: string;
  repoId: number;
  repoOwner: string;
  repoName: string;
  eventType: 'COMMIT' | 'WORKFLOW_TRIGGER' | 'DEPLOYMENT' | 'BRANCH_RECREATED';
  commitSha: string;
  commitMessage: string;
  authorName: string;
  authorEmail: string;
  commitTimestamp: string;
  parentSha: string | null;
  branch: string;
  initialBranch?: string;
  allObservedBranches?: string[];
  aiStatus?: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'SKIPPED_QUEUE_FULL' | null;
  changedFilesCount: number;
  additions: number;
  deletions: number;
  files: ChangedFileDetail[];
}

export function generateBranchId(repoId: number, branchName: string): string {
  const hash = createHash('sha256').update(branchName).digest('hex').substring(0, 16);
  return `br_${repoId}_${hash}`;
}

export function generateObservationId(repoId: number, commitSha: string, branchName: string): string {
  const branchHash = createHash('sha256').update(branchName).digest('hex').substring(0, 8);
  const shaShort = commitSha.substring(0, 12);
  return `obs_${repoId}_${shaShort}_${branchHash}`;
}

export class MonitoringRepository {
  constructor(private readonly getDb: () => Database.Database = () => getDatabase()) {}

  /**
   * Map database row to domain MonitoredRepository
   */
  public toDomainRepo(row: StoredMonitoredRepo): MonitoredRepository {
    return {
      id: row.id,
      repoId: row.repo_id,
      repoOwner: row.repo_owner,
      repoName: row.repo_name,
      fullName: row.full_name,
      isMonitored: Boolean(row.is_monitored),
      defaultBranch: row.default_branch,
      visibility: row.visibility,
      htmlUrl: row.html_url,
      isPrivate: Boolean(row.is_private),
      isArchived: Boolean(row.is_archived),
      isDisabled: Boolean(row.is_disabled),
      lastPolledAt: row.last_polled_at,
      lastCommitSha: row.last_commit_sha,
      lastError: row.last_error,
      monitoredBranchesCount: row.monitored_branches_count ?? 1,
      totalBranchesCount: row.total_branches_count ?? 1,
      isBranchDiscoveryTruncated: Boolean(row.is_branch_discovery_truncated ?? 0),
      lastBranchDiscoveryAt: row.last_branch_discovery_at ?? null,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }

  /**
   * Map database row to domain MonitoredBranch
   */
  public toDomainBranch(row: StoredMonitoredBranch): MonitoredBranch {
    return {
      id: row.id,
      repoId: row.repo_id,
      repoOwner: row.repo_owner,
      repoName: row.repo_name,
      branchName: row.branch_name,
      isDefault: Boolean(row.is_default),
      isMonitored: Boolean(row.is_monitored),
      isProtected: Boolean(row.is_protected),
      status: row.status as BranchLifecycleStatus,
      lastCommitSha: row.last_commit_sha,
      lastPolledAt: row.last_polled_at,
      lastError: row.last_error,
      aiAnalysisPolicy: row.ai_analysis_policy as AiAnalysisPolicy,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }

  /**
   * Map database row to domain BranchObservation
   */
  public toDomainObservation(row: StoredBranchObservation): BranchObservation {
    return {
      id: row.id,
      repoId: row.repo_id,
      branchName: row.branch_name,
      commitSha: row.commit_sha,
      observedAt: row.observed_at,
      isHead: Boolean(row.is_head)
    };
  }

  /**
   * Map database row to domain MonitoringEventItem
   */
  public toDomainEvent(row: StoredMonitoringEvent): MonitoringEventItem {
    let files: ChangedFileDetail[] = [];
    try {
      files = JSON.parse(row.files_json);
    } catch {
      files = [];
    }

    let allObservedBranches: string[] = [];
    try {
      allObservedBranches = row.all_observed_branches_json ? JSON.parse(row.all_observed_branches_json) : [row.branch];
    } catch {
      allObservedBranches = [row.branch];
    }

    return {
      id: row.id,
      repoId: row.repo_id,
      repoOwner: row.repo_owner,
      repoName: row.repo_name,
      eventType: row.event_type as MonitoringEventItem['eventType'],
      commitSha: row.commit_sha,
      commitMessage: row.commit_message,
      authorName: row.author_name,
      authorEmail: row.author_email,
      commitTimestamp: row.commit_timestamp,
      parentSha: row.parent_sha,
      branch: row.branch,
      initialBranch: row.initial_branch || row.branch,
      allObservedBranches,
      aiStatus: (row.ai_status as MonitoringEventItem['aiStatus']) || null,
      changedFilesCount: row.changed_files_count,
      additions: row.additions,
      deletions: row.deletions,
      files,
      createdAt: row.created_at
    };
  }

  /**
   * Batch upsert repositories discovered from GitHub Account.
   * If the repository already exists, update metadata but PRESERVE user's is_monitored setting!
   * Automatically seeds default branch in monitored_branches table.
   */
  public upsertDiscoveredRepositories(repos: Array<{
    id: number;
    owner: string;
    name: string;
    fullName: string;
    defaultBranch: string;
    visibility: string;
    htmlUrl: string;
    private: boolean;
    archived: boolean;
    disabled: boolean;
  }>): number {
    const db = this.getDb();
    const now = new Date().toISOString();

    const sqlRepo = `
      INSERT INTO monitored_repositories (
        id, repo_id, repo_owner, repo_name, full_name, is_monitored,
        default_branch, visibility, html_url, is_private, is_archived,
        is_disabled, created_at, updated_at
      ) VALUES (
        ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?
      )
      ON CONFLICT(repo_id) DO UPDATE SET
        repo_owner = excluded.repo_owner,
        repo_name = excluded.repo_name,
        full_name = excluded.full_name,
        default_branch = excluded.default_branch,
        visibility = excluded.visibility,
        html_url = excluded.html_url,
        is_private = excluded.is_private,
        is_archived = excluded.is_archived,
        is_disabled = excluded.is_disabled,
        updated_at = excluded.updated_at;
    `;

    const sqlBranch = `
      INSERT OR IGNORE INTO monitored_branches (
        id, repo_id, repo_owner, repo_name, branch_name, is_default,
        is_monitored, is_protected, status, ai_analysis_policy, created_at, updated_at
      ) VALUES (
        ?, ?, ?, ?, ?, 1, 1, 0, 'ACTIVE', 'DEFAULT_BRANCH_ONLY', ?, ?
      );
    `;

    const stmtRepo = db.prepare(sqlRepo);
    const stmtBranch = db.prepare(sqlBranch);
    let count = 0;

    const runBatch = db.transaction(() => {
      for (const r of repos) {
        stmtRepo.run(
          String(r.id),
          r.id,
          r.owner,
          r.name,
          r.fullName,
          r.defaultBranch || 'main',
          r.visibility || 'public',
          r.htmlUrl,
          r.private ? 1 : 0,
          r.archived ? 1 : 0,
          r.disabled ? 1 : 0,
          now,
          now
        );

        const defaultBranchName = r.defaultBranch || 'main';
        const branchId = generateBranchId(r.id, defaultBranchName);
        stmtBranch.run(
          branchId,
          r.id,
          r.owner,
          r.name,
          defaultBranchName,
          now,
          now
        );

        count++;
      }
    });

    runBatch();
    return count;
  }

  /**
   * Retrieve all monitored repositories ordered by owner/name
   */
  public getAllRepositories(): StoredMonitoredRepo[] {
    const db = this.getDb();
    const stmt = db.prepare(`
      SELECT * FROM monitored_repositories
      ORDER BY is_monitored DESC, full_name ASC
    `);
    return stmt.all() as StoredMonitoredRepo[];
  }

  /**
   * Retrieve only active monitored repositories
   */
  public getActiveRepositories(): StoredMonitoredRepo[] {
    const db = this.getDb();
    const stmt = db.prepare(`
      SELECT * FROM monitored_repositories
      WHERE is_monitored = 1
      ORDER BY full_name ASC
    `);
    return stmt.all() as StoredMonitoredRepo[];
  }

  /**
   * Find a repository by ID (numeric or string) or by full_name
   */
  public findRepository(identifier: string | number): StoredMonitoredRepo | null {
    const db = this.getDb();
    if (typeof identifier === 'number' || /^\d+$/.test(String(identifier))) {
      const stmt = db.prepare('SELECT * FROM monitored_repositories WHERE repo_id = ? OR id = ?');
      const row = stmt.get(Number(identifier), String(identifier)) as StoredMonitoredRepo | undefined;
      return row || null;
    }

    const stmt = db.prepare('SELECT * FROM monitored_repositories WHERE full_name = ? OR id = ?');
    const row = stmt.get(String(identifier), String(identifier)) as StoredMonitoredRepo | undefined;
    return row || null;
  }

  /**
   * Toggle or set is_monitored flag for a repository
   */
  public toggleRepositoryMonitoring(idOrFullName: string, isMonitored?: boolean): StoredMonitoredRepo | null {
    const db = this.getDb();
    const existing = this.findRepository(idOrFullName);
    if (!existing) return null;

    const nextState = isMonitored !== undefined ? (isMonitored ? 1 : 0) : (existing.is_monitored === 1 ? 0 : 1);
    const now = new Date().toISOString();

    const stmt = db.prepare(`
      UPDATE monitored_repositories
      SET is_monitored = ?, updated_at = ?
      WHERE id = ?
      RETURNING *;
    `);

    const updated = stmt.get(nextState, now, existing.id) as StoredMonitoredRepo;
    return updated;
  }

  /**
   * Update poll status for a monitored repository
   */
  public updateRepositoryPollStatus(
    repoId: number,
    lastPolledAt: string,
    lastCommitSha?: string,
    error?: string | null
  ): void {
    const db = this.getDb();
    const now = new Date().toISOString();

    if (lastCommitSha) {
      db.prepare(`
        UPDATE monitored_repositories
        SET last_polled_at = ?, last_commit_sha = ?, last_error = ?, updated_at = ?
        WHERE repo_id = ?
      `).run(lastPolledAt, lastCommitSha, error ?? null, now, repoId);
    } else {
      db.prepare(`
        UPDATE monitored_repositories
        SET last_polled_at = ?, last_error = ?, updated_at = ?
        WHERE repo_id = ?
      `).run(lastPolledAt, error ?? null, now, repoId);
    }
  }

  /**
   * Retrieve checkpoint for a specific repository and branch
   */
  public getCheckpoint(repoId: number, branch: string): StoredCheckpoint | null {
    const db = this.getDb();
    const stmt = db.prepare(`
      SELECT * FROM monitoring_checkpoints
      WHERE repo_id = ? AND branch = ?
    `);
    const row = stmt.get(repoId, branch) as StoredCheckpoint | undefined;
    return row || null;
  }

  /**
   * Upsert monitoring checkpoint
   */
  public setCheckpoint(repoId: number, branch: string, lastCommitSha: string): StoredCheckpoint {
    const db = this.getDb();
    const now = new Date().toISOString();
    const id = `chk_${repoId}_${branch}`;

    const sql = `
      INSERT INTO monitoring_checkpoints (
        id, repo_id, branch, last_commit_sha, last_polled_at, created_at, updated_at
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?
      )
      ON CONFLICT(repo_id, branch) DO UPDATE SET
        last_commit_sha = excluded.last_commit_sha,
        last_polled_at = excluded.last_polled_at,
        updated_at = excluded.updated_at
      RETURNING *;
    `;

    const row = db.prepare(sql).get(
      id,
      repoId,
      branch,
      lastCommitSha,
      now,
      now,
      now
    ) as StoredCheckpoint;

    return row;
  }

  /**
   * Retrieve persistent rate limit paused until timestamp (epoch ms) across restarts.
   */
  public getRateLimitPausedUntil(): number {
    const chk = this.getCheckpoint(0, '__SYSTEM_RATE_LIMIT_PAUSE__');
    if (!chk || !chk.last_commit_sha) return 0;
    const epochMs = parseInt(chk.last_commit_sha, 10);
    return isNaN(epochMs) ? 0 : epochMs;
  }

  /**
   * Persist rate limit paused until timestamp across process restarts.
   */
  public setRateLimitPausedUntil(pausedUntilMs: number): void {
    this.setCheckpoint(0, '__SYSTEM_RATE_LIMIT_PAUSE__', String(pausedUntilMs));
  }

  // ==============================================================================
  // Multi-Branch Monitoring Data Access Methods (Phase 13.1)
  // ==============================================================================

  /**
   * Retrieve all branches for a repository, ordered with default branch first.
   */
  public getBranchesByRepoId(repoId: number): StoredMonitoredBranch[] {
    const db = this.getDb();
    return db.prepare(`
      SELECT * FROM monitored_branches
      WHERE repo_id = ?
      ORDER BY is_default DESC, branch_name ASC
    `).all(repoId) as StoredMonitoredBranch[];
  }

  /**
   * Retrieve actively monitored branches for a repository.
   */
  public getMonitoredBranchesByRepoId(repoId: number): StoredMonitoredBranch[] {
    const db = this.getDb();
    return db.prepare(`
      SELECT * FROM monitored_branches
      WHERE repo_id = ? AND is_monitored = 1 AND status = 'ACTIVE'
      ORDER BY is_default DESC, branch_name ASC
    `).all(repoId) as StoredMonitoredBranch[];
  }

  /**
   * Find a specific branch by repository ID and branch name.
   */
  public getBranch(repoId: number, branchName: string): StoredMonitoredBranch | null {
    const db = this.getDb();
    const row = db.prepare(`
      SELECT * FROM monitored_branches
      WHERE repo_id = ? AND branch_name = ?
    `).get(repoId, branchName) as StoredMonitoredBranch | undefined;
    return row || null;
  }

  /**
   * Upsert branches discovered during branch enumeration.
   * Handles new branches, updates existing branches without resetting user toggle,
   * and handles branch recreation if previously DELETED/INACTIVE.
   */
  public upsertDiscoveredBranches(
    repoId: number,
    repoOwner: string,
    repoName: string,
    branches: DiscoveredBranchInput[],
    defaultBranchName: string
  ): { inserted: number; updated: number; reactivated: number } {
    const db = this.getDb();
    const now = new Date().toISOString();
    let inserted = 0;
    let updated = 0;
    let reactivated = 0;

    const runBatch = db.transaction(() => {
      const selectStmt = db.prepare(
        'SELECT * FROM monitored_branches WHERE repo_id = ? AND branch_name = ?'
      );
      const insertStmt = db.prepare(`
        INSERT INTO monitored_branches (
          id, repo_id, repo_owner, repo_name, branch_name, is_default,
          is_monitored, is_protected, status, last_commit_sha,
          ai_analysis_policy, created_at, updated_at
        ) VALUES (
          ?, ?, ?, ?, ?, ?,
          ?, ?, 'ACTIVE', ?,
          'DEFAULT_BRANCH_ONLY', ?, ?
        )
      `);
      const updateStmt = db.prepare(`
        UPDATE monitored_branches
        SET is_default = ?, is_protected = ?, status = 'ACTIVE', updated_at = ?
        WHERE repo_id = ? AND branch_name = ?
      `);

      for (const branch of branches) {
        const isDefault = branch.name === defaultBranchName ? 1 : 0;
        const isProtected = branch.isProtected ? 1 : 0;
        const existing = selectStmt.get(repoId, branch.name) as StoredMonitoredBranch | undefined;

        if (existing) {
          if (existing.status === 'DELETED' || existing.status === 'INACTIVE') {
            reactivated++;
          }
          updateStmt.run(isDefault, isProtected, now, repoId, branch.name);
          updated++;
        } else {
          const branchId = generateBranchId(repoId, branch.name);
          insertStmt.run(
            branchId,
            repoId,
            repoOwner,
            repoName,
            branch.name,
            isDefault,
            1, // newly discovered branches monitored by default
            isProtected,
            branch.commitSha || null,
            now,
            now
          );
          inserted++;
        }
      }

      // Refresh repository branch summary counts
      const counts = db.prepare(`
        SELECT 
          COUNT(*) as total,
          SUM(CASE WHEN is_monitored = 1 AND status = 'ACTIVE' THEN 1 ELSE 0 END) as monitored
        FROM monitored_branches WHERE repo_id = ?
      `).get(repoId) as { total: number; monitored: number };

      db.prepare(`
        UPDATE monitored_repositories
        SET total_branches_count = ?, monitored_branches_count = ?, updated_at = ?
        WHERE repo_id = ?
      `).run(counts.total || 0, counts.monitored || 0, now, repoId);
    });

    runBatch();
    return { inserted, updated, reactivated };
  }

  /**
   * Mark branches not present in the active list as DELETED.
   * Safety guard: if activeBranchNames is empty, does nothing to avoid accidental wipe.
   */
  public markBranchesDeletedExcept(repoId: number, activeBranchNames: string[]): number {
    if (activeBranchNames.length === 0) {
      return 0;
    }

    const db = this.getDb();
    const now = new Date().toISOString();
    const placeholders = activeBranchNames.map(() => '?').join(',');

    const stmt = db.prepare(`
      UPDATE monitored_branches
      SET status = 'DELETED', updated_at = ?
      WHERE repo_id = ? AND status != 'DELETED' AND branch_name NOT IN (${placeholders})
    `);

    const result = stmt.run(now, repoId, ...activeBranchNames);

    // Refresh repository branch summary counts
    const counts = db.prepare(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN is_monitored = 1 AND status = 'ACTIVE' THEN 1 ELSE 0 END) as monitored
      FROM monitored_branches WHERE repo_id = ?
    `).get(repoId) as { total: number; monitored: number };

    db.prepare(`
      UPDATE monitored_repositories
      SET total_branches_count = ?, monitored_branches_count = ?, updated_at = ?
      WHERE repo_id = ?
    `).run(counts.total || 0, counts.monitored || 0, now, repoId);

    return result.changes;
  }

  /**
   * Toggle or set is_monitored flag for a branch.
   */
  public toggleBranchMonitoring(repoId: number, branchName: string, isMonitored?: boolean): StoredMonitoredBranch | null {
    const db = this.getDb();
    const existing = this.getBranch(repoId, branchName);
    if (!existing) return null;

    const nextState = isMonitored !== undefined ? (isMonitored ? 1 : 0) : (existing.is_monitored === 1 ? 0 : 1);
    const now = new Date().toISOString();

    const stmt = db.prepare(`
      UPDATE monitored_branches
      SET is_monitored = ?, updated_at = ?
      WHERE repo_id = ? AND branch_name = ?
      RETURNING *;
    `);

    const updated = stmt.get(nextState, now, repoId, branchName) as StoredMonitoredBranch;

    // Refresh repository monitored_branches_count
    const counts = db.prepare(`
      SELECT 
        SUM(CASE WHEN is_monitored = 1 AND status = 'ACTIVE' THEN 1 ELSE 0 END) as monitored
      FROM monitored_branches WHERE repo_id = ?
    `).get(repoId) as { monitored: number };

    db.prepare(`
      UPDATE monitored_repositories
      SET monitored_branches_count = ?, updated_at = ?
      WHERE repo_id = ?
    `).run(counts.monitored || 0, now, repoId);

    return updated;
  }

  /**
   * Set AI analysis policy for a branch.
   */
  public setBranchAiPolicy(repoId: number, branchName: string, policy: AiAnalysisPolicy): StoredMonitoredBranch | null {
    const validPolicies: AiAnalysisPolicy[] = ['DEFAULT_BRANCH_ONLY', 'ALL_NEW', 'MANUAL_ONLY'];
    if (!validPolicies.includes(policy)) {
      throw new Error(`Invalid AI analysis policy: ${policy}`);
    }

    const db = this.getDb();
    const existing = this.getBranch(repoId, branchName);
    if (!existing) return null;

    const now = new Date().toISOString();
    const stmt = db.prepare(`
      UPDATE monitored_branches
      SET ai_analysis_policy = ?, updated_at = ?
      WHERE repo_id = ? AND branch_name = ?
      RETURNING *;
    `);

    const updated = stmt.get(policy, now, repoId, branchName) as StoredMonitoredBranch;
    return updated;
  }

  /**
   * Update poll status for a specific branch.
   */
  public updateBranchPollStatus(
    repoId: number,
    branchName: string,
    polledAt: string,
    commitSha?: string,
    error?: string | null
  ): void {
    const db = this.getDb();
    const now = new Date().toISOString();

    if (commitSha) {
      db.prepare(`
        UPDATE monitored_branches
        SET last_polled_at = ?, last_commit_sha = ?, last_error = ?, updated_at = ?
        WHERE repo_id = ? AND branch_name = ?
      `).run(polledAt, commitSha, error ?? null, now, repoId, branchName);
    } else {
      db.prepare(`
        UPDATE monitored_branches
        SET last_polled_at = ?, last_error = ?, updated_at = ?
        WHERE repo_id = ? AND branch_name = ?
      `).run(polledAt, error ?? null, now, repoId, branchName);
    }
  }

  /**
   * Update branch discovery status metadata on monitored_repositories.
   */
  public updateRepoBranchDiscoveryStatus(
    repoId: number,
    totalCount: number,
    monitoredCount: number,
    isTruncated: boolean,
    discoveryTime: string
  ): void {
    const db = this.getDb();
    const now = new Date().toISOString();
    db.prepare(`
      UPDATE monitored_repositories
      SET total_branches_count = ?, monitored_branches_count = ?,
          is_branch_discovery_truncated = ?, last_branch_discovery_at = ?,
          updated_at = ?
      WHERE repo_id = ?
    `).run(totalCount, monitoredCount, isTruncated ? 1 : 0, discoveryTime, now, repoId);
  }

  /**
   * Check whether a branch is actively monitored.
   */
  public isBranchMonitored(repoId: number, branchName: string): boolean {
    const db = this.getDb();
    const row = db.prepare(
      'SELECT is_monitored, status FROM monitored_branches WHERE repo_id = ? AND branch_name = ?'
    ).get(repoId, branchName) as { is_monitored: number; status: string } | undefined;

    return row ? Boolean(row.is_monitored) && row.status === 'ACTIVE' : false;
  }

  /**
   * Record a branch observation.
   * - If isHead is true (default), demotes any previous head observation for this (repoId, branchName)
   *   so that exactly one commit is marked as current head.
   * - Preserves the original observed_at timestamp if the observation already exists (immutable history).
   * - Appends the branch to monitoring_events.all_observed_branches_json if an event exists.
   */
  public recordBranchObservation(obs: CreateBranchObservationInput): { inserted: boolean; record: StoredBranchObservation } {
    const db = this.getDb();
    const now = obs.observedAt || new Date().toISOString();
    const isHead = obs.isHead !== undefined ? (obs.isHead ? 1 : 0) : 1;
    const id = generateObservationId(obs.repoId, obs.commitSha, obs.branchName);

    let inserted = false;

    const runInTx = db.transaction(() => {
      // If this observation is the head, demote other observations on the same branch
      if (isHead === 1) {
        db.prepare(`
          UPDATE branch_observations
          SET is_head = 0
          WHERE repo_id = ? AND branch_name = ? AND is_head = 1 AND commit_sha != ?
        `).run(obs.repoId, obs.branchName, obs.commitSha);
      }

      // Check if observation already exists to determine inserted vs updated
      const existing = db.prepare(
        'SELECT * FROM branch_observations WHERE repo_id = ? AND branch_name = ? AND commit_sha = ?'
      ).get(obs.repoId, obs.branchName, obs.commitSha) as StoredBranchObservation | undefined;

      if (!existing) {
        db.prepare(`
          INSERT INTO branch_observations (
            id, repo_id, branch_name, commit_sha, observed_at, is_head
          ) VALUES (?, ?, ?, ?, ?, ?)
        `).run(id, obs.repoId, obs.branchName, obs.commitSha, now, isHead);
        inserted = true;
      } else if (isHead === 1 && existing.is_head !== 1) {
        // Update is_head without modifying original observed_at
        db.prepare(`
          UPDATE branch_observations
          SET is_head = 1
          WHERE id = ?
        `).run(existing.id);
      }
    });

    runInTx();

    const row = db.prepare(
      'SELECT * FROM branch_observations WHERE repo_id = ? AND branch_name = ? AND commit_sha = ?'
    ).get(obs.repoId, obs.branchName, obs.commitSha) as StoredBranchObservation;

    // If new observation was inserted, update monitoring_events all_observed_branches_json
    if (inserted) {
      const event = db.prepare(
        'SELECT id, branch, all_observed_branches_json FROM monitoring_events WHERE repo_id = ? AND commit_sha = ?'
      ).get(obs.repoId, obs.commitSha) as { id: string; branch: string; all_observed_branches_json: string | null } | undefined;

      if (event) {
        let branches: string[] = [];
        try {
          branches = event.all_observed_branches_json ? JSON.parse(event.all_observed_branches_json) : [event.branch];
        } catch {
          branches = [event.branch];
        }
        if (!branches.includes(obs.branchName)) {
          branches.push(obs.branchName);
          db.prepare('UPDATE monitoring_events SET all_observed_branches_json = ? WHERE id = ?').run(
            JSON.stringify(branches),
            event.id
          );
        }
      }
    }

    return { inserted, record: row };
  }

  /**
   * Advance a branch head to a new commit SHA, demoting previous head observations.
   */
  public advanceBranchHead(
    repoId: number,
    branchName: string,
    newCommitSha: string,
    observedAt?: string
  ): StoredBranchObservation {
    const { record } = this.recordBranchObservation({
      repoId,
      branchName,
      commitSha: newCommitSha,
      observedAt,
      isHead: true
    });

    // Update branch metadata last_commit_sha
    const now = observedAt || new Date().toISOString();
    this.getDb().prepare(`
      UPDATE monitored_branches
      SET last_commit_sha = ?, updated_at = ?
      WHERE repo_id = ? AND branch_name = ?
    `).run(newCommitSha, now, repoId, branchName);

    return record;
  }

  /**
   * Retrieve the current head observation for a branch.
   */
  public getBranchHeadObservation(repoId: number, branchName: string): StoredBranchObservation | null {
    const db = this.getDb();
    const row = db.prepare(`
      SELECT * FROM branch_observations
      WHERE repo_id = ? AND branch_name = ? AND is_head = 1
    `).get(repoId, branchName) as StoredBranchObservation | undefined;
    return row || null;
  }

  /**
   * Atomically verify branch enablement and persist commit, observation, checkpoint, and poll status.
   * If branch or repository was disabled before or during this transaction, aborts and writes nothing.
   */
  public atomicCommitObservationTransaction(params: {
    repoId: number;
    repoOwner: string;
    repoName: string;
    branchName: string;
    commitSha: string;
    commitMessage: string;
    authorName: string;
    authorEmail: string;
    commitDate: string;
    parentSha: string | null;
    files: ChangedFileDetail[];
    additions: number;
    deletions: number;
    now: string;
  }): {
    persisted: boolean;
    reason?: 'BRANCH_DISABLED' | 'BRANCH_NOT_FOUND' | 'REPOSITORY_DISABLED';
    shouldEnqueueAi: boolean;
    policy?: AiAnalysisPolicy;
    event?: StoredMonitoringEvent;
  } {
    const db = this.getDb();
    let result: {
      persisted: boolean;
      reason?: 'BRANCH_DISABLED' | 'BRANCH_NOT_FOUND' | 'REPOSITORY_DISABLED';
      shouldEnqueueAi: boolean;
      policy?: AiAnalysisPolicy;
      event?: StoredMonitoringEvent;
    } = { persisted: false, shouldEnqueueAi: false };

    const runTx = db.transaction(() => {
      // 1. Verify Repository is still monitored
      const repoRow = db.prepare('SELECT is_monitored FROM monitored_repositories WHERE repo_id = ?').get(params.repoId) as { is_monitored: number } | undefined;
      if (!repoRow || repoRow.is_monitored !== 1) {
        result = { persisted: false, reason: 'REPOSITORY_DISABLED', shouldEnqueueAi: false };
        return;
      }

      // 2. Verify Branch is still monitored and ACTIVE
      const branchRow = db.prepare(
        'SELECT is_monitored, status, is_default, ai_analysis_policy FROM monitored_branches WHERE repo_id = ? AND branch_name = ?'
      ).get(params.repoId, params.branchName) as { is_monitored: number; status: string; is_default: number; ai_analysis_policy: string } | undefined;

      if (!branchRow) {
        result = { persisted: false, reason: 'BRANCH_NOT_FOUND', shouldEnqueueAi: false };
        return;
      }

      if (branchRow.is_monitored !== 1 || branchRow.status !== 'ACTIVE') {
        result = { persisted: false, reason: 'BRANCH_DISABLED', shouldEnqueueAi: false };
        return;
      }

      // 3. Insert or update monitoring event
      const eventId = `evt_${params.repoId}_${params.commitSha.slice(0, 12)}`;
      const filesJson = JSON.stringify(params.files || []);

      db.prepare(`
        INSERT OR IGNORE INTO monitoring_events (
          id, repo_id, repo_owner, repo_name, event_type, commit_sha,
          commit_message, author_name, author_email, commit_timestamp,
          parent_sha, branch, initial_branch, all_observed_branches_json,
          changed_files_count, additions, deletions, files_json, created_at
        ) VALUES (
          ?, ?, ?, ?, 'COMMIT', ?,
          ?, ?, ?, ?,
          ?, ?, ?, ?,
          ?, ?, ?, ?, ?
        )
      `).run(
        eventId,
        params.repoId,
        params.repoOwner,
        params.repoName,
        params.commitSha,
        params.commitMessage,
        params.authorName,
        params.authorEmail,
        params.commitDate,
        params.parentSha,
        params.branchName,
        params.branchName,
        JSON.stringify([params.branchName]),
        params.files.length,
        params.additions,
        params.deletions,
        filesJson,
        params.now
      );

      // Append branch to all_observed_branches_json if event already existed
      const existingEvent = db.prepare('SELECT id, branch, all_observed_branches_json FROM monitoring_events WHERE repo_id = ? AND commit_sha = ?').get(params.repoId, params.commitSha) as { id: string; branch: string; all_observed_branches_json: string | null } | undefined;
      if (existingEvent) {
        let branchList: string[] = [];
        try {
          branchList = existingEvent.all_observed_branches_json ? JSON.parse(existingEvent.all_observed_branches_json) : [existingEvent.branch];
        } catch {
          branchList = [existingEvent.branch];
        }
        if (!branchList.includes(params.branchName)) {
          branchList.push(params.branchName);
          db.prepare('UPDATE monitoring_events SET all_observed_branches_json = ? WHERE id = ?').run(
            JSON.stringify(branchList),
            existingEvent.id
          );
        }
      }

      // 4. Demote previous head observations on this branch & set new head observation
      db.prepare(`
        UPDATE branch_observations
        SET is_head = 0
        WHERE repo_id = ? AND branch_name = ? AND is_head = 1 AND commit_sha != ?
      `).run(params.repoId, params.branchName, params.commitSha);

      const obsId = generateObservationId(params.repoId, params.commitSha, params.branchName);
      db.prepare(`
        INSERT INTO branch_observations (
          id, repo_id, branch_name, commit_sha, observed_at, is_head
        ) VALUES (?, ?, ?, ?, ?, 1)
        ON CONFLICT(repo_id, branch_name, commit_sha) DO UPDATE SET is_head = 1
      `).run(obsId, params.repoId, params.branchName, params.commitSha, params.now);

      // 5. Update checkpoint
      const chkId = `chk_${params.repoId}_${params.branchName}`;
      db.prepare(`
        INSERT INTO monitoring_checkpoints (
          id, repo_id, branch, last_commit_sha, last_polled_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(repo_id, branch) DO UPDATE SET
          last_commit_sha = excluded.last_commit_sha,
          last_polled_at = excluded.last_polled_at,
          updated_at = excluded.updated_at
      `).run(chkId, params.repoId, params.branchName, params.commitSha, params.now, params.now, params.now);

      // 6. Update branch poll status & last_commit_sha
      db.prepare(`
        UPDATE monitored_branches
        SET last_polled_at = ?, last_commit_sha = ?, last_error = NULL, updated_at = ?
        WHERE repo_id = ? AND branch_name = ?
      `).run(params.now, params.commitSha, params.now, params.repoId, params.branchName);

      // 7. Evaluate AI analysis policy
      const policy = branchRow.ai_analysis_policy as AiAnalysisPolicy;
      let shouldEnqueueAi = false;
      if (policy === 'DEFAULT_BRANCH_ONLY') {
        shouldEnqueueAi = Boolean(branchRow.is_default);
      } else if (policy === 'ALL_NEW') {
        shouldEnqueueAi = true;
      } else if (policy === 'MANUAL_ONLY') {
        shouldEnqueueAi = false;
      }

      const eventRow = db.prepare('SELECT * FROM monitoring_events WHERE repo_id = ? AND commit_sha = ?').get(params.repoId, params.commitSha) as StoredMonitoringEvent;

      result = {
        persisted: true,
        shouldEnqueueAi,
        policy,
        event: eventRow
      };
    });

    runTx();
    return result;
  }

  /**
   * Retrieve all branch observations for a commit SHA in a repository.
   */
  public getBranchObservations(repoId: number, commitSha: string): StoredBranchObservation[] {
    const db = this.getDb();
    return db.prepare(`
      SELECT * FROM branch_observations
      WHERE repo_id = ? AND commit_sha = ?
      ORDER BY observed_at ASC
    `).all(repoId, commitSha) as StoredBranchObservation[];
  }

  /**
   * Count branch observations for a commit SHA in a repository.
   */
  public getBranchObservationCount(repoId: number, commitSha: string): number {
    const db = this.getDb();
    const row = db.prepare(`
      SELECT COUNT(*) as count FROM branch_observations
      WHERE repo_id = ? AND commit_sha = ?
    `).get(repoId, commitSha) as { count: number };
    return row?.count || 0;
  }

  /**
   * Update AI status for a monitoring event.
   */
  public updateEventAiStatus(repoId: number, commitSha: string, aiStatus: string): void {
    const db = this.getDb();
    db.prepare(`
      UPDATE monitoring_events
      SET ai_status = ?
      WHERE repo_id = ? AND commit_sha = ?
    `).run(aiStatus, repoId, commitSha);
  }

  /**
   * Idempotently insert a monitoring event.
   * If event already exists for (repo_id, commit_sha), it is ignored (preventing duplicate events),
   * but the branch observation is still recorded and all_observed_branches_json is updated.
   */
  public insertMonitoringEvent(input: CreateEventInput): { inserted: boolean; record: StoredMonitoringEvent | null } {
    const db = this.getDb();
    const now = new Date().toISOString();
    const filesJson = JSON.stringify(input.files || []);
    const initialBranch = input.initialBranch || input.branch;
    const initialBranchesJson = JSON.stringify(input.allObservedBranches || [input.branch]);
    const aiStatus = input.aiStatus || null;

    const sql = `
      INSERT OR IGNORE INTO monitoring_events (
        id, repo_id, repo_owner, repo_name, event_type, commit_sha,
        commit_message, author_name, author_email, commit_timestamp,
        parent_sha, branch, initial_branch, all_observed_branches_json, ai_status,
        changed_files_count, additions, deletions,
        files_json, created_at
      ) VALUES (
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?,
        ?, ?
      );
    `;

    const result = db.prepare(sql).run(
      input.id,
      input.repoId,
      input.repoOwner,
      input.repoName,
      input.eventType,
      input.commitSha,
      input.commitMessage,
      input.authorName,
      input.authorEmail,
      input.commitTimestamp,
      input.parentSha,
      input.branch,
      initialBranch,
      initialBranchesJson,
      aiStatus,
      input.changedFilesCount,
      input.additions,
      input.deletions,
      filesJson,
      now
    );

    // Record branch observation for the branch where this commit was observed
    this.recordBranchObservation({
      repoId: input.repoId,
      branchName: input.branch,
      commitSha: input.commitSha,
      observedAt: now,
      isHead: true
    });

    if (result.changes > 0) {
      const row = db.prepare('SELECT * FROM monitoring_events WHERE id = ?').get(input.id) as StoredMonitoringEvent;
      return { inserted: true, record: row };
    }

    // Already exists
    const existing = db.prepare(
      'SELECT * FROM monitoring_events WHERE repo_id = ? AND commit_sha = ?'
    ).get(input.repoId, input.commitSha) as StoredMonitoringEvent | undefined;

    return { inserted: false, record: existing || null };
  }

  /**
   * List recent monitoring events across repositories with pagination and optional branch filter
   */
  public listEvents(options?: {
    repoId?: number;
    branch?: string;
    page?: number;
    perPage?: number;
  }): { events: StoredMonitoringEvent[]; totalCount: number } {
    const db = this.getDb();
    const page = Math.max(options?.page || 1, 1);
    const perPage = Math.min(Math.max(options?.perPage || 30, 1), 100);
    const offset = (page - 1) * perPage;

    const conditions: string[] = [];
    const params: (number | string)[] = [];

    if (options?.repoId) {
      conditions.push('repo_id = ?');
      params.push(options.repoId);
    }

    if (options?.branch) {
      // Matches initial canonical branch OR exact membership in all_observed_branches_json via SQLite json_each()
      conditions.push(
        '(branch = ? OR (all_observed_branches_json IS NOT NULL AND json_valid(all_observed_branches_json) = 1 AND EXISTS (SELECT 1 FROM json_each(all_observed_branches_json) WHERE value = ?)))'
      );
      params.push(options.branch);
      params.push(options.branch);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const countSql = `SELECT COUNT(*) as count FROM monitoring_events ${whereClause}`;
    const dataSql = `SELECT * FROM monitoring_events ${whereClause} ORDER BY commit_timestamp DESC, created_at DESC LIMIT ? OFFSET ?`;

    const countRow = db.prepare(countSql).get(...params) as { count: number };
    const events = db.prepare(dataSql).all(...params, perPage, offset) as StoredMonitoringEvent[];

    return {
      events,
      totalCount: countRow ? countRow.count : 0
    };
  }

  /**
   * Retrieve monitoring status metrics
   */
  public getStatusMetrics(): {
    totalRepositories: number;
    monitoredCount: number;
    totalBranches: number;
    monitoredBranches: number;
    totalEvents: number;
    lastPolledAt: string | null;
  } {
    const db = this.getDb();
    const totalRow = db.prepare('SELECT COUNT(*) as count FROM monitored_repositories').get() as { count: number };
    const monitoredRow = db.prepare('SELECT COUNT(*) as count FROM monitored_repositories WHERE is_monitored = 1').get() as { count: number };
    const eventsRow = db.prepare('SELECT COUNT(*) as count FROM monitoring_events').get() as { count: number };
    const lastPolledRow = db.prepare('SELECT MAX(last_polled_at) as lastPolled FROM monitored_repositories').get() as { lastPolled: string | null };

    const branchRow = db.prepare(`
      SELECT 
        COUNT(*) as totalBranches,
        SUM(CASE WHEN is_monitored = 1 AND status = 'ACTIVE' THEN 1 ELSE 0 END) as monitoredBranches
      FROM monitored_branches
    `).get() as { totalBranches: number; monitoredBranches: number };

    return {
      totalRepositories: totalRow ? totalRow.count : 0,
      monitoredCount: monitoredRow ? monitoredRow.count : 0,
      totalBranches: branchRow ? (branchRow.totalBranches || 0) : 0,
      monitoredBranches: branchRow ? (branchRow.monitoredBranches || 0) : 0,
      totalEvents: eventsRow ? eventsRow.count : 0,
      lastPolledAt: lastPolledRow ? lastPolledRow.lastPolled : null
    };
  }
}

export const monitoringRepository = new MonitoringRepository();
