# Phase 13.1 Step 1 — Database & Repository Layer Final Audit Report

**Audit Date:** 2026-11-01  
**Status:** Audit Complete — All Findings Resolved & Verified  
**Monorepo Test Suite:** **370 / 370 Passing (100%)**  
**Build Status:** Clean compilation across all three packages (`@deploypulse/shared`, `@deploypulse/backend`, `@deploypulse/frontend`)  

---

## 1. Commit Identity Architecture

### A. Context & Investigation
The Phase 13.1 Architecture Proposal originally outlined a tripartite schema:
`monitoring_commits` $\to$ `branch_observations` $\to$ `monitoring_events`

During Step 1 implementation, `monitoring_events` was retained as the canonical commit entity, supplemented by `branch_observations` for branch reachability.

### B. Final Commit Identity Model
The final data model employs a streamlined, normalized two-tier architecture:

```
+-----------------------------------------------------------+
|               monitored_repositories                      |
| (repo_id [PK], repo_owner, repo_name, default_branch, ...) |
+-----------------------------+-----------------------------+
                              |
       +----------------------+----------------------+
       | 1:N (CASCADE)                               | 1:N (CASCADE)
+------v---------------------+                +------v---------------------+
|    monitored_branches      |                |    branch_observations     |
| (id [PK], repo_id [FK],    |                | (id [PK], repo_id [FK],    |
|  branch_name, status,      |                |  branch_name, commit_sha,  |
|  is_monitored, policy,     |                |  observed_at [IMMUTABLE],  |
|  last_commit_sha, ...)     |                |  is_head [0 or 1])         |
+----------------------------+                +--------------+-------------+
                                                             |
                                      Referential link       | (repo_id, commit_sha)
                                      via commit_sha         |
                                              +--------------v-------------+
                                              |     monitoring_events      |
                                              | (Canonical Commit Entity)  |
                                              | (id [PK], repo_id,         |
                                              |  commit_sha [UNIQUE],      |
                                              |  commit_message, author,   |
                                              |  initial_branch,           |
                                              |  all_observed_branches_json|
                                              |  ai_status, ...)           |
                                              +----------------------------+
```

### C. Justification & Architectural Trade-offs
1. **Deduplication Invariant Preserved**: `monitoring_events` enforces `CONSTRAINT uq_monitoring_events_commit UNIQUE (repo_id, commit_sha)`. It is impossible for the same commit to be inserted more than once in the same repository.
2. **Elimination of Redundant 1:1 Shadow Storage**: A separate `monitoring_commits` table would possess identical columns (`repo_id, commit_sha, commit_message, author_name, author_email, commit_timestamp, parent_sha, changed_files_count, additions, deletions, files_json`) and identical `UNIQUE(repo_id, commit_sha)` constraints. Maintaining both would duplicate 100% of commit metadata, require dual-write transactions, and introduce split-brain risks.
3. **Dual Role**: In DeployPulse, a commit IS a user-facing event. The `monitoring_events` table represents the canonical commit entity on the timeline, while `branch_observations` tracks its multi-branch reachability and head progression.
4. **Multi-Branch Reachability**: When commit `C1` is observed on `main` and then on `feature/login`, `monitoring_events` maintains a single record with `initial_branch = 'main'` and `all_observed_branches_json = '["main", "feature/login"]'`. `branch_observations` records two distinct rows.

---

## 2. Branch Observation Integrity & Head Advancement

### A. Head Advancement & Single Active Head
* **Issue Identified**: Previously, `recordBranchObservation` inserted with `is_head = 1` without demoting previous heads on that branch, allowing historical commits to retain `is_head = 1`.
* **Resolution Implemented**: In `MonitoringRepository.recordBranchObservation` and `advanceBranchHead`, head advancement runs atomically inside a database transaction:
  ```sql
  -- Demote previous head observations on this branch
  UPDATE branch_observations
  SET is_head = 0
  WHERE repo_id = ? AND branch_name = ? AND is_head = 1 AND commit_sha != ?;

  -- Insert new observation with is_head = 1, or update is_head if already known
  INSERT INTO branch_observations (id, repo_id, branch_name, commit_sha, observed_at, is_head)
  VALUES (?, ?, ?, ?, ?, 1)
  ON CONFLICT(repo_id, branch_name, commit_sha) DO UPDATE SET is_head = 1;
  ```
* **Invariant Enforced**: Exactly one observation per active `(repo_id, branch_name)` has `is_head = 1` at any time.

### B. Immutability of Observation Timestamps
* When an observation is re-recorded or updated to become the branch head, `observed_at` is **never updated**. The initial observation timestamp is permanent and immutable.

### C. Branch Deletion vs Observation Retention
* `branch_observations` has a foreign key to `monitored_repositories(repo_id) ON DELETE CASCADE`, but **intentionally no foreign key to `monitored_branches`**.
* When a branch is soft-deleted (`status = 'DELETED'`) or hard-deleted from `monitored_branches`, its historical branch observations remain completely preserved.

