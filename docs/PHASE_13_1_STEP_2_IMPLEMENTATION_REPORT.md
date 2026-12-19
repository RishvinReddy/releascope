# DeployPulse Phase 13.1 — Step 2 Implementation Report: Branch Discovery & Lifecycle Handling

**Status:** STEP 2 IMPLEMENTED & AUDITED  
**Milestone:** Phase 13.1 — Multi-Branch Monitoring  
**Target:** Multi-Branch Discovery, Bounded Pagination, Deletion Guard, Zero-Ingestion Baseline, Recreation State Machine, Toggle Safety, Rate-Limit Strategy, and AI Queue Backpressure  
**Test Status:** 385/385 Tests Passing Across Monorepo (338 Backend + 47 Frontend)  
**Compilation Status:** Clean Build across `@deploypulse/shared`, `@deploypulse/backend`, and `@deploypulse/frontend`  
**Mandatory Invariants:** `blueprint.txt` preserved at 52,298 bytes (0 diff); PR #1 untouched; 0 remote git mutations; Offline local Ollama only.

---

## 1. Executive Summary & Verification Matrix

Following the authorization of Step 2 (Branch Discovery and Lifecycle Handling), [`RepositoryMonitorService`](file:///d:/deploy%20pulse/packages/backend/src/services/monitoring/repository.monitor.service.ts) and [`AiQueueService`](file:///d:/deploy%20pulse/packages/backend/src/modules/ai/ai-queue.service.ts) were extended to support multi-branch continuous monitoring without regression to single-branch baselines.

The complete 17-case Step 2 test matrix was implemented in [`packages/backend/src/services/monitoring/repository.monitor.test.ts`](file:///d:/deploy%20pulse/packages/backend/src/services/monitoring/repository.monitor.test.ts) alongside the 2 legacy baseline tests (19 total tests in suite, all passing).

| # | Architecture Requirement | Implementation Mechanism | Test Verification | Status |
| :-: | :--- | :--- | :--- | :--- |
| **1** | Multi-Branch Discovery | `discoverRepositoryBranches()` queries `/repos/{owner}/{repo}/branches` | `Test 1` (default branch sorted first) | **PASS** |
| **2** | ETag Conditional Requests | Sends `If-None-Match` on branch & commit queries; handles HTTP 304 | `Test 2` (0 rate limit consumed on 304) | **PASS** |
| **3** | Bounded Pagination | Up to 5 pages (100 per page = 500 branches max) with truncation flag | `Test 3` (115 branches over 2 pages) | **PASS** |
| **4** | Deletion Guard (Truncation) | Missing branches are NEVER marked `DELETED` if enumeration was truncated | `Test 4` (500 branches hit cap, active preserved) | **PASS** |
| **5** | Deletion Guard (Network Err) | Missing branches are NEVER marked `DELETED` if pagination threw error | `Test 5` (ETIMEDOUT activates guard) | **PASS** |
| **6** | Zero-Ingestion Baseline | New branch seeds checkpoint & head observation with ZERO AI jobs | `Test 6` (AI queue not called on baseline) | **PASS** |
| **7** | Commit Detection & Head Adv | Subsequent commit creates event, updates checkpoint & advances head | `Test 7` (event created, head advanced, AI enqueued) | **PASS** |
| **8** | AI Policy: Default Only | `DEFAULT_BRANCH_ONLY` skips AI enqueue for non-default branch | `Test 8` (commit detected, AI enqueue skipped) | **PASS** |
| **9** | AI Policy: All New | `ALL_NEW` enqueues commits across default and non-default branches | `Test 9` (non-default commit enqueued for AI) | **PASS** |
| **10** | AI Policy: Manual Only | `MANUAL_ONLY` skips automatic AI enqueue on all branches | `Test 10` (commit detected, AI enqueue skipped) | **PASS** |
| **11** | Branch Deletion Lifecycle | Absent branches in full enumeration marked `DELETED`; history preserved | `Test 11` (status `DELETED`, observations kept) | **PASS** |
| **12** | Branch Recreation | Deleted branch returning with new head re-baselines with zero backfill | `Test 12` (`BRANCH_RECREATED` event, no AI backfill) | **PASS** |
| **13** | In-Flight Toggle Safety | Checks repo & branch enabled inside SQLite transaction; aborts if disabled | `Test 13` (aborted with `BRANCH_DISABLED`) | **PASS** |
| **14** | Concurrent Sync Safety | `isSyncing` flag guards against overlapping synchronization cycles | `Test 14` (second concurrent sync rejected) | **PASS** |
| **15** | Rate Limit Recovery | Pauses if remaining < 50; parses `Retry-After` header on 403/429 | `Test 15` (30s pause on 403, next sync rejected) | **PASS** |
| **16** | AI Queue Backpressure | Marks event `SKIPPED_QUEUE_FULL` when queue reaches capacity (50) | `Test 16` (event marked, no unhandled exception) | **PASS** |
| **17** | Restart Recovery | Reconstructs state from persistent SQLite checkpoints & observations | `Test 17` (clean resume across service restart) | **PASS** |

---

## 2. Core Technical Implementations

### 2.1 Bounded Branch Discovery & Conditional ETag Caching
In [`RepositoryMonitorService.discoverRepositoryBranches`](file:///d:/deploy%20pulse/packages/backend/src/services/monitoring/repository.monitor.service.ts#L278):
- **Conditional HTTP 304:** Stores ETag cache key `branches:${repo.repo_id}`. When GitHub returns `304 Not Modified` or `notModified: true`, the discovery cycle exits immediately with `notModified: true`, consuming 0 API quota.
- **Bounded Pagination:** Requests up to `MAX_BRANCH_PAGES = 5` (100 per page). If the 5th page returns 100 branches, pagination stops, setting `isTruncated = true` and updating `monitored_repositories.is_branch_discovery_truncated = 1`.

### 2.2 Strict Deletion Guard
In [`RepositoryMonitorService.discoverRepositoryBranches`](file:///d:/deploy%20pulse/packages/backend/src/services/monitoring/repository.monitor.service.ts#L418):
- Branch deletion in SQLite is guarded by three mandatory preconditions:
  ```typescript
  if (allPagesSucceeded && enumerationComplete && !isTruncated) {
    const activeNames = allBranches.map((b) => b.name);
    this.repository.markBranchesDeletedExcept(repo.repo_id, activeNames);
  } else {
    console.warn(`[DeployPulse Monitoring] Branch discovery incomplete. Deletion Guard active.`);
  }
  ```
- If network timeouts occur, or if discovery is truncated at 500 branches, missing branches remain `ACTIVE`.

### 2.3 Zero-Ingestion Baseline & Zero-Backfill Invariant
- **New Branch Discovery:** When a new branch is detected for the first time:
  ```typescript
  const existingCheckpoint = this.repository.getCheckpoint(repo.repo_id, b.name);
  if (!existingCheckpoint) {
    this.repository.setCheckpoint(repo.repo_id, b.name, b.commitSha);
    this.repository.recordBranchObservation({
      repoId: repo.repo_id,
      branchName: b.name,
      commitSha: b.commitSha,
      observedAt: now,
      isHead: true
    });
  }
  ```
  The current head SHA establishes the baseline. Zero historical commits are ingested into the AI queue.
- **Branch Recreation:** When a branch previously marked `DELETED` reappears on GitHub with a different head SHA:
  - Its checkpoint is updated to the new head SHA.
  - A `BRANCH_RECREATED` event is recorded in `monitoring_events`.
  - Zero historical commits prior to the new head SHA are backfilled into Ollama.

### 2.4 Atomic In-Flight Toggle Safety
In [`MonitoringRepository.atomicCommitObservationTransaction`](file:///d:/deploy%20pulse/packages/backend/src/database/repositories/monitoring.repository.ts#L880):
- Database writes occur inside a single ACID transaction (`db.transaction`).
- The transaction first checks whether `monitored_repositories` and `monitored_branches` have `is_monitored = 1` and `status = 'ACTIVE'`.
- If the user toggled the repository or branch to OFF while a GitHub HTTP request was in-flight, the transaction immediately aborts with `abortedReason: 'BRANCH_DISABLED'` and rolls back all writes.

### 2.5 AI Queue Backpressure & Policy Enforcement
- In [`AiQueueService`](file:///d:/deploy%20pulse/packages/backend/src/modules/ai/ai-queue.service.ts): Added `isQueueFull(): boolean` returning `true` when `queue.length >= 50`.
- In [`RepositoryMonitorService.pollBranch`](file:///d:/deploy%20pulse/packages/backend/src/services/monitoring/repository.monitor.service.ts#L670):
  - If `isQueueFull()` is true, the commit event is recorded with `ai_status = 'SKIPPED_QUEUE_FULL'`, preventing memory exhaustion and Ollama thread saturation.
  - AI policy evaluation strictly follows:
    - `DEFAULT_BRANCH_ONLY`: Enqueued only if `branch.is_default === 1`.
    - `ALL_NEW`: Enqueued for any active monitored branch.
    - `MANUAL_ONLY`: Never enqueued automatically.

### 2.6 Rate Limit Resilience & Recovery
- **Primary Limit (< 50 remaining):** Polling loop immediately breaks when `rateLimit.remaining < 50` and logs a circuit-breaker warning.
- **Secondary Limit (403/429):** Reads `retry-after` header in seconds, setting `rateLimitPausedUntil = Date.now() + retryMs`. Subsequent calls to `sync()` exit early returning `Paused for rate limit recovery`.

---

## 3. Test Suite & Verification Results

### 3.1 Step 2 Repository Monitor Test Suite
Executed [`packages/backend/src/services/monitoring/repository.monitor.test.ts`](file:///d:/deploy%20pulse/packages/backend/src/services/monitoring/repository.monitor.test.ts):
```
 ✓ src/services/monitoring/repository.monitor.test.ts (19 tests) 468ms
   ✓ performs discovery and detects new commit during sync
   ✓ skips event creation when checkpoint matches latest commit SHA
   ✓ Test 1: Discovery of multiple branches updates SQLite and sets default branch first
   ✓ Test 2: ETag 304 behavior on branch discovery consumes 0 quota and returns notModified
   ✓ Test 3: Pagination across multiple branch pages collects all branches
   ✓ Test 4: Truncated discovery protection (hits 5-page bound) activates Deletion Guard
   ✓ Test 5: Failed discovery protection activates Deletion Guard on network error
   ✓ Test 6: New-branch zero-ingestion baseline initializes checkpoint & observation without AI enqueue
   ✓ Test 7: Subsequent commit detection creates event, advances head, and enqueues AI
   ✓ Test 8: Default-branch-only AI policy: non-default branch skips AI enqueue
   ✓ Test 9: ALL_NEW policy enqueues commits on non-default branches
   ✓ Test 10: MANUAL_ONLY policy never enqueues commits automatically
   ✓ Test 11: Branch deletion marks missing branch DELETED and preserves observations
   ✓ Test 12: Branch recreation reactivates branch, records BRANCH_RECREATED event, no AI backfill
   ✓ Test 13: Branch disabled during polling aborts persistence atomically (toggle safety)
   ✓ Test 14: Concurrent polling protection prevents overlapping sync executions
   ✓ Test 15: GitHub rate-limit recovery handles primary circuit breaker and secondary 403 Retry-After pause
   ✓ Test 16: Queue-full behavior marks event SKIPPED_QUEUE_FULL without throwing
   ✓ Test 17: Restart recovery preserves branch checkpoints and observations across monitor service instances
```

### 3.2 Monorepo Test Summary
- **Backend Test Suite:** 36 test files, 338 tests passing.
- **Frontend Test Suite:** 9 test files, 47 tests passing.
- **Total Passing Tests:** 385/385 tests passing deterministically.

### 3.3 Monorepo Production Build Summary
- `@deploypulse/shared`: `tsc` compiled with 0 errors.
- `@deploypulse/backend`: `tsc` compiled with 0 errors.
- `@deploypulse/frontend`: `tsc && vite build` compiled with 0 errors (`dist/assets/index-pXNJTgtU.js` 514.59 kB).

---

## 4. Invariant Audit & Safety Check

1. **`blueprint.txt`:** Strictly verified at **52,298 bytes** and **1,139 lines**, with zero modifications (`git status --porcelain blueprint.txt` is empty).
2. **Pull Request #1:** PR #1 on `YashwanthNavari/testingfile` remains open, draft, and completely untouched.
3. **Remote Git Operations:** Exactly 0 git push, 0 git branch creations/deletions on remote.
4. **Local LLM Isolation:** Zero cloud LLM egress; local Ollama `qwen2.5-coder:3b` at `127.0.0.1:11434` only.
5. **Phase Scope Boundary:** Frontend branch selector and management controls (Step 4/5) have not been touched, pending formal Step 2 review.

