# DeployPulse — Real GitHub Account Integration Architecture

**Document Version:** 1.0.0  
**Phase:** Phase 11 — Real GitHub Account Integration and Continuous CI/CD Monitoring  
**Target Account:** `YashwanthNavari`  
**Authentication Type:** Fine-grained Personal Access Token (Read-Only)  
**Date:** October 31, 2026  
**Status:** In Progress (Phase 11A Active)  

---

## 1. Overview & Objectives

DeployPulse is evolving from an unauthenticated public repository explorer into an authenticated, real-time CI/CD monitoring and diagnostic system for the GitHub account **`YashwanthNavari`**.

The objective is to provide genuine, explainable diagnostics grounded exclusively in real GitHub telemetry:
- Real repository discovery across all accessible repositories.
- Real commit detection and changed file retrieval.
- Real CI/CD workflow and job execution tracking.
- Real job-log streaming, normalization, and multi-pattern credential scrubbing.
- Failure diagnosis powered by the existing 47-rule analyzer without simulated data.
- Grounded, repository-aware code fix suggestions with unified diffs.

---

## 2. Existing Architecture & Baseline Inspection

DeployPulse already features an enterprise-grade modular architecture across `packages/shared`, `packages/backend`, and `packages/frontend`:

### 2.1 GitHub REST API Client (`GitHubClient`)
- **Location:** `packages/backend/src/services/github/github.client.ts`
- **SSRF Prevention:** Enforces strict path-relative calls to `https://api.github.com`. Outbound URLs to arbitrary hostnames are blocked.
- **Telemetry Extraction:** Automatically captures rate-limit quota headers (`x-ratelimit-remaining`, `x-ratelimit-limit`, `x-ratelimit-reset`).
- **Error Hierarchy:** Strongly typed error classes (`GitHubNotFoundError`, `GitHubRateLimitError`, `GitHubAuthError`, `GitHubTimeoutError`, `GitHubNetworkError`).

### 2.2 Streaming Log Preprocessing Pipeline (`LogProcessor`)
- **Location:** `packages/backend/src/services/logs/`
- **Ownership Verification:** Confirms repository, workflow run, and job ownership before initiating log downloads.
- **Redirect Security:** Handles 302 redirects with manual following (`redirect: 'manual'`). Whitelists approved GitHub asset storage suffixes (`github.com`, `actions.githubusercontent.com`, `blob.core.windows.net`, `amazonaws.com`).
- **Credential Stripping:** Strips `Authorization` headers when redirecting to third-party storage hosts (Azure/AWS).
- **DoS Protection:** Enforces a strict 10 MB streaming ceiling with immediate stream cancellation (`reader.cancel()`).
- **Normalizer & Redactor:** Removes ANSI escape sequences, normalizes CRLF/CR to LF, and scrubs private keys, GitHub tokens, AWS keys, database URLs, bearer tokens, and sensitive passwords using multi-pattern regular expressions before log inspection.

### 2.3 Failure Analysis Engine (`AnalyzerEngine`)
- **Location:** `packages/backend/src/services/analyzer/`
- **Rule Coverage:** 47 deterministic diagnostic rules across 10 categories (`DEPENDENCY_ERROR`, `BUILD_OR_COMPILATION`, `TEST_FAILURE`, `LINT_OR_FORMATTING`, `DOCKER_BUILD`, `MISSING_CONFIGURATION`, `PERMISSION_OR_AUTH`, `NETWORK_OR_TIMEOUT`, `RESOURCE_LIMIT`, `UNKNOWN`).
- **Scoring:** Specificity-weighted rule scoring with ambiguity boundary detection (20% margin) and non-destructive investigative recommendations.

### 2.4 SQLite Persistence (`AnalysisRepository`)
- **Location:** `packages/backend/src/database/`
- **Storage:** `better-sqlite3` in Write-Ahead Logging (WAL) mode with busy timeout handling, atomic transactions, and parameterized SQL queries.

---

## 3. Resolution of the Live Job-Log Retrieval Limitation (Phase 4 -> Phase 11)

In Phase 4, live GitHub job-log retrieval returned HTTP 403 Forbidden because public unauthenticated calls to `/actions/jobs/:jobId/logs` on private or protected workflow archives require explicit Actions read authorization.

### Live PAT Verification Findings
Using the fine-grained Personal Access Token configured for `YashwanthNavari`:
1. Authenticated `GET /user` returns HTTP 200 with identity `YashwanthNavari` (ID `131976690`, 30 public repositories).
2. Authenticated `GET /user/repos` returns all owned and collaborator repositories with granular permission flags (`admin`, `push`, `pull`).
3. Testing real completed failed runs (e.g. `YashwanthNavari/SupportSphere-AI` run `32047863671`, job `95439830950`):
   - `GET /repos/YashwanthNavari/SupportSphere-AI/actions/jobs/95439830950/logs` returned **HTTP 302 Redirect** with a signed Azure Blob Storage URL.
   - Fetching the signed URL (with stripped authorization headers per security policy) returned **HTTP 200 OK with 96,247 bytes of genuine console logs**.
4. **Conclusion:** The previous HTTP 403 limitation is resolved for all repositories accessible to the configured PAT.

---

## 4. Strict Security Invariants

1. **Backend-Only Token Isolation:** `GITHUB_TOKEN` is consumed exclusively inside `packages/backend/src/`. It is never transmitted to React, never present in API responses, and never logged in console outputs.
2. **Local Environment Protection:** `.env` is strictly gitignored (`.gitignore:13:.env`). `.env.example` contains only placeholder values.
3. **Read-Only Scope:** The fine-grained token has read-only access. DeployPulse will never create commits, push code, modify repository files, or trigger unauthorized workflow reruns.
4. **Data Minimization in SQLite:** Raw job logs and temporary signed SAS URLs are never stored in SQLite. Only bounded, sanitized evidence snippets (max 10 lines) with redacted credentials are saved.
