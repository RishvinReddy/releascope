import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';
import { runMigrations } from './migrations.js';

let dbInstance: Database.Database | null = null;
let currentDbPath: string | null = null;

export interface DatabaseOptions {
  path?: string;
  readonly?: boolean;
}

/**
 * Initialize or retrieve the SQLite database instance.
 */
export function getDatabase(options?: DatabaseOptions): Database.Database {
  const targetPath = options?.path || currentDbPath || config.databasePath;

  if (dbInstance && dbInstance.open && currentDbPath === targetPath) {
    return dbInstance;
  }

  if (dbInstance) {
    closeDatabase();
  }

  // Ensure parent directory exists for file-based databases
  if (targetPath !== ':memory:') {
    const dir = path.dirname(targetPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  dbInstance = new Database(targetPath, {
    readonly: options?.readonly || false,
    fileMustExist: false
  });

  currentDbPath = targetPath;

  // Configure high-performance and resilient PRAGMAs
  if (targetPath !== ':memory:') {
    dbInstance.pragma('journal_mode = WAL');
  }
  dbInstance.pragma('foreign_keys = ON');
  dbInstance.pragma('busy_timeout = 5000');
  dbInstance.pragma('synchronous = NORMAL');

  return dbInstance;
}

/**
 * Explicitly initialize and run migrations on database.
 */
export function initDatabase(customPath?: string): Database.Database {
  const db = getDatabase({ path: customPath });
  runMigrations(db);
  return db;
}

/**
 * Safely close the active database connection.
 */
export function closeDatabase(): void {
  if (dbInstance) {
    try {
      if (dbInstance.open) {
        dbInstance.close();
      }
    } catch {
      // Ignore close errors during shutdown
    } finally {
      dbInstance = null;
      currentDbPath = null;
    }
  }
}

/**
 * Verify whether the database is accessible and responsive.
 */
export function isDatabaseHealthy(): boolean {
  if (!dbInstance || !dbInstance.open) {
    return false;
  }
  try {
    const result = dbInstance.prepare('SELECT 1 as alive').get() as { alive: number } | undefined;
    return result?.alive === 1;
  } catch {
    return false;
  }
}

/**
 * Safely create an online backup of the SQLite database.
 * Uses better-sqlite3 native backup API to generate a consistent snapshot
 * without blocking concurrent read/write operations.
 */
export async function backupDatabase(destinationPath: string): Promise<string> {
  const db = getDatabase();
  const dir = path.dirname(destinationPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  await db.backup(destinationPath);
  return destinationPath;
}
