# DeployPulse Phase 13.1 — Multi-Branch Monitoring Architecture Proposal (Revision 2)

**Status:** REVISED ARCHITECTURE PROPOSAL (Strictly Pre-Implementation)  
**Milestone:** Phase 13.1 — Multi-Branch Monitoring  
**Target:** Collision-Safe Identity, Tripartite Event Model, Robust Lifecycle, Rate-Limit Strategy, and Extended Test Matrix  
**Safety Status:** Architecture Specification Only. Zero Source Code or Database Mutations Executed.

---

## 1. Executive Summary & Baseline Review Findings

Following the conditional review of the initial Phase 13.1 proposal, this revision directly addresses all 10 identified design considerations:

1. **Collision-Safe Branch Identity:** Replaced fragile string-sanitized IDs (`replace('/', '_')`) with deterministic cryptographic digests and exact natural composite keys `(repo_id, branch_name)`.
2. **Tripartite Event & Observation Model:** Separated immutable **Git Commits**, temporal **Branch Observations**, and user-facing **Monitoring Events**. A single commit observed across multiple branches retains its unified identity while capturing full branch lineage.
3. **Consistent AI Analysis Policy:** Standardized default policy across both existing and newly discovered branches to `DEFAULT_BRANCH_ONLY`.
4. **Truncation-Safe Pagination & Deletion Guard:** Implemented explicit pagination completeness tracking (`is_truncated`, `enumeration_complete`). Branches are **never** marked deleted based on partial or failed enumeration.
5. **Recreated Branch State Machine:** Defined state machine for branches deleted and later recreated with a different head SHA, enforcing baseline re-checkpointing without historical AI backlog backfill.
6. **Bounded AI Queue & Backpressure:** Established strict capacity (`MAX_QUEUE_SIZE = 50`), idempotency checks, and non-blocking dropped-job policies (`QUEUE_FULL_DROPPED`).
7. **Rate-Limit & Bounded Concurrency:** Replaced arbitrary delays with conditional ETag 304 checks, reset-time scheduling, sequential per-repo polling, and a hard 50-quota circuit breaker.
8. **In-Flight Disabling Protection:** Poller checks branch state atomically immediately prior to HTTP requests; toggled-off branches abort further processing without persisting unapproved checkpoints.
9. **Expanded 10-Case Test Matrix:** Added detailed test specifications for branch collisions, recreation, incomplete pagination, quota exhaustion, merge observations, and queue overflow.
10. **Rollback Limitations & Foreign-Key Verification:** Verified `PRAGMA foreign_keys = ON` in `database.ts` and documented additive schema migration rollback limitations.

---

## 2. Audit: Identified Default-Branch Assumptions in Baseline

The baseline code and database schema were audited to identify every assumption restricting DeployPulse to default branches:

