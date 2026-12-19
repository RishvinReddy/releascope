#!/usr/bin/env node
import path from 'node:path';
import fs from 'node:fs';
import { config } from '../config.js';
import { initDatabase, backupDatabase, closeDatabase } from './database.js';

async function runBackup(): Promise<void> {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const baseDir = path.dirname(config.databasePath);
  const defaultBackupDir = path.join(baseDir, 'backups');
  const customDest = process.argv[2];

  const destination = customDest
    ? path.resolve(customDest)
    : path.join(defaultBackupDir, `deploypulse-backup-${timestamp}.sqlite`);

  console.log(`[BACKUP] Starting SQLite online backup from: ${config.databasePath}`);
  console.log(`[BACKUP] Target destination: ${destination}`);

  try {
    initDatabase();
    await backupDatabase(destination);
    const stats = fs.statSync(destination);
    console.log(`[BACKUP] Backup completed successfully.`);
    console.log(`[BACKUP] File size: ${stats.size} bytes (${(stats.size / 1024).toFixed(2)} KB)`);
    console.log(`[BACKUP] Destination: ${destination}`);
  } catch (err) {
    console.error(`[BACKUP] Backup failed:`, err);
    process.exit(1);
  } finally {
    closeDatabase();
  }
}

runBackup();
