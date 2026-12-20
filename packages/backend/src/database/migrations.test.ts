import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import { runMigrations, MIGRATIONS } from './migrations.js';
import { createHash } from 'node:crypto';

describe('Database Migrations', () => {
  let db: Database.Database;

  beforeEach(() => {
    db = new Database(':memory:');
    db.pragma('foreign_keys = ON');
  });

  afterEach(() => {
    if (db.open) {
      db.close();
    }
  });

  it('runs all migrations on a fresh database idempotently', () => {
    const appliedFirst = runMigrations(db);
    expect(appliedFirst).toBe(MIGRATIONS.length);
    expect(appliedFirst).toBeGreaterThanOrEqual(7);

    // Running again applies zero migrations
    const appliedSecond = runMigrations(db);
    expect(appliedSecond).toBe(0);

    // Verify schema_migrations table contains all versions
    const records = db.prepare('SELECT version, name FROM schema_migrations ORDER BY version ASC').all() as { version: number; name: string }[];
    expect(records.map(r => r.version)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(records[5].name).toBe('006_multi_branch_monitoring');
    expect(records[6].name).toBe('007_code_studio');
    expect(records[7].name).toBe('008_app_settings');
    expect(records[8].name).toBe('009_ai_chat');
    expect(records[9].name).toBe('010_ai_workspaces');
    expect(records[10].name).toBe('011_github_tokens');
    expect(records[11].name).toBe('012_local_ai_downloads');
  });

  it('Migration 006 seeds default branch with DEFAULT_BRANCH_ONLY and SHA-256 branch IDs from existing repositories', () => {
    // Apply migrations 1 through 5 first
    for (const m of MIGRATIONS.filter(m => m.version <= 5)) {
      m.up(db);
      db.prepare('INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)').run(
        m.version,
        m.name,
        new Date().toISOString()
      );
    }

    // Insert an existing repository in v5 schema
    db.prepare(`
      INSERT INTO monitored_repositories (
        id, repo_id, repo_owner, repo_name, full_name, is_monitored,
        default_branch, visibility, html_url, is_private, is_archived,
        is_disabled, last_commit_sha, created_at, updated_at
      ) VALUES (
        '100', 100, 'TestOwner', 'TestRepo', 'TestOwner/TestRepo', 1,
        'main', 'public', 'https://github.com/TestOwner/TestRepo', 0, 0,
        0, 'sha_v5_head', '2026-10-31T00:00:00Z', '2026-10-31T00:00:00Z'
      )
    `).run();

    // Now execute migration 006
    const m6 = MIGRATIONS.find(m => m.version === 6);
    expect(m6).toBeDefined();
    m6!.up(db);
    db.prepare('INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)').run(
      6,
      '006_multi_branch_monitoring',
      new Date().toISOString()
    );

    // Verify tables created
    const tables = (db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[]).map(t => t.name);
    expect(tables).toContain('monitored_branches');
    expect(tables).toContain('branch_observations');

    // Verify seeded branch
    const branch = db.prepare('SELECT * FROM monitored_branches WHERE repo_id = 100').get() as any;
    expect(branch).toBeDefined();
    expect(branch.branch_name).toBe('main');
    expect(branch.is_default).toBe(1);
    expect(branch.is_monitored).toBe(1);
    expect(branch.ai_analysis_policy).toBe('DEFAULT_BRANCH_ONLY');
    expect(branch.last_commit_sha).toBe('sha_v5_head');

    const expectedHash = createHash('sha256').update('main').digest('hex').substring(0, 16);
    expect(branch.id).toBe(`br_100_${expectedHash}`);

    // Verify seeded branch observation
    const obs = db.prepare('SELECT * FROM branch_observations WHERE repo_id = 100').get() as any;
    expect(obs).toBeDefined();
    expect(obs.branch_name).toBe('main');
    expect(obs.commit_sha).toBe('sha_v5_head');
    expect(obs.is_head).toBe(1);

    // Verify new columns on monitored_repositories
    const repo = db.prepare('SELECT monitored_branches_count, total_branches_count, is_branch_discovery_truncated, last_branch_discovery_at FROM monitored_repositories WHERE repo_id = 100').get() as any;
    expect(repo.monitored_branches_count).toBe(1);
    expect(repo.total_branches_count).toBe(1);
    expect(repo.is_branch_discovery_truncated).toBe(0);

    // Verify new columns on monitoring_events
    const eventCols = (db.prepare('PRAGMA table_info(monitoring_events)').all() as { name: string }[]).map(c => c.name);
    expect(eventCols).toContain('initial_branch');
    expect(eventCols).toContain('all_observed_branches_json');
    expect(eventCols).toContain('ai_status');
  });
});

