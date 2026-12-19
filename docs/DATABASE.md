# DeployPulse — Database Architecture & Specification

**Module:** `@deploypulse/backend/src/database/`  
**Database Engine:** SQLite 3 (via `better-sqlite3`)  
**Phase:** Phase 6 — SQLite Persistence and Analysis History  
**Default File Location:** `data/deploypulse.sqlite`  

---

## 1. Overview & Single-Instance Deployment Assumption

DeployPulse uses SQLite for persistent diagnostic record storage. SQLite provides an ACID-compliant, zero-configuration, embedded relational datastore ideal for single-instance developer tooling.

### Single-Instance Deployment Constraint
- **Target Topology:** Single-instance container or local service.
- **Persistent Volume Requirement:** In production Docker environments, the directory holding the database (e.g. `/app/packages/backend/data`) must be mounted to a persistent host volume or managed volume.
- **Explicit Boundary:** SQLite does **not** support multi-instance horizontal scaling with concurrent distributed writes. Migrating to a client-server database (e.g. PostgreSQL) would be required for clustered deployments.

---

## 2. Pragmas & Performance Configuration

On connection establishment, `better-sqlite3` applies performance and reliability pragmas:

```sql
PRAGMA journal_mode = WAL;      -- Write-Ahead Logging for high-concurrency non-blocking reads
PRAGMA foreign_keys = ON;       -- Enforce relational foreign key constraints
PRAGMA busy_timeout = 5000;     -- Wait up to 5000ms on locks before throwing busy errors
PRAGMA synchronous = NORMAL;    -- Balances durability with disk write latency in WAL mode
```

---

## 3. Database Schema

### Table: `schema_migrations`
Tracks applied migration versions to guarantee safe, repeatable application restarts without duplicate DDL execution.

```sql
CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  applied_at TEXT NOT NULL
);
```

### Table: `analyses`
Stores completed, sanitized diagnostic failure analyses.

```sql
CREATE TABLE IF NOT EXISTS analyses (
  id TEXT PRIMARY KEY,
  repo_owner TEXT NOT NULL,
  repo_name TEXT NOT NULL,
  run_id INTEGER NOT NULL,
  job_id INTEGER NOT NULL,
  workflow_name TEXT NOT NULL,
  branch TEXT NOT NULL,
  commit_sha TEXT NOT NULL,
  job_name TEXT NOT NULL,
  failure_category TEXT NOT NULL,
  severity TEXT NOT NULL,
  match_strength TEXT NOT NULL,
  summary TEXT NOT NULL,
  evidence_json TEXT NOT NULL,
  recommendations_json TEXT NOT NULL,
  is_log_truncated INTEGER NOT NULL DEFAULT 0,
  html_url TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CONSTRAINT uq_analyses_repo_run_job UNIQUE (repo_owner, repo_name, run_id, job_id)
);
```

### Performance Indexes
```sql
CREATE INDEX IF NOT EXISTS idx_analyses_repo ON analyses (repo_owner, repo_name);
CREATE INDEX IF NOT EXISTS idx_analyses_run ON analyses (run_id);
CREATE INDEX IF NOT EXISTS idx_analyses_job ON analyses (job_id);
CREATE INDEX IF NOT EXISTS idx_analyses_category ON analyses (failure_category);
CREATE INDEX IF NOT EXISTS idx_analyses_severity ON analyses (severity);
CREATE INDEX IF NOT EXISTS idx_analyses_created_at ON analyses (created_at DESC);
```

---

## 4. Unique Constraint & Duplicate Handling Behavior

### Unique Constraint
`uq_analyses_repo_run_job` enforces that exactly one diagnostic record exists for any given combination of:
`repo_owner`, `repo_name`, `run_id`, `job_id`.

### Upsert Behavior
When an analysis is requested for a job that has already been analyzed:
1. By default, API queries check `analysisRepository.findByRepoRunJob()`. If a record already exists, it is returned immediately without re-downloading or re-processing logs.
2. If forced re-analysis is executed (`?force=true`), the repository issues an `ON CONFLICT DO UPDATE SET` upsert:
   - Updates `summary`, `failure_category`, `severity`, `match_strength`, `evidence_json`, `recommendations_json`, and `updated_at`.
   - Preserves historical continuity without creating duplicate rows or primary key collisions.

---

## 5. Migration System

- Migrations are versioned sequentially in `packages/backend/src/database/migrations.ts`.
- At application startup (`server.ts`), `runMigrations(db)` inspects `schema_migrations`.
- Unapplied migrations run inside an immediate atomic transaction: `db.transaction(() => { ... })()`.
- If an error occurs, the transaction rolls back, preventing partial schema corruption.

---

## 6. Data Retention & Privacy Guarantees

DeployPulse enforces strict data hygiene in the database layer:
1. **Never Persisted:**
   - Raw unredacted job logs.
   - GitHub access tokens or authorization headers.
   - Temporary signed download URLs (S3/Azure SAS tokens).
   - Original credentials or secrets before redaction.
2. **Persisted Elements:**
   - Sanitized diagnostic evidence snippets with line numbers and matched rules.
   - Recommended investigation steps.
   - Workflow metadata (owner, repo, branch, SHA, run/job ID).
   - Timestamps stored consistently in ISO 8601 UTC format (`YYYY-MM-DDTHH:MM:SS.sssZ`).
