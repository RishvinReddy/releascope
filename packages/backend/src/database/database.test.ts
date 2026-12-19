import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { getDatabase, closeDatabase, isDatabaseHealthy } from './database.js';
import { runMigrations, MIGRATIONS } from './migrations.js';

describe('SQLite Database & Migrations', () => {
  beforeEach(() => {
    closeDatabase();
  });

  afterEach(() => {
    closeDatabase();
  });

  it('initializes an in-memory database and establishes health check', () => {
    const db = getDatabase({ path: ':memory:' });
    expect(db).toBeDefined();
    expect(db.open).toBe(true);
    expect(isDatabaseHealthy()).toBe(true);
  });

  it('runs initial schema migration and records migration version in schema_migrations', () => {
    const db = getDatabase({ path: ':memory:' });
    const applied = runMigrations(db);

    expect(applied).toBe(MIGRATIONS.length);

    // Verify migration tracking table
    const recorded = db.prepare('SELECT * FROM schema_migrations WHERE version = 1').get() as {
      version: number;
      name: string;
      applied_at: string;
    };

    expect(recorded).toBeDefined();
    expect(recorded.version).toBe(1);
    expect(recorded.name).toBe('001_initial_schema');
    expect(recorded.applied_at).toBeDefined();

    // Verify analyses table was created
    const tableInfo = db.prepare(`
      SELECT name FROM sqlite_master WHERE type='table' AND name='analyses'
    `).get();
    expect(tableInfo).toBeDefined();
  });

  it('is idempotent on repeat migration execution (no duplicate schema errors)', () => {
    const db = getDatabase({ path: ':memory:' });

    const firstRun = runMigrations(db);
    expect(firstRun).toBe(MIGRATIONS.length);

    // Running a second time should apply 0 pending migrations and succeed safely
    const secondRun = runMigrations(db);
    expect(secondRun).toBe(0);
  });

  it('enforces foreign key constraints and reports unhealthy when closed', () => {
    const db = getDatabase({ path: ':memory:' });
    const fkPragma = db.pragma('foreign_keys', { simple: true });
    expect(fkPragma).toBe(1);

    closeDatabase();
    expect(isDatabaseHealthy()).toBe(false);
  });

  it('rejects unescaped SQL syntax errors safely through parameterized statements', () => {
    const db = getDatabase({ path: ':memory:' });
    runMigrations(db);

    const safeSelect = db.prepare('SELECT * FROM analyses WHERE repo_owner = ?');
    // Testing parameterized execution with SQL injection attempt payload
    const rows = safeSelect.all("'; DROP TABLE analyses; --");
    expect(rows).toEqual([]);

    // Confirm analyses table was not dropped
    const tableCheck = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='analyses'").get();
    expect(tableCheck).toBeDefined();
  });
});
