import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import { runMigrations } from '../migrations.js';
import { AnalysisRepository, type StoredAnalysisRecord } from './analysis.repository.js';

describe('AnalysisRepository', () => {
  let db: Database.Database;
  let repo: AnalysisRepository;

  beforeEach(() => {
    db = new Database(':memory:');
    runMigrations(db);
    repo = new AnalysisRepository(() => db);
  });

  afterEach(() => {
    if (db.open) {
      db.close();
    }
  });

  const createMockRecord = (overrides?: Partial<StoredAnalysisRecord>): StoredAnalysisRecord => ({
    id: 'an_test123',
    repo_owner: 'expressjs',
    repo_name: 'express',
    run_id: 100,
    job_id: 200,
    workflow_name: 'ci',
    branch: 'master',
    commit_sha: 'abc1234',
    job_name: 'test',
    failure_category: 'DEPENDENCY_ERROR',
    severity: 'HIGH',
    match_strength: 'HIGH',
    summary: 'Dependency resolution failed.',
    evidence_json: JSON.stringify([{ lineNumber: 10, content: 'npm ERR! code ERESOLVE' }]),
    recommendations_json: JSON.stringify(['Inspect package.json']),
    is_log_truncated: 0,
    html_url: 'https://github.com/expressjs/express/actions/runs/100/job/200',
    created_at: '2026-10-30T10:00:00.000Z',
    updated_at: '2026-10-30T10:00:00.000Z',
    ...overrides
  });

  it('inserts and retrieves an analysis record by ID and by repo/run/job', () => {
    const record = createMockRecord();
    const saved = repo.upsert(record);

    expect(saved.id).toBe('an_test123');
    expect(saved.failure_category).toBe('DEPENDENCY_ERROR');

    const byId = repo.findById('an_test123');
    expect(byId).toBeDefined();
    expect(byId?.job_id).toBe(200);

    const byJob = repo.findByRepoRunJob('expressjs', 'express', 100, 200);
    expect(byJob).toBeDefined();
    expect(byJob?.id).toBe('an_test123');
  });

  it('enforces unique constraint on (repo_owner, repo_name, run_id, job_id) by updating existing record', () => {
    const initialRecord = createMockRecord();
    repo.upsert(initialRecord);

    // Re-analyzing same job with different summary and category
    const updatedRecord = createMockRecord({
      id: 'an_test456', // Different ID
      failure_category: 'BUILD_OR_COMPILATION',
      summary: 'Updated diagnosis on re-analysis'
    });

    const updated = repo.upsert(updatedRecord);

    // Should update existing entry rather than inserting duplicate
    expect(updated.failure_category).toBe('BUILD_OR_COMPILATION');
    expect(updated.summary).toBe('Updated diagnosis on re-analysis');

    // Total rows in table must remain exactly 1
    const totalCount = db.prepare('SELECT COUNT(*) as count FROM analyses').get() as { count: number };
    expect(totalCount.count).toBe(1);
  });

  it('queries paginated and filtered historical records', () => {
    repo.upsert(createMockRecord({ id: 'an_1', run_id: 1, job_id: 1, failure_category: 'DEPENDENCY_ERROR', severity: 'HIGH' }));
    repo.upsert(createMockRecord({ id: 'an_2', run_id: 2, job_id: 2, failure_category: 'TEST_FAILURE', severity: 'HIGH' }));
    repo.upsert(createMockRecord({ id: 'an_3', run_id: 3, job_id: 3, failure_category: 'TEST_FAILURE', severity: 'LOW' }));
    repo.upsert(createMockRecord({ id: 'an_4', run_id: 4, job_id: 4, failure_category: 'BUILD_OR_COMPILATION', severity: 'HIGH' }));

    // Test filter by category
    const testOnly = repo.findMany({ failureCategory: 'TEST_FAILURE' });
    expect(testOnly.totalCount).toBe(2);
    expect(testOnly.records.every(r => r.failure_category === 'TEST_FAILURE')).toBe(true);

    // Test filter by severity
    const highOnly = repo.findMany({ severity: 'HIGH' });
    expect(highOnly.totalCount).toBe(3);

    // Test pagination (perPage: 2)
    const page1 = repo.findMany({ page: 1, perPage: 2 });
    expect(page1.records).toHaveLength(2);
    expect(page1.totalCount).toBe(4);

    const page2 = repo.findMany({ page: 2, perPage: 2 });
    expect(page2.records).toHaveLength(2);
  });

  it('safely neutralizes SQL injection attempts in filter parameters', () => {
    const maliciousFilter = "express' OR '1'='1";
    const result = repo.findMany({ repoName: maliciousFilter });

    expect(result.records).toHaveLength(0);
    expect(result.totalCount).toBe(0);
  });

  it('deletes an analysis record by ID', () => {
    repo.upsert(createMockRecord({ id: 'an_delete_me' }));
    expect(repo.findById('an_delete_me')).toBeDefined();

    const deleted = repo.deleteById('an_delete_me');
    expect(deleted).toBe(true);
    expect(repo.findById('an_delete_me')).toBeNull();
  });
});
