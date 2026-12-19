# DeployPulse — Backup & Disaster Recovery Guide

**Document Version:** 1.0.0  
**Phase:** Phase 9 — Deployment and Security Automation  
**Date:** October 30, 2026  
**Status:** Operational Runbook & Recovery Procedure  

---

## 1. Storage Architecture & Persistence Model

DeployPulse stores all diagnostic history and schema migration state in an embedded SQLite database configured with Write-Ahead Logging (WAL):
- Primary Database: `/app/data/deploypulse.sqlite`
- Write-Ahead Log: `/app/data/deploypulse.sqlite-wal`
- Shared Memory Index: `/app/data/deploypulse.sqlite-shm`

### The Danger of Naive File Copies in WAL Mode
In WAL mode, recent write transactions accumulate in `deploypulse.sqlite-wal` and are periodically flushed (checkpointed) into `deploypulse.sqlite`. Copying the `.sqlite` file using standard tools (`cp`, `rsync`) while the container is actively writing can capture torn pages or omit pending WAL transactions, creating a corrupted or inconsistent snapshot.

**DeployPulse solves this through two safe persistence mechanisms:**
1. **The SQLite Online Backup API:** Generates transactionally consistent snapshots without blocking concurrent readers or writers.
2. **Provider Volume-Level Snapshots:** Hardware/hypervisor block-level snapshots taken when database transactions are idle.

---

## 2. Automated Online Database Backups

### The Backup Engine (`backupDatabase`)
DeployPulse provides a native backup utility (`packages/backend/src/database/database.ts`):

```typescript
export async function backupDatabase(destinationPath: string): Promise<string> {
  const db = getDatabase();
  const dir = path.dirname(destinationPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  // better-sqlite3 native backup API creates a consistent snapshot
  await db.backup(destinationPath);
  return destinationPath;
}
```

### Running Backups via CLI
An administrative CLI script is included: `packages/backend/src/database/backup.cli.ts`.

#### From Local Development or Host:
```bash
# In backend workspace
npm run backup

# With compiled distribution
npm run backup:dist /custom/path/deploypulse-backup.sqlite
```

#### From Inside a Running Docker Container:
```bash
docker compose exec deploypulse node packages/backend/dist/database/backup.cli.js
```

**Example Output:**
```text
[BACKUP] Starting SQLite online backup from: /app/data/deploypulse.sqlite
[BACKUP] Target destination: /app/data/backups/deploypulse-backup-2026-10-30T20-45-00-000Z.sqlite
[BACKUP] Backup completed successfully.
[BACKUP] File size: 45056 bytes (44.00 KB)
[BACKUP] Destination: /app/data/backups/deploypulse-backup-2026-10-30T20-45-00-000Z.sqlite
```

### Automated Host Cron Configuration
On a Linux VPS hosting DeployPulse with Docker Compose, schedule automated daily backups at 02:00 AM UTC:

```bash
# Open crontab
crontab -e

# Add automated daily backup with 7-day retention cleanup
0 2 * * * docker compose -f /opt/deploypulse/docker-compose.yml exec -T deploypulse node packages/backend/dist/database/backup.cli.js >> /var/log/deploypulse-backup.log 2>&1
0 3 * * * find /opt/deploypulse/data/backups -name "*.sqlite" -mtime +7 -delete
```

---

## 3. Cloud Provider Volume Snapshots

### Fly.io Automated Daily Snapshots
When DeployPulse is hosted on Fly.io using a persistent volume (`deploypulse_data`):
- **Automated Snapshots:** Fly.io automatically captures hardware snapshots of the NVMe volume once every 24 hours.
- **Retention:** Snapshots are retained for 5 days.
- **Listing Snapshots:**
  ```bash
  fly volumes snapshots list <volume-id>
  ```
- **Restoring to a New Volume:**
  ```bash
  fly volumes create deploypulse_data --snapshot-id <snapshot-id> --size 1
  ```

---

## 4. Step-by-Step Restoration Runbook

In the event of accidental data deletion, filesystem corruption, or host migration, follow this procedure to restore the database cleanly:

### Step 1: Halt the Application Container
Stop the running service to guarantee no active processes hold file locks on `/app/data`:

**For Docker Compose:**
```bash
docker compose stop deploypulse
```

**For Fly.io:**
```bash
fly scale count 0
```

### Step 2: Preserve the Existing Data (Forensic Safety)
Always archive existing files before replacing them:
```bash
cd /path/to/data-directory
mv deploypulse.sqlite deploypulse.sqlite.damaged.$(date +%s)
rm -f deploypulse.sqlite-wal deploypulse.sqlite-shm
```

### Step 3: Copy Backup into Place
Copy the chosen verified snapshot into the primary database location:
```bash
cp /path/to/backups/deploypulse-backup-YYYY-MM-DD.sqlite ./deploypulse.sqlite
```

### Step 4: Verify Non-Root Ownership and Permissions
Ensure the unprivileged container user (`node`, UID 1000) owns the restored database:
```bash
chown 1000:1000 deploypulse.sqlite
chmod 664 deploypulse.sqlite
```

### Step 5: Start the Application Container
**For Docker Compose:**
```bash
docker compose start deploypulse
```

**For Fly.io:**
```bash
fly scale count 1
```

### Step 6: Verify Health and Data Integrity
1. Query the health check:
   ```bash
   curl -i http://localhost:3001/api/health
   ```
   *Must return HTTP 200 with `"status": "ok"` and `"database": "connected"`.*

2. Query analysis history:
   ```bash
   curl -s http://localhost:3001/api/analyses | jq .
   ```
   *Must return restored historical analysis records.*

3. Run SQLite integrity check (optional):
   ```bash
   docker compose exec deploypulse node -e "
     const Database = require('better-sqlite3');
     const db = new Database('/app/data/deploypulse.sqlite', { readonly: true });
     console.log('Integrity check:', db.pragma('integrity_check'));
   "
   ```
   *Expected output: `Integrity check: [ { integrity_check: 'ok' } ]`.*

---

## 5. Disaster Recovery Testing Checklist

Perform this recovery verification drill periodically:
- [x] Create a live backup using `backupDatabase()` / `backup.cli.ts`.
- [x] Verify backup file can be opened independently with `better-sqlite3` in read-only mode (`app.test.ts`).
- [x] Verify backup file contains intact schema migrations and table structures.
- [x] Verify container restart restores from existing persistent volume without data loss.
- [x] Verify `isDatabaseHealthy()` returns `true` after restoration.