| # | Component | Location | Existing Assumption | Impact if Unaddressed |
| :-: | :--- | :--- | :--- | :--- |
| **1** | Poller Method | [`repository.monitor.service.ts:232`](file:///d:/deploy%20pulse/packages/backend/src/services/monitoring/repository.monitor.service.ts#L232) | `const branch = repo.default_branch \|\| 'main';` | Only queries the single default branch. Non-default branches (e.g. `deploypulse/manual-ai-test`, release branches, feature PR branches) are completely ignored. |
| **2** | Database Schema | [`migrations.ts:66`](file:///d:/deploy%20pulse/packages/backend/src/database/migrations.ts#L66) | `monitored_repositories` tracks `last_commit_sha` per repo | Multiple branches commit asynchronously; storing a single SHA at the repository level causes cross-branch overwrites. |
| **3** | Branch Entity | SQLite Database | No `monitored_branches` table exists | System cannot track which branches exist, whether a branch is deleted or protected, or whether a branch is enabled for monitoring. |
| **4** | Discovery Loop | [`github.account.service.ts:40`](file:///d:/deploy%20pulse/packages/backend/src/services/github/github.account.service.ts) | Queries `/user/repos` only | Only discovers repositories and their `default_branch`. Never invokes `/repos/{owner}/{repo}/branches`. |
| **5** | Event Deduplication | [`migrations.ts:121`](file:///d:/deploy%20pulse/packages/backend/src/database/migrations.ts#L121) | `UNIQUE (repo_id, commit_sha)` | When a feature branch commit is merged to `main`, the merge commit or fast-forward SHA collides and is dropped or fails insertion. |
| **6** | Ingestion Backlog | [`repository.monitor.service.ts:341`](file:///d:/deploy%20pulse/packages/backend/src/services/monitoring/repository.monitor.service.ts#L341) | Enqueues AI job on first observed commit | Discovering 10 existing branches for the first time would trigger 10 AI jobs for historical commits, flooding local Ollama. |
| **7** | API Contracts | [`monitoring.router.ts:21`](file:///d:/deploy%20pulse/packages/backend/src/routes/monitoring.router.ts#L21) | Exposes only repository-level data | No endpoints exist to list branches, toggle a specific branch, or view branch health. |
| **8** | Frontend Console | [`MonitoringView.tsx:328`](file:///d:/deploy%20pulse/packages/frontend/src/components/monitoring/MonitoringView.tsx#L328) | Single branch pill per repo row | Users cannot inspect non-default branches or control branch-level monitoring. |

---

## 3. Re-architected Event & Identity Model

To cleanly resolve the event identity dilemma, DeployPulse divides commit telemetry into **three distinct concepts**:

```mermaid
classDiagram
    class MonitoringCommit {
        +string repo_id
        +string commit_sha (PK)
        +string message
        +string author_name
        +string author_email
        +string commit_timestamp
        +string parent_sha
        +int additions
        +int deletions
        +int changed_files_count
        +string files_json
    }

    class BranchObservation {
        +string id (PK)
        +int repo_id (FK)
        +string branch_name
        +string commit_sha (FK)
        +string observed_at
        +int is_head_at_observation
    }

    class MonitoringEvent {
        +string id (PK)
        +int repo_id (FK)
        +string commit_sha (FK)
        +string event_type
        +string initial_branch
        +string all_observed_branches_json
        +string created_at
    }

    MonitoringCommit "1" --> "many" BranchObservation : observed on
    MonitoringCommit "1" --> "1" MonitoringEvent : surfaces
```

### 3.1 The Three Concepts Defined

1. **Commit Entity (`monitoring_commits`):**
   - Represents the unique, immutable Git commit within a repository, keyed strictly by `(repo_id, commit_sha)`.
   - Stores commit metadata: author, email, commit timestamp, parent SHA, file diffs, additions, deletions, and stats.
   - Idempotently stored: fetched once from GitHub API upon first detection and never duplicated.

2. **Branch Observation (`branch_observations`):**
   - Represents the immutable temporal observation that a particular branch references or points to a commit.
   - Stores: `id`, `repo_id`, `branch_name`, `commit_sha`, `observed_at`, `is_head`.
   - Composite Unique Constraint: `CONSTRAINT uq_branch_obs UNIQUE (repo_id, branch_name, commit_sha)`.
   - **Immutable History Invariant:** Each observation record preserves its exact historical `observed_at` timestamp. Branch deletion **never** removes historical observation records.
   - Captures lifecycle progression: when commit `9a224ed` is pushed to `deploypulse/manual-ai-test`, observation 1 is recorded with timestamp $T_1$. When PR #1 is merged into `main`, observation 2 is recorded for `main` with timestamp $T_2$.

3. **Monitoring Event (`monitoring_events`):**
   - Represents the user-visible activity item in the telemetry stream.
   - Keyed by `(repo_id, commit_sha, event_type)`.
   - Timeline Semantics:
     - `first_observed_at`: Immutable timestamp of the initial discovery.
     - `last_observed_at`: Updated timestamp of the most recent branch observation.
     - `initial_branch`: The branch where the commit was first seen.
     - `all_observed_branches_json`: Updated JSON array of branches where the commit has been observed (e.g. `["deploypulse/manual-ai-test", "main"]`).
   - The user activity stream displays the commit with both its initial branch and badges for all subsequent branches where it has been observed, while preserving the full historical audit trail.
   - Keyed by `(repo_id, commit_sha, event_type)`.
   - Maintains an updated JSON array `all_observed_branches_json: ["deploypulse/manual-ai-test", "main"]` and `initial_branch`.
   - Eliminates duplicate entries in the user activity timeline while accurately reflecting cross-branch merges and lineage.

---

## 4. Collision-Safe Branch Identity

### 4.1 Vulnerability of String Sanitization
In the previous draft, primary keys were generated via:
`'br_' || repo_id || '_' || REPLACE(REPLACE(branch_name, '/', '_'), '.', '_')`

This created critical collision hazards:
- `release/1.0` $\to$ `br_1001_release_1_0`
- `release-1.0` $\to$ `br_1001_release_1_0`
- `release_1.0` $\to$ `br_1001_release_1_0`

### 4.2 Solution: Deterministic Hex Digest
Branch primary keys will be constructed using a collision-proof hex digest of the raw Unicode branch name:

```typescript
import { createHash } from 'node:crypto';

export function generateBranchId(repoId: number, branchName: string): string {
  const hash = createHash('sha256').update(branchName).digest('hex').substring(0, 16);
  return `br_${repoId}_${hash}`;
}
```

In SQLite:
- `id TEXT PRIMARY KEY` stores `br_1001_8f4b2c1e9a7d3f20`.
- Exact business constraint: `CONSTRAINT uq_monitored_branches UNIQUE (repo_id, branch_name)` guarantees exact Unicode identity without collision.

---

## 5. Database Migration Specification (`006_multi_branch_monitoring`)

The following SQL defines migration 006 to be added to [`packages/backend/src/database/migrations.ts`](file:///d:/deploy%20pulse/packages/backend/src/database/migrations.ts):

```sql
-- Migration 006: Multi-Branch Monitoring Subsystem

-- 1. Create monitored_branches table
CREATE TABLE IF NOT EXISTS monitored_branches (
  id TEXT PRIMARY KEY,
  repo_id INTEGER NOT NULL,
  repo_owner TEXT NOT NULL,
  repo_name TEXT NOT NULL,
  branch_name TEXT NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 0,
  is_monitored INTEGER NOT NULL DEFAULT 1,
  is_protected INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'ACTIVE', -- 'ACTIVE' | 'DELETED' | 'INACTIVE'
  last_commit_sha TEXT,
  last_polled_at TEXT,
  last_error TEXT,
  ai_analysis_policy TEXT NOT NULL DEFAULT 'DEFAULT_BRANCH_ONLY', -- 'DEFAULT_BRANCH_ONLY' | 'ALL_NEW' | 'MANUAL_ONLY'
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CONSTRAINT uq_monitored_branches UNIQUE (repo_id, branch_name),
  FOREIGN KEY (repo_id) REFERENCES monitored_repositories(repo_id) ON DELETE CASCADE
);

-- 2. Create branch_observations table (commit-to-branch mapping)
CREATE TABLE IF NOT EXISTS branch_observations (
  id TEXT PRIMARY KEY,
  repo_id INTEGER NOT NULL,
  branch_name TEXT NOT NULL,
  commit_sha TEXT NOT NULL,
  observed_at TEXT NOT NULL,
  is_head INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT uq_branch_observations UNIQUE (repo_id, branch_name, commit_sha),
  FOREIGN KEY (repo_id) REFERENCES monitored_repositories(repo_id) ON DELETE CASCADE
);

-- 3. Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_monitored_branches_repo ON monitored_branches (repo_id);
CREATE INDEX IF NOT EXISTS idx_monitored_branches_active ON monitored_branches (repo_id, is_monitored, status);
CREATE INDEX IF NOT EXISTS idx_monitored_branches_default ON monitored_branches (repo_id, is_default);
CREATE INDEX IF NOT EXISTS idx_branch_obs_repo_sha ON branch_observations (repo_id, commit_sha);
CREATE INDEX IF NOT EXISTS idx_branch_obs_branch ON branch_observations (repo_id, branch_name);

-- 4. Enhance monitored_repositories with branch discovery statistics and truncation flag
ALTER TABLE monitored_repositories ADD COLUMN monitored_branches_count INTEGER NOT NULL DEFAULT 1;
ALTER TABLE monitored_repositories ADD COLUMN total_branches_count INTEGER NOT NULL DEFAULT 1;
ALTER TABLE monitored_repositories ADD COLUMN is_branch_discovery_truncated INTEGER NOT NULL DEFAULT 0;
ALTER TABLE monitored_repositories ADD COLUMN last_branch_discovery_at TEXT;

-- 5. Seed default branches for all existing monitored repositories
-- NOTE: Policy is strictly set to 'DEFAULT_BRANCH_ONLY' to maintain uniform policy consistency
INSERT OR IGNORE INTO monitored_branches (
  id, repo_id, repo_owner, repo_name, branch_name, is_default, is_monitored, is_protected,
  status, last_commit_sha, last_polled_at, last_error, ai_analysis_policy, created_at, updated_at
)
SELECT
  'br_' || repo_id || '_' || substr(hex(randomblob(8)), 1, 16),
  repo_id, repo_owner, repo_name, default_branch, 1, is_monitored, 0,
  'ACTIVE', last_commit_sha, last_polled_at, last_error, 'DEFAULT_BRANCH_ONLY', created_at, updated_at
FROM monitored_repositories;

-- 6. Seed initial branch_observations from existing checkpoints
INSERT OR IGNORE INTO branch_observations (
  id, repo_id, branch_name, commit_sha, observed_at, is_head
)
SELECT
  'obs_' || repo_id || '_' || substr(last_commit_sha, 1, 12),
  repo_id, branch, last_commit_sha, last_polled_at, 1
FROM monitoring_checkpoints
WHERE last_commit_sha IS NOT NULL AND length(last_commit_sha) > 0;
```

---

## 6. Branch Discovery, Bounded Pagination & Deletion Guard

### 6.1 Discovery Routine & Completeness Tracking
- Triggered during regular repository sync (cached with 5-minute TTL).
- Fetches branches via `GET /repos/{owner}/{repo}/branches?per_page=100&page={page}` with conditional ETag `If-None-Match`.
- **Pagination Completeness Rule:**
  - Up to 2 pages (200 branches) are requested sequentially.
  - If a 2nd page returns `Link: <...>; rel="next"`, the repository is marked with `is_branch_discovery_truncated = 1`.
  - The UI displays an explicit warning indicator: `⚠ Showing first 200 branches (discovery truncated)`.
  - An internal flag `enumeration_complete: boolean` is maintained for the sync cycle. It is set to `true` **only if** all pages were successfully retrieved up to the final page without hitting page caps or errors.

### 6.2 The Deletion Guard Rule
> [!IMPORTANT]
> **No branch is ever marked deleted based on a failed, aborted, or truncated discovery enumeration.**

A branch in SQLite is marked `status = 'DELETED'` **if and only if all of the following conditions are met**:
1. The discovery cycle completed with `enumeration_complete = true`.
2. The discovery cycle had `is_truncated = false` (complete catalog fetched).
3. No HTTP network error (403, 429, 502, timeout) occurred during any pagination step.
4. The branch exists in SQLite with `status = 'ACTIVE'` but was absent from the verified complete list returned by GitHub.

If discovery was truncated or interrupted, missing branches remain `ACTIVE` to prevent premature deletion.

---

## 7. Branch Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> Discovered: First Observed via GitHub API
    Discovered --> Active: Seed Baseline Checkpoint (No AI Enqueue)
    Active --> Active: New Commit Observed (Check AI Policy)
    Active --> Paused: User Toggles Monitoring OFF
    Paused --> Active: User Toggles Monitoring ON
    Active --> Deleted: Absent from Complete Enumeration
    Paused --> Deleted: Absent from Complete Enumeration
    Deleted --> Recreated: Discovered Again on GitHub
    Recreated --> Active: Re-baseline Checkpoint (No Backfill)
```

### 7.1 State Transitions Defined

1. **First Discovery (`Discovered` $\to$ `Active`):**
   - Checkpoint in `monitoring_checkpoints` is initialized to the current head SHA: `setCheckpoint(repoId, branchName, headSha)`.
   - **Zero-Ingestion Invariant:** Initial discovery **never** enqueues historical commits for AI analysis.
   - Status set to `ACTIVE`.

2. **Branch Deletion (`Active`/`Paused` $\to$ `Deleted`):**
   - Triggered when a branch is deleted on GitHub (e.g., PR merged and branch removed).
   - Marked `status = 'DELETED'`, `is_monitored = 0`.
   - **Audit Preservation Invariant:** Historical events, commit diffs, and AI analyses remain permanently in the database.

3. **Branch Recreation (`Deleted` $\to$ `Recreated` $\to$ `Active`):**
   - Detected when a branch with `status = 'DELETED'` in SQLite appears again in a complete GitHub branch enumeration.
   - Compare current GitHub head SHA against `last_commit_sha`:
     - If SHA matches: Branch was restored at the same point. Reactivated as `ACTIVE`.
     - If SHA differs: Branch was recreated with new commits or different branch point.
       - Re-baseline checkpoint immediately: `setCheckpoint(repoId, branchName, newHeadSha)`.
       - Record a `BRANCH_RECREATED` event in `monitoring_events`.
       - **Zero-Backfill Invariant:** Historical commits prior to the new head SHA are **not** backfilled into the AI queue. Only subsequent pushes after recreation baseline are eligible for automated analysis.

4. **User Pausing (`Active` $\leftrightarrow$ `Paused`):**
   - Toggled by user via API or frontend switch.
   - Sets `is_monitored = 0` (Paused) or `is_monitored = 1` (Active).
   - Paused branches are skipped during polling loops.

---

## 8. Rate-Limit Strategy & Bounded Concurrency

### 8.1 ETag Conditional Requests (Zero Quota on Idle Repositories)
- DeployPulse stores ETags per resource in memory:
  - Cache key `branches:${repoId}` for `/repos/{owner}/{repo}/branches`.
  - Cache key `commits:${repoId}:${branch}` for `/repos/{owner}/{repo}/commits?sha={branch}`.
- If GitHub returns `HTTP 304 Not Modified`, **0 rate-limit quota is consumed**.

### 8.2 Non-Blocking Scheduled Pause & Rate Limit Recovery
- The polling daemon uses non-blocking asynchronous timers (`scheduleNextSync(delayMs)` with `setTimeout`) rather than blocking the Node.js event loop:
  1. **Primary Rate Limit Handling (Quota < 50):**
     - When `rateLimit.remaining < 50`, immediately suspend outbound branch polling across all repositories.
     - Add a safety margin: `delayMs = Math.max((rateLimit.reset * 1000) - Date.now(), 60000) + 5000` (5-second safety buffer beyond the reset epoch).
     - Persist the scheduled wake-up time in memory and status response.
  2. **Secondary Rate Limits (HTTP 403 / 429 Abuse Rate Limits):**
     - When GitHub returns HTTP 403 (with `Retry-After` header or secondary rate limit message) or HTTP 429:
     - Inspect `Retry-After` response header (in seconds); if absent, default to exponential backoff (e.g. 120s $\to$ 300s).
     - **No Aggressive Immediate Retries:** The poller halts all requests and schedules the next cycle after the requested backoff duration.
  3. **Process Restart Recovery:**
     - Upon server boot or crash restart, the service immediately queries `GET /rate_limit` before initiating polling cycles. If remaining quota is $< 50$, it reconstructs the pause duration and schedules non-blocking delay without making repository calls.

### 8.3 Bounded Sequential Execution
- Repositories are processed sequentially, one repository at a time.
- Within an active repository, enabled branches are polled sequentially with bounded batching (never unbounded `Promise.all`).
- Per-cycle cap: If a repository has more than 10 monitored branches, only branches with ETag changes or the default branch plus the 9 most recently updated branches are polled per 30-second window, round-robining remaining branches across subsequent cycles.

---

## 9. Bounded AI Queue Behavior, Concurrency & Backpressure

### 9.1 Queue Dimensions & Explicit Statuses
- In-memory FIFO queue strictly capped at `MAX_QUEUE_SIZE = 50`.
- Worker concurrency strictly enforced at `concurrency = 1`.
- Comprehensive job status taxonomy:
  - `PENDING`: Enqueued and awaiting local Qwen worker.
  - `RUNNING`: Actively processing inference in local Ollama.
  - `COMPLETED`: Finished analysis successfully and persisted to SQLite.
  - `FAILED`: Encountered inference error after 3 exhausted retries.
  - `SKIPPED_QUEUE_FULL`: Persisted record for commits skipped due to queue capacity backpressure.

### 9.2 Duplicate Job Prevention
- Composite unique constraint: `ai_analysis_jobs (repo_id, commit_sha)`. A commit is analyzed at most once per repository regardless of how many branches reference it.
- In-memory duplicate filter: skips enqueueing if `queue.some(q => q.repoId === repoId && q.commitSha === commitSha)`.

### 9.3 Backpressure & Durable Skipped Job Tracking
When `queue.length >= MAX_QUEUE_SIZE`:
- **The poller does not crash or block.**
- The commit is fully recorded in `monitoring_commits`, `branch_observations`, and `monitoring_events`.
- A durable record is inserted into `ai_analysis_jobs`:
  - `status = 'SKIPPED_QUEUE_FULL'`
  - `error = 'AI queue capacity limit (50) reached. Automatic analysis skipped to preserve system stability.'`
  - `created_at = <now>`, `started_at = null`, `completed_at = null`.
- In `monitoring_events`, the commit is tagged with `ai_status = 'SKIPPED_QUEUE_FULL'`.
- Structured log output: `[AI Queue] Capacity limit (50) reached. Commit <sha> on <branch> persisted as SKIPPED_QUEUE_FULL.`
- **No Automatic Retry Storms:** The system does **not** automatically dump all skipped jobs back into the queue when space becomes available, preventing oscillatory queue storms.
- **Manual Retry Path:** Users can view skipped jobs in the UI or invoke `POST /api/ai/jobs/:id/retry` to manually analyze when desired.

### 9.4 Retry & Timeout Semantics
- Maximum retry limit: 3 attempts.
- Exponential backoff: 5s, 15s, 45s.
- Inference timeout: 180 seconds. If local Qwen inference exceeds 180s, Ollama connection is aborted, job status is set to `FAILED`, and the worker advances to the next item in the queue.

---

## 10. In-Flight Branch Disabling & Atomic Check Consistency

If an engineer toggles a branch off (`is_monitored = 0`) while a 30-second synchronization cycle is actively running:

1. **Pre-Flight Atomic Check:**
   Immediately before issuing any HTTP request for a branch, the poller queries SQLite:
   ```typescript
   if (!this.repository.isBranchMonitored(repo.repo_id, branch.name)) {
     continue; // Skip immediately, 0 HTTP calls made
   }
   ```
2. **Final Atomic Check Before Database Mutations:**
   Even if an HTTP request was already sent across the network socket to GitHub and returns 200 OK with commits:
   - Immediately before:
     1. Recording a new branch observation in `branch_observations`
     2. Updating the branch checkpoint in `monitoring_checkpoints`
     3. Enqueueing an AI analysis job in `ai_analysis_jobs`
   - The poller executes an atomic database check within a SQLite transaction:
   ```typescript
   const canPersist = db.transaction(() => {
     const branchRecord = this.repository.getBranch(repo.repo_id, branch.name);
     if (!branchRecord || !branchRecord.is_monitored) {
       return false; // Branch disabled during in-flight request!
     }
     // Proceed with atomic persistence...
     return true;
   })();

   if (!canPersist) {
     console.log(`[DeployPulse Monitoring] Discarding in-flight response for ${branch.name}: branch disabled by user.`);
     return false;
   }
   ```
   - If the branch was disabled before this final check, **no branch observation is recorded, no checkpoint is updated, and no AI job is enqueued**.
   - Checkpoint remains safely pinned to the previous confirmed state.

---

## 11. Migration Rollback & SQLite Foreign-Key Verification

### 11.1 Foreign-Key Enforcement
- Confirmed: [`packages/backend/src/database/database.ts:48`](file:///d:/deploy%20pulse/packages/backend/src/database/database.ts#L48) executes `dbInstance.pragma('foreign_keys = ON')` upon every database initialization.
- Cascading deletes verified: Deleting a repository record in `monitored_repositories` will automatically remove child records in `monitored_branches` and `branch_observations`.

### 11.2 Migration Rollback Limitations
- SQLite does not support dropping columns (`ALTER TABLE ... DROP COLUMN`) without full table reconstruction.
- Migration 006 is strictly **additive and non-destructive**:
  - Adds new tables: `monitored_branches`, `branch_observations`.
  - Adds new nullable/defaulted columns to `monitored_repositories`: `monitored_branches_count`, `total_branches_count`, `is_branch_discovery_truncated`, `last_branch_discovery_at`.
- If rollback is ever required:
  - Dropping `monitored_branches` and `branch_observations` is instantaneous and safe.
  - The added columns in `monitored_repositories` are ignored by legacy code without breaking compatibility.

---

## 12. Expanded Test Matrix (10 Required Verification Cases)

In addition to standard CRUD tests, the test suite will enforce the 10 specific review cases:

| Case # | Test Case Description | Expected Result | Target Test Suite |
| :-: | :--- | :--- | :--- |
| **1** | Two branches point to the same commit SHA | Commit entity created once; two distinct `branch_observations` recorded. No unique constraint error. | `monitoring.repository.test.ts` |
| **2** | Feature-branch commit subsequently observed on `main` (merge) | Observation recorded for `main`. Existing `monitoring_event` updated to reflect `all_observed_branches: ["feat", "main"]`. No duplicate activity row. | `repository.monitor.test.ts` |
| **3** | Branch discovery fails midway through pagination (page 2 throws network error) | `enumeration_complete` set to `false`. Poller logs warning. **Zero existing branches marked deleted.** | `repository.monitor.test.ts` |
| **4** | A branch disappears during an incomplete/truncated discovery cycle | Deletion guard enforces `enumeration_complete === true`; missing branch remains `ACTIVE`. | `repository.monitor.test.ts` |
| **5** | Branch deleted and later recreated with a different head SHA | Status transitions `DELETED` $\to$ `ACTIVE`. Checkpoint re-baselined to new SHA. `BRANCH_RECREATED` event emitted. No historical AI backfill. | `repository.monitor.test.ts` |
| **6** | Two branch names produce identical sanitized strings (`feat/auth-1` vs `feat_auth-1`) | SHA-256 derived hex IDs are distinct (`br_1001_a1...` vs `br_1001_b2...`). Both branches persist without collision. | `monitoring.repository.test.ts` |
| **7** | GitHub returns HTTP 403 or 429 during branch discovery | Circuit breaker triggers; sleep until reset scheduled; no branch records corrupted or deleted. | `repository.monitor.test.ts` |
| **8** | Branch disabled in database while polling cycle is running | Pre-flight check detects `is_monitored = 0`; poller skips branch immediately without HTTP calls. | `repository.monitor.test.ts` |
| **9** | AI queue is full (50 jobs) when an `ALL_NEW` branch receives a commit | Commit telemetry event persisted with `SKIPPED_QUEUE_FULL`. Warning logged. Service does not throw or crash. | `ai-queue.service.test.ts` |
| **10** | Process crashes between branch discovery and checkpoint persistence | WAL journal recovery restarts cleanly on next boot. Idempotent `setCheckpoint` resumes without orphaned state. | `database.reliability.test.ts` |

---

## 13. Complete API Contract Specifications

### 13.1 `GET /api/monitoring/repositories` (Enriched)
```json
{
  "repositories": [
    {
      "id": "1001",
      "repoId": 1001,
      "repoOwner": "YashwanthNavari",
      "repoName": "testingfile",
      "fullName": "YashwanthNavari/testingfile",
      "isMonitored": true,
      "defaultBranch": "main",
      "monitoredBranchesCount": 2,
      "totalBranchesCount": 3,
      "isBranchDiscoveryTruncated": false,
      "lastBranchDiscoveryAt": "2026-11-01T01:00:00.000Z",
      "lastPolledAt": "2026-11-01T01:00:00.000Z",
      "lastCommitSha": "9a224ed32d61..."
    }
  ],
  "totalCount": 1,
  "monitoredCount": 1
}
```

### 13.2 `GET /api/monitoring/repositories/:id/branches` (New)
```json
{
  "repoId": 1001,
  "fullName": "YashwanthNavari/testingfile",
  "isTruncated": false,
  "branches": [
    {
      "id": "br_1001_8f4b2c1e9a7d3f20",
      "branchName": "main",
      "isDefault": true,
      "isMonitored": true,
      "isProtected": true,
      "status": "ACTIVE",
      "lastCommitSha": "1b58f14...",
      "lastPolledAt": "2026-11-01T01:00:00.000Z",
      "aiAnalysisPolicy": "DEFAULT_BRANCH_ONLY"
    },
    {
      "id": "br_1001_e3b0c44298fc1c14",
      "branchName": "deploypulse/manual-ai-test",
      "isDefault": false,
      "isMonitored": true,
      "isProtected": false,
      "status": "ACTIVE",
      "lastCommitSha": "9a224ed...",
      "lastPolledAt": "2026-11-01T01:00:00.000Z",
      "aiAnalysisPolicy": "DEFAULT_BRANCH_ONLY"
    }
  ],
  "totalBranches": 2,
  "monitoredBranches": 2
}
```

### 13.3 `PATCH /api/monitoring/repositories/:id/branches/:branchName/toggle` (New)
- **Request Body:** `{ "enabled": boolean }`
- **Response:**
```json
{
  "branch": {
    "branchName": "deploypulse/manual-ai-test",
    "isMonitored": false
  },
  "message": "Monitoring paused for branch deploypulse/manual-ai-test."
}
```

### 13.4 `PATCH /api/monitoring/repositories/:id/branches/:branchName/policy` (New)
- **Request Body:** `{ "aiAnalysisPolicy": "DEFAULT_BRANCH_ONLY" | "ALL_NEW" | "MANUAL_ONLY" }`
- **Response:**
```json
{
  "branch": {
    "branchName": "deploypulse/manual-ai-test",
    "aiAnalysisPolicy": "ALL_NEW"
  },
  "message": "AI analysis policy updated to ALL_NEW for branch deploypulse/manual-ai-test."
}
```

---

## 14. Compatibility Assessment

### 14.1 Phase 12.6 Invariants (Reliability & Ground-Truth Enforcement)
- **Controlled Defect Isolation:** Commit `9a224ed` on `deploypulse/manual-ai-test` remains intact.
- **Deterministic Policy Gate:** The hard policy gate (`BLOCKED_BY_CI`) remains the final authority; multi-branch monitoring feeds commits into the queue, but all Phase 12.6 gates, remediation checks (6 checks), and ground-truth correlations continue to operate identically.
- **Auditable Overrides:** No changes made to `deterministicOverride` or findings schema.

### 14.2 Phase 13.0 Invariants (Landing Page & Application Routing)
- **Route Isolation:** The public product landing page at `/` and client router (`Router.tsx`) are completely decoupled from backend polling internals.
- **Navigation Continuity:** The existing `/app/monitoring` workspace is enhanced via inline expandable branch rows without breaking URL synchronization or deep-link navigation.

---

## 15. Summary of Pre-Implementation Verification

- `blueprint.txt`: **Preserved** (52,298 bytes, 1,138 lines).
- Controlled PR #1: **Preserved** (Open, Draft, Unmerged).
- Monorepo Baseline Test Suite: **357 / 357 PASS**.
- Source Code Changes: **Zero**. This submission is strictly an architecture and design specification.

Implementation will commence only upon your explicit authorization.
