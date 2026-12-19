# DeployPulse — Commit Analysis Lifecycle Pipeline

Every commit analyzed by DeployPulse progresses through a strict, transparent 6-stage lifecycle:

```
[1. DETECTED]
      │
      ▼
[2. ANALYZING]
      │
      ▼
[3. REVIEWED]
      │
      ▼
[4. CI VERIFIED]
      │
      ▼
[5. DEPLOYMENT VERIFIED]
      │
      ▼
[6. FINAL ASSESSMENT]
```

---

## The 6 Lifecycle Stages

### Stage 1: `DETECTED`
- **Trigger:** Either the continuous 30-second GitHub poller detects a new commit on a monitored repository, or a user submits a manual review request via the UI or API (`POST /api/ai/commits/:owner/:repo/:sha/analyze`).
- **Action:** A background job record (`ai_analysis_jobs`) is created in status `PENDING`.
- **Deduplication:** If an analysis already exists for `(repo_id, commit_sha)`, redundant inference is skipped unless `forceRefresh=true` is requested.

### Stage 2: `ANALYZING`
- **Action:** The single-concurrency worker (`AiQueueService`) picks up the pending job:
  1. Retrieves commit details, author, message, parent SHA, and file patches from GitHub API (`GET /repos/:owner/:repo/commits/:sha`).
  2. Queries SQLite for existing deterministic 47-rule runner log diagnostics for that commit.
  3. Queries GitHub Actions API for associated workflow runs (`GET /repos/:owner/:repo/actions/runs?head_sha=:sha`).
  4. Runs `AiSanitizer` to redact secrets and enforce byte budgets.
  5. Formats the strict JSON prompt and sends to local Ollama (`qwen2.5-coder:3b`).

### Stage 3: `REVIEWED`
- **Action:** Ollama completes inference.
- **Validation:** `AiSchemaValidator` parses and normalizes the JSON structure:
  - Commit summary (`title`, `description`, `changeType`).
  - Functional impact areas (`BREAKING`, `MODIFIED`, `ADDED`, `REMOVED`).
  - Code findings with line numbers, verbatim code evidence, why it matters, actionable recommendation, and suggested patch.
  - Architecture review and scalability concerns.
- **Persistence:** Record is stored in `ai_commit_analyses` and individual findings in `ai_findings`.

### Stage 4: `CI_VERIFIED`
- **Action:** Correlates GitHub Actions workflow status with the commit:
  - If all CI jobs pass: `ciStatus = 'SUCCESS'`.
  - If any CI job fails: `ciStatus = 'FAILURE'`, extracts runner log failure diagnoses from the 47-rule engine, and highlights root causes.
  - If no workflow is defined on GitHub: `ciStatus = 'NO_WORKFLOW'`.

### Stage 5: `DEPLOYMENT_VERIFIED`
- **Principle of Non-Hallucination:** DeployPulse tracks real deployment status.
- **Truth Guarantee:** When no production deployment environment is configured in GitHub for the target repository, DeployPulse records:
  - `deploymentStatus = 'UNKNOWN_OR_NOT_CONFIGURED'`
  - `deploymentDetails = 'DEPLOYMENT STATUS UNKNOWN / NOT CONFIGURED: No active GitHub Deployment or target release environment registered for this commit.'`
  - Zero invented or simulated deployment states.

### Stage 6: `FINAL_ASSESSMENT`
- **Action:** Synthesizes code review findings, CI test outcomes, and deployment configuration into a definitive decision:
  - `READY_TO_SHIP`: Code review is clean and CI is green.
  - `REVIEW_REQUIRED`: Minor findings or warnings identified.
  - `CHANGES_REQUESTED`: Critical or High findings identified; requires patch before merging.
  - `BLOCKED_BY_FAILURE`: CI pipeline failed with log evidence.

