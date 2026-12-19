import type Database from 'better-sqlite3';
import { getDatabase } from '../database.js';

export interface StoredAnalysisRecord {
  id: string;
  repo_owner: string;
  repo_name: string;
  run_id: number;
  job_id: number;
  workflow_name: string;
  branch: string;
  commit_sha: string;
  job_name: string;
  failure_category: string;
  severity: string;
  match_strength: string;
  summary: string;
  evidence_json: string;
  recommendations_json: string;
  is_log_truncated: number;
  html_url: string;
  created_at: string;
  updated_at: string;
}

export interface ListAnalysesFilter {
  repoOwner?: string;
  repoName?: string;
  failureCategory?: string;
  severity?: string;
  page?: number;
  perPage?: number;
  sortOrder?: 'ASC' | 'DESC';
}

export class AnalysisRepository {
  constructor(private readonly getDb: () => Database.Database = () => getDatabase()) {}

  /**
   * Insert a new analysis record, or update the existing diagnostic record
   * if the repository, run, and job already exist (preserving unique constraint).
   */
  public upsert(record: StoredAnalysisRecord): StoredAnalysisRecord {
    const db = this.getDb();

    const sql = `
      INSERT INTO analyses (
        id, repo_owner, repo_name, run_id, job_id, workflow_name, branch, commit_sha,
        job_name, failure_category, severity, match_strength, summary, evidence_json,
        recommendations_json, is_log_truncated, html_url, created_at, updated_at
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
      )
      ON CONFLICT(repo_owner, repo_name, run_id, job_id) DO UPDATE SET
        summary = excluded.summary,
        failure_category = excluded.failure_category,
        severity = excluded.severity,
        match_strength = excluded.match_strength,
        evidence_json = excluded.evidence_json,
        recommendations_json = excluded.recommendations_json,
        is_log_truncated = excluded.is_log_truncated,
        html_url = excluded.html_url,
        updated_at = excluded.updated_at
      RETURNING *;
    `;

    const stmt = db.prepare(sql);
    const row = stmt.get(
      record.id,
      record.repo_owner,
      record.repo_name,
      record.run_id,
      record.job_id,
      record.workflow_name,
      record.branch,
      record.commit_sha,
      record.job_name,
      record.failure_category,
      record.severity,
      record.match_strength,
      record.summary,
      record.evidence_json,
      record.recommendations_json,
      record.is_log_truncated,
      record.html_url,
      record.created_at,
      record.updated_at
    ) as StoredAnalysisRecord;

    return row;
  }

  /**
   * Retrieve a single analysis record by its primary key identifier.
   */
  public findById(id: string): StoredAnalysisRecord | null {
    const db = this.getDb();
    const stmt = db.prepare('SELECT * FROM analyses WHERE id = ?');
    const row = stmt.get(id) as StoredAnalysisRecord | undefined;
    return row || null;
  }

  /**
   * Retrieve a single analysis record by repository, run ID, and job ID.
   */
  public findByRepoRunJob(
    owner: string,
    repo: string,
    runId: number,
    jobId: number
  ): StoredAnalysisRecord | null {
    const db = this.getDb();
    const stmt = db.prepare(`
      SELECT * FROM analyses
      WHERE repo_owner = ? AND repo_name = ? AND run_id = ? AND job_id = ?
    `);
    const row = stmt.get(owner, repo, runId, jobId) as StoredAnalysisRecord | undefined;
    return row || null;
  }

  /**
   * Retrieve all analysis records matching a commit SHA.
   */
  public findByCommitSha(commitSha: string): StoredAnalysisRecord[] {
    const db = this.getDb();
    const stmt = db.prepare(`
      SELECT * FROM analyses
      WHERE commit_sha = ?
      ORDER BY created_at DESC
    `);
    return stmt.all(commitSha) as StoredAnalysisRecord[];
  }

  /**
   * Retrieve a paginated, filtered list of analysis history records.
   */
  public findMany(filter: ListAnalysesFilter): { records: StoredAnalysisRecord[]; totalCount: number } {
    const db = this.getDb();

    const conditions: string[] = [];
    const params: (string | number)[] = [];

    if (filter.repoOwner) {
      conditions.push('repo_owner = ?');
      params.push(filter.repoOwner);
    }
    if (filter.repoName) {
      conditions.push('repo_name = ?');
      params.push(filter.repoName);
    }
    if (filter.failureCategory) {
      conditions.push('failure_category = ?');
      params.push(filter.failureCategory);
    }
    if (filter.severity) {
      conditions.push('severity = ?');
      params.push(filter.severity);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // 1. Get total count
    const countSql = `SELECT COUNT(*) as count FROM analyses ${whereClause}`;
    const countRow = db.prepare(countSql).get(...params) as { count: number };
    const totalCount = countRow ? countRow.count : 0;

    // 2. Query paginated records
    const page = Math.max(filter.page || 1, 1);
    const perPage = Math.min(Math.max(filter.perPage || 20, 1), 100);
    const offset = (page - 1) * perPage;
    const sortOrder = filter.sortOrder === 'ASC' ? 'ASC' : 'DESC';

    const recordsSql = `
      SELECT * FROM analyses
      ${whereClause}
      ORDER BY created_at ${sortOrder}
      LIMIT ? OFFSET ?
    `;

    const records = db.prepare(recordsSql).all(...params, perPage, offset) as StoredAnalysisRecord[];

    return { records, totalCount };
  }

  /**
   * Delete an analysis record by ID.
   */
  public deleteById(id: string): boolean {
    const db = this.getDb();
    const result = db.prepare('DELETE FROM analyses WHERE id = ?').run(id);
    return result.changes > 0;
  }

  /**
   * Execute a function inside an immediate atomic database transaction.
   */
  public transaction<T>(fn: () => T): T {
    const db = this.getDb();
    return db.transaction(fn)();
  }
}

export const analysisRepository = new AnalysisRepository();
