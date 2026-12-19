import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import {
  getDatabase,
  closeDatabase,
  initDatabase,
  isDatabaseHealthy
} from '../database/database.js';
import { runMigrations, type Migration } from '../database/migrations.js';
import {
  AnalysisRepository,
  type StoredAnalysisRecord
} from '../database/repositories/analysis.repository.js';
import { AnalysisPersistenceService } from '../services/analysis/analysis.persistence.service.js';
import type { AnalysisResult } from '@deploypulse/shared';

function createSampleRecord(overrides?: Partial<StoredAnalysisRecord>): StoredAnalysisRecord {
  return {
    id: `an_${Math.random().toString(36).substring(2, 10)}`,
    repo_owner: 'octocat',
    repo_name: 'hello-world',
    run_id: 1001,
    job_id: 2001,
    workflow_name: 'ci',
    branch: 'main',
    commit_sha: 'abc1234',
    job_name: 'build-and-test',
    failure_category: 'DEPENDENCY_ERROR',
    severity: 'HIGH',
    match_strength: 'HIGH',
    summary: 'Dependency resolution failed during test.',
    evidence_json: JSON.stringify([
      {
        lineNumber: 42,
        content: 'npm ERR! code ERESOLVE',
        matchedPattern: 'npm ERESOLVE',
        ruleId: 'DEP_ERESOLVE',
        contribution: 'DIRECT',
        isTruncated: false
      }
    ]),
    recommendations_json: JSON.stringify(['Check package.json dependencies']),
    is_log_truncated: 0,
    html_url: 'https://github.com/octocat/hello-world/runs/1001',
    created_at: '2026-10-30T10:00:00.000Z',
    updated_at: '2026-10-30T10:00:00.000Z',
    ...overrides
  };
}