### D. Branch Recreation Lifecycle
* When a deleted branch is recreated with a new commit `C_new`, historical observations for previous commits (`C_old`, `is_head = 0`) are retained, while `C_new` is recorded with `is_head = 1` and `monitored_branches.status` transitions to `ACTIVE`.

### E. Monotonic Branch Aggregation
* `all_observed_branches_json` on `monitoring_events` only appends newly observed branches; existing branches are never overwritten or removed. In addition, `branch_observations` remains the queryable source of truth.

---

## 3. Database Referential Integrity

| Entity | Foreign Key | Cascade Behavior | Purpose / Rationale |
| :--- | :--- | :--- | :--- |
| `monitored_branches` | `repo_id` $\to$ `monitored_repositories(repo_id)` | `ON DELETE CASCADE` | Deleting a repository removes all child branches. |
| `branch_observations` | `repo_id` $\to$ `monitored_repositories(repo_id)` | `ON DELETE CASCADE` | Deleting a repository cleans up all telemetry. |
| `branch_observations` $\to$ `monitored_branches` | **None (Intentional)** | **No cascade** | Prevents branch lifecycle changes (deletes/renames) from destroying historical audit trails. |
| `monitoring_events` | `repo_id` $\to$ `monitored_repositories(repo_id)` | Managed in repo | Single deduplicated commit record per `(repo_id, commit_sha)`. |

* `PRAGMA foreign_keys = ON;` is executed on every database connection in `database.ts` and validated in unit tests.

---

## 4. Brand Identity & Asset Audit

1. **Production Build Verification**:
   All 11 brand assets are generated and verified in `packages/frontend/dist/`:
   * `favicon.ico` (4,248 bytes) — Multi-res (16x16, 32x32, 48x48) with 32-bit alpha transparency.
   * `favicon-16x16.png`, `favicon-32x32.png`, `favicon-48x48.png` (535 to 2,351 bytes).
   * `apple-touch-icon.png` (17,108 bytes).
   * `android-chrome-192x192.png` & `android-chrome-512x512.png` (18,767 and 86,043 bytes).
   * `logo-icon.png` (357,166 bytes) — Master transparent logo mark.
   * `logo-horizontal.png` & `logo-horizontal.jpg` (211,385 and 37,112 bytes).
   * `site.webmanifest` (524 bytes).
2. **PWA Scope Clarification**:
   * Updated `site.webmanifest` to set `"display": "browser"`. It provides mobile shortcut branding and theme colors (`#060a12`), without implying an offline PWA service worker.
3. **Social Metadata Scope**:
   * Open Graph and Twitter Card tags in `index.html` use root-relative `/logo-horizontal.png`.
   * Documentation added noting that public social preview crawlers require a public domain prefix once deployed. External social crawlers are not claimed to be verified.

---

## 5. Test Matrix & Verification Results

### Dedicated Audit Regression Tests in `monitoring.repository.test.ts`

| Test Name | Verified Invariant | Result |
| :--- | :--- | :--- |
| `Audit 1: updating/re-recording an existing branch observation preserves original observed_at timestamp` | Immutability of observation timestamp | **PASS** |
| `Audit 2: advancing a branch head sets previous head is_head = 0 and new head is_head = 1` | Exactly 1 head observation per branch | **PASS** |
| `Audit 3: deleting a branch does NOT delete its historical branch observations` | Historical audit trail survives soft & hard branch delete | **PASS** |
| `Audit 4: recreating a branch with a different head SHA preserves old observations and tracks new head` | Recreated branch lifecycle with new head | **PASS** |
| `Audit 5: multiple branch observations accumulate monotonically in all_observed_branches_json without data loss` | Multi-branch reachability aggregation | **PASS** |
| `Case 1: Same-Commit Multi-Branch Observation` | Single commit entity, 2 distinct branch observations | **PASS** |

### Complete Monorepo Test Suite
* **Backend**: 36 test files, **323 / 323 passing** (0 failures).
* **Frontend**: 9 test files, **47 / 47 passing** (0 failures).
* **Total Monorepo Tests**: **370 / 370 passing** (up from 357 baseline).

---

## 6. Mandatory Invariant Verification

| Invariant | Target Value | Measured Value | Status |
| :--- | :--- | :--- | :--- |
| `blueprint.txt` byte size | 52,298 bytes | 52,298 bytes | **Verified** |
| `blueprint.txt` git diff | 0 modifications | Unmodified from HEAD | **Verified** |
| PR #1 on `testingfile` | Draft, Open, Unmerged | Draft, Open, Unmerged | **Verified** |
| Commit `9a224ed` | CRC32 defect intact | Intact | **Verified** |
| Remote Git operations | 0 pushes / 0 mutations | 0 remote operations | **Verified** |