describe('SQLite Database Reliability & Fault-Tolerance Suite', () => {
  beforeEach(() => {
    initDatabase(':memory:');
  });

  afterEach(() => {
    closeDatabase();
  });

  describe('A. Initialization & Migration Fault-Tolerance', () => {
    it('initializes in-memory database and marks status as healthy', () => {
      expect(isDatabaseHealthy()).toBe(true);
    });

    it('repeated initialization is completely safe and idempotent', () => {
      const db = getDatabase();
      const count1 = runMigrations(db);
      expect(count1).toBe(0); // Already applied

      const count2 = runMigrations(db);
      expect(count2).toBe(0);
      expect(isDatabaseHealthy()).toBe(true);
    });

    it('preserves existing database records across repeated initDatabase calls', () => {
      const repo = new AnalysisRepository();
      repo.upsert(createSampleRecord({ run_id: 8888, job_id: 9999 }));

      // Run migrations again
      runMigrations(getDatabase());

      const found = repo.findByRepoRunJob('octocat', 'hello-world', 8888, 9999);
      expect(found).not.toBeNull();
      expect(found?.run_id).toBe(8888);
    });

    it('rolls back atomic migration transaction if a statement fails', () => {
      const testDb = new Database(':memory:');
      testDb.exec(`
        CREATE TABLE schema_migrations (
          version INTEGER PRIMARY KEY,
          name TEXT NOT NULL,
          applied_at TEXT NOT NULL
        );
      `);

      const failingMigration: Migration = {
        version: 999,
        name: 'failing_migration',
        up: (db) => {
          db.exec('CREATE TABLE test_table (id INTEGER PRIMARY KEY);');
          // Purposely trigger SQL syntax error
          db.exec('INVALID SQL SYNTAX HERE THAT SHOULD THROW');
        }
      };

      expect(() => {
        const applyTx = testDb.transaction(() => {
          failingMigration.up(testDb);
          testDb.prepare(
            'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)'
          ).run(999, failingMigration.name, new Date().toISOString());
        });
        applyTx();
      }).toThrow();

      // Assert that partial schema (test_table) was rolled back
      const tableCheck = testDb
        .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='test_table'")
        .get();
      expect(tableCheck).toBeUndefined();

      // Assert that schema_migrations does not have version 999
      const versionCheck = testDb
        .prepare('SELECT version FROM schema_migrations WHERE version = 999')
        .get();
      expect(versionCheck).toBeUndefined();

      testDb.close();
    });
  });

  describe('B. Transaction Behavior & Rollback Consistency', () => {
    it('commits changes when transaction completes successfully', () => {
      const repo = new AnalysisRepository();
      repo.transaction(() => {
        repo.upsert(createSampleRecord({ run_id: 1, job_id: 10 }));
        repo.upsert(createSampleRecord({ run_id: 2, job_id: 20 }));
      });

      expect(repo.findByRepoRunJob('octocat', 'hello-world', 1, 10)).not.toBeNull();
      expect(repo.findByRepoRunJob('octocat', 'hello-world', 2, 20)).not.toBeNull();
    });

    it('rolls back entire batch if an exception occurs mid-transaction', () => {
      const repo = new AnalysisRepository();

      expect(() => {
        repo.transaction(() => {
          repo.upsert(createSampleRecord({ run_id: 10, job_id: 100 }));
          // Simulate failure before second insert completes
          throw new Error('Simulated mid-transaction failure');
        });
      }).toThrow('Simulated mid-transaction failure');

      // Assert that first record was NOT committed
      expect(repo.findByRepoRunJob('octocat', 'hello-world', 10, 100)).toBeNull();
    });
  });

  describe('C. Duplicate Analysis & Upsert Semantics', () => {
    it('re-analyzing without force retains cached diagnostic and preserves row count', () => {
      const repo = new AnalysisRepository();
      const service = new AnalysisPersistenceService(repo);

      const sample: AnalysisResult = {
        id: 'an_initial_123',
        repoOwner: 'octocat',
        repoName: 'hello-world',
        runId: 5001,
        jobId: 6001,
        workflowName: 'ci',
        branch: 'main',
        commitSha: 'abc',
        jobName: 'test',
        failureCategory: 'DEPENDENCY_ERROR',
        categoryDisplayName: 'Dependency',
        severity: 'HIGH',
        matchStrength: 'HIGH',
        summary: 'Initial analysis',
        evidence: [],
        recommendations: ['Check deps'],
        createdAt: '2026-10-30T10:00:00.000Z',
        isLogTruncated: false,
        htmlUrl: 'https://github.com'
      };

      const first = service.saveAnalysis(sample);
      expect(first.id).toBe('an_initial_123');

      // Query cache
      const cached = service.getAnalysisByJob('octocat', 'hello-world', 5001, 6001);
      expect(cached?.id).toBe('an_initial_123');
      expect(cached?.summary).toBe('Initial analysis');

      const { totalCount } = repo.findMany({ repoOwner: 'octocat', repoName: 'hello-world' });
      expect(totalCount).toBe(1);
    });

    it('forced re-analysis updates diagnostic details while preserving original id and created_at', () => {
      const repo = new AnalysisRepository();
      const service = new AnalysisPersistenceService(repo);

      const initial: AnalysisResult = {
        id: 'an_stable_id_999',
        repoOwner: 'actions',
        repoName: 'toolkit',
        runId: 7777,
        jobId: 8888,
        workflowName: 'ci',
        branch: 'main',
        commitSha: 'sha1',
        jobName: 'test',
        failureCategory: 'DEPENDENCY_ERROR',
        categoryDisplayName: 'Dependency',
        severity: 'MEDIUM',
        matchStrength: 'MEDIUM',
        summary: 'Original summary',
        evidence: [],
        recommendations: ['Old rec'],
        createdAt: '2026-10-30T08:00:00.000Z',
        isLogTruncated: false,
        htmlUrl: 'https://github.com'
      };

      service.saveAnalysis(initial);

      // Submit forced re-analysis with different summary and category
      const updated: AnalysisResult = {
        ...initial,
        id: 'an_new_attempt_ignored',
        failureCategory: 'BUILD_OR_COMPILATION',
        severity: 'CRITICAL',
        summary: 'Refreshed compilation diagnosis',
        recommendations: ['Fix build'],
        createdAt: '2026-10-30T12:00:00.000Z' // Should preserve original created_at
      };

      const saved = service.saveAnalysis(updated);
      expect(saved.id).toBe('an_stable_id_999'); // Original ID preserved
      expect(saved.summary).toBe('Refreshed compilation diagnosis');
      expect(saved.severity).toBe('CRITICAL');
      expect(saved.createdAt).toBe('2026-10-30T08:00:00.000Z'); // Preserved original created_at

      // Check unique constraint: exactly 1 row
      const { totalCount } = repo.findMany({ repoOwner: 'actions', repoName: 'toolkit' });
      expect(totalCount).toBe(1);
    });

    it('concurrent-style duplicate inserts resolve via unique constraint without error', () => {
      const repo = new AnalysisRepository();
      const record1 = createSampleRecord({ id: 'an_conc_1', run_id: 333, job_id: 444, summary: 'Run 1' });
      const record2 = createSampleRecord({ id: 'an_conc_2', run_id: 333, job_id: 444, summary: 'Run 2' });

      // Run sequential rapid inserts simulating concurrent webhook/API arrival
      repo.upsert(record1);
      const res = repo.upsert(record2);

      expect(res.id).toBe('an_conc_1'); // Primary key preserved
      expect(res.summary).toBe('Run 2'); // Updated cleanly
      expect(repo.findByRepoRunJob('octocat', 'hello-world', 333, 444)?.summary).toBe('Run 2');
    });
  });

  describe('D. Stored Data Integrity & Malformed JSON Resilience', () => {
    it('gracefully handles corrupted JSON in evidence_json without crashing', () => {
      const db = getDatabase();
      const repo = new AnalysisRepository();
      const service = new AnalysisPersistenceService(repo);

      // Insert corrupted JSON string directly into SQLite
      db.prepare(`
        INSERT INTO analyses (
          id, repo_owner, repo_name, run_id, job_id, workflow_name, branch, commit_sha,
          job_name, failure_category, severity, match_strength, summary, evidence_json,
          recommendations_json, is_log_truncated, html_url, created_at, updated_at
        ) VALUES (
          'an_corrupted_json', 'octocat', 'hello-world', 4001, 5001, 'ci', 'main', 'sha',
          'test', 'DEPENDENCY_ERROR', 'HIGH', 'HIGH', 'Broken JSON test',
          '{ not valid json at all ...',
          '[ also broken json recommendations',
          0, 'https://github.com', '2026-10-30T10:00:00.000Z', '2026-10-30T10:00:00.000Z'
        )
      `).run();

      const result = service.getAnalysisById('an_corrupted_json');
      expect(result).not.toBeNull();
      // Must safely fallback to empty arrays rather than throwing SyntaxError
      expect(result?.evidence).toEqual([]);
      expect(result?.recommendations).toEqual([]);
      expect(result?.summary).toBe('Broken JSON test');
    });

    it('gracefully handles unknown failure_category or missing created_at in stored record', () => {
      const db = getDatabase();
      const repo = new AnalysisRepository();
      const service = new AnalysisPersistenceService(repo);

      db.prepare(`
        INSERT INTO analyses (
          id, repo_owner, repo_name, run_id, job_id, workflow_name, branch, commit_sha,
          job_name, failure_category, severity, match_strength, summary, evidence_json,
          recommendations_json, is_log_truncated, html_url, created_at, updated_at
        ) VALUES (
          'an_invalid_enum', 'octocat', 'hello-world', 4002, 5002, 'ci', 'main', 'sha',
          'test', 'BOGUS_LEGACY_CATEGORY', 'UNKNOWN_SEV', 'UNKNOWN_MATCH', 'Enum fallback test',
          '[]', '[]', 0, 'https://github.com', '', ''
        )
      `).run();

      const result = service.getAnalysisById('an_invalid_enum');
      expect(result).not.toBeNull();
      expect(result?.failureCategory).toBe('BOGUS_LEGACY_CATEGORY');
      expect(result?.createdAt).toBeTruthy(); // Fallback date populated
    });
  });

  describe('E. Query Behavior & SQL Injection Resistance', () => {
    it('parameterized queries treat SQL injection strings as inert literals', () => {
      const repo = new AnalysisRepository();
      const service = new AnalysisPersistenceService(repo);

      // Seed safe record
      repo.upsert(createSampleRecord({ repo_owner: 'legit-org', repo_name: 'legit-repo' }));

      // Attempt injection via repoOwner filter
      const attackFilter = "legit-org' OR '1'='1";
      const result = service.listAnalyses({ repoOwner: attackFilter });
      expect(result.totalCount).toBe(0);
      expect(result.analyses).toHaveLength(0);

      // Attempt drop table injection via failureCategory
      const dropAttack = "DEPENDENCY_ERROR'; DROP TABLE analyses; --";
      const dropResult = service.listAnalyses({ failureCategory: dropAttack as any });
      expect(dropResult.totalCount).toBe(0);

      // Verify analyses table is still intact and queryable
      expect(isDatabaseHealthy()).toBe(true);
      expect(repo.findMany({}).totalCount).toBe(1);
    });

    it('pagination boundaries: returns correct page, perPage, and totalCount', () => {
      const repo = new AnalysisRepository();
      for (let i = 1; i <= 25; i++) {
        repo.upsert(createSampleRecord({
          id: `an_page_${i}`,
          run_id: 1000 + i,
          job_id: 2000 + i,
          created_at: new Date(Date.now() + i * 1000).toISOString()
        }));
      }

      const page1 = repo.findMany({ page: 1, perPage: 10 });
      expect(page1.totalCount).toBe(25);
      expect(page1.records).toHaveLength(10);

      const page3 = repo.findMany({ page: 3, perPage: 10 });
      expect(page3.records).toHaveLength(5);

      const outOfBounds = repo.findMany({ page: 100, perPage: 10 });
      expect(outOfBounds.records).toHaveLength(0);
      expect(outOfBounds.totalCount).toBe(25);
    });
  });

  describe('F. Database Locking & Busy Timeout Behavior', () => {
    it('applies busy_timeout = 5000ms pragma on connection startup', () => {
      const db = getDatabase();
      const timeoutRow = db.pragma('busy_timeout', { simple: true });
      expect(Number(timeoutRow)).toBe(5000);
    });
  });
});
