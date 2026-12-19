# DeployPulse — System Architecture

**Document Version:** 1.4  
**Status:** Phase 8 Completed (Docker and Continuous Integration)  
**Author:** DeployPulse Engineering Team  

---

## 1. Architectural Overview

DeployPulse is structured as an end-to-end, modular monorepo system divided into three clear tiers:
1. **Shared Contract Tier (`@deploypulse/shared`):** Canonical TypeScript interfaces, enums, error models, and API responses.
2. **Backend API Tier (`@deploypulse/backend`):** Express + TypeScript service managing input validation, security controls, upstream GitHub client operations, and future log analysis and persistence.
3. **Frontend Client Tier (`@deploypulse/frontend`):** React 18 + Vite dashboard with developer operations theme tokens.

---

## 2. GitHub REST API Integration Architecture

```text
[ Browser / Client ]
        |
        | GET /api/repos/:owner/:repo/runs?conclusion=failure
        v
+--------------------------------------------------------------------+
| Express Router (repositories.router.ts)                            |
| - Extracts path parameters (:owner, :repo)                         |
| - Extracts query parameters (?page, ?perPage, ?conclusion, ?branch)|
+---------------------------------+----------------------------------+
                                  |
                                  v
+--------------------------------------------------------------------+
| Validation Layer (github.validation.ts)                            |
| - Regex validation: /^[a-zA-Z0-9_.-]+$/ (length <= 100)            |
| - Safe integer validation for page, perPage (1..100), runId        |
| - Throws GitHubValidationError (400 INVALID_PARAMETER) on failure  |
+---------------------------------+----------------------------------+
                                  |
                                  v
+--------------------------------------------------------------------+
| Domain Service (github.workflow.service.ts)                        |
| - Prepares upstream endpoint & query parameters                    |
| - Orchestrates outbound call via GitHubClient                      |
| - Normalizes raw response into stable WorkflowRun[] contract       |
| - Calculates durations, formats commit messages, total pages       |
+---------------------------------+----------------------------------+
                                  |
                                  v
+--------------------------------------------------------------------+
| GitHub HTTP Client (github.client.ts)                              |
| - Upstream constraint: strictly https://api.github.com             |
| - Enforces standard headers (User-Agent, API Version 2022-11-28)   |
| - Attaches optional env Bearer token securely                      |
| - 10,000ms AbortSignal timeout management                          |
| - Rate limit inspection (x-ratelimit-remaining, x-ratelimit-reset) |
| - Maps status codes to typed errors (404, 429/403, 401, 502, 504)  |
+---------------------------------+----------------------------------+
                                  |
                                  v
                    [ https://api.github.com ]
```

---

## 3. Error Handling Architecture

All internal errors inherit from `AppError` and `GitHubApiError`, ensuring centralized error interception and standard response envelopes:

```text
               AppError (statusCode, code, details)
                  |
                  +--- GitHubApiError (code: GITHUB_API_ERROR, status: 502)
                          |
                          +--- GitHubValidationError (status: 400, code: INVALID_PARAMETER)
                          +--- GitHubNotFoundError (status: 404, code: RESOURCE_NOT_FOUND)
                          +--- GitHubRateLimitError (status: 429, code: RATE_LIMIT_EXCEEDED)
                          +--- GitHubAuthError (status: 401, code: GITHUB_AUTH_FAILED)
                          +--- GitHubTimeoutError (status: 504, code: UPSTREAM_TIMEOUT)
                          +--- GitHubNetworkError (status: 502, code: UPSTREAM_NETWORK_ERROR)
```

The Express `errorHandler` translates any subclass of `AppError` into a structured JSON envelope:
```json
{
  "error": {
    "code": "RATE_LIMIT_EXCEEDED",
    "message": "GitHub API rate limit exceeded. Reset expected at 2026-10-30T13:30:00.000Z.",
    "details": {
      "resetEpochSeconds": 1700000000,
      "limit": 60
    },
    "timestamp": "2026-10-30T12:58:00.000Z"
  }
}
```

---

## 4. Rate-Limit Strategy

1. **Header Tracking:** Every response from GitHub includes rate-limit tracking headers. The `GitHubClient` extracts:
   - `x-ratelimit-limit`: Total hourly quota.
   - `x-ratelimit-remaining`: Remaining calls in the current window.
   - `x-ratelimit-reset`: Unix epoch timestamp of window refresh.
   - `x-ratelimit-used`: Quota consumed.
2. **Quota Propagation:** The API forwards the current rate-limit posture to the client in `RepoDetailsResponse`, `PaginatedRunsResponse`, and `JobsResponse`, enabling UI indicators.
3. **Exhaustion Guard:** When HTTP 429 or HTTP 403 (with `x-ratelimit-remaining == 0`) is received, `GitHubRateLimitError` is raised immediately with the reset timestamp, avoiding repeated failing retries.
4. **Token Elevation:** When `GITHUB_TOKEN` is supplied in backend environment configuration, the quota rises from 60 to 5,000 requests per hour.

---

## 5. Security Architecture

1. **SSRF Prevention:** The GitHub client explicitly validates that requested endpoints do not contain URI schemes (`http://` or `https://`). Requests are strictly formed against `https://api.github.com`.
2. **Token Secrecy:** The `GITHUB_TOKEN` is loaded solely on the server side into `config.githubToken`. It is never included in serialized client responses, frontend bundle assets, or error messages.
3. **Least Privilege Input Parsing:** Strict regular expression patterns enforce safe alphanumeric identifiers on path parameters, and query parameters are strictly bounded (e.g. `perPage` maximum 100).
4. **Helmet Security Headers:** The Express instance applies Content Security Policy, frameguard, and referrer policy protection.

---

## 6. Log Preprocessing Pipeline Architecture (Phase 4)

```text
GitHub Actions API (GET /actions/jobs/:jobId/logs)
      |
      | HTTP 302 Redirect
      v
+--------------------------------------------------------------------+
| Log Downloader (log.downloader.ts)                                 |
| - Validates redirect URL hostname against allowed GitHub suffixes   |
| - Strips GitHub Authorization header before storage download       |
| - 10 MB ReadableStream byte counter with early stream cancellation |
| - Never stores or logs temporary signed URLs                       |
+---------------------------------+----------------------------------+
                                  |
                                  v
+--------------------------------------------------------------------+
| Log Normalizer (log.normalizer.ts)                                 |
| - Strips ANSI color and cursor control sequences                   |
| - Normalizes CRLF and CR to LF line endings                        |
| - Strips non-printable control characters (\x00-\x1F except \t,\n) |
| - Preserves stack traces, file paths, line numbers, and timestamps |
+---------------------------------+----------------------------------+
                                  |
                                  v
+--------------------------------------------------------------------+
| Multi-Pattern Secret Redactor (log.redactor.ts)                    |
| - Redacts PATs, Actions tokens, AWS keys, passwords, database URLs |
| - Replaces with explicit placeholders ([REDACTED_...])             |
+---------------------------------+----------------------------------+
                                  |
                                  v
              Sanitized ProcessedJobLog Data Contract
```

---

## 7. Intelligent Failure-Analysis Engine Architecture (Phase 5)

```text
              Sanitized ProcessedJobLog Data Contract
                                  |
                                  v
+--------------------------------------------------------------------+
| Analyzer Engine (analyzer.engine.ts)                               |
| 1. Evaluates 47 modular rules across 10 distinct failure categories|
| 2. Computes specificity-weighted category scores (analyzer.scoring)|
| 3. Detects competing category signals and ambiguity margins        |
| 4. Extracts and deduplicates supporting evidence lines             |
| 5. Generates deterministic 4-part failure summary (what failed,    |
|    evidence, why category was selected, uncertainty boundary)     |
| 6. Assembles category-specific investigative recommendations       |
+---------------------------------+----------------------------------+
                                  |
                                  v
                Typed AnalysisResult Diagnostic Record
```

---

## 8. SQLite Persistence & Analysis History Architecture (Phase 6)

```text
GitHub Actions Failed Job
      |
      v
LogProcessor (Streaming download, normalization, secret redaction)
      |
      v
Sanitized ProcessedJobLog Contract
      |
      v
Analyzer Engine (47 diagnostic rules across 10 failure categories)
      |
      v
Typed AnalysisResult Diagnostic Record
      |
      v
AnalysisPersistenceService (Payload validation, JSON serialization, UTC stamps)
      |
      v
AnalysisRepository (better-sqlite3, parameterized queries, upsert logic)
      |
      v
SQLite Database (`data/deploypulse.sqlite`, WAL mode, foreign keys)
      |
      +-----------------------------------+
      |                                   |
      v                                   v
GET /api/analyses (History API)       GET /api/analyses/:analysisId (Detail API)
  - Paginated list                      - Complete diagnosis details
  - Filtering (repo, category, sev)     - Evidence snippets & line numbers
  - Sorting (created_at DESC/ASC)       - Actionable recommendations
```

### Components
1. **Database Module (`packages/backend/src/database/`):**
   - `database.ts`: Connection factory applying `WAL` mode, `foreign_keys = ON`, `busy_timeout = 5000ms`, `synchronous = NORMAL`. Provides health check (`isDatabaseHealthy()`) and safe connection shutdown.
   - `schema.sql`: DDL establishing `schema_migrations`, `analyses` table, unique constraint `uq_analyses_repo_run_job`, and 6 performance indexes.
   - `migrations.ts`: Idempotent, atomic migration runner tracking applied versions in `schema_migrations`.
   - `repositories/analysis.repository.ts`: Data Access Object executing strictly parameterized SQL queries. Implements upsert (`ON CONFLICT DO UPDATE`), pagination, category/severity filtering, and single-record lookups.
2. **Persistence Service (`packages/backend/src/services/analysis/analysis.persistence.service.ts`):**
   - Validates incoming `AnalysisResult` structures.
   - Enforces UTC ISO 8601 timestamps.
   - Serializes `evidence` and `recommendations` safely to JSON columns.
   - Enforces unique `(repo_owner, repo_name, run_id, job_id)` constraint handling.
3. **Analysis Router (`packages/backend/src/routes/analysis.router.ts`):**
   - Exposes `GET /api/analyses` for history pagination and filtering.
   - Exposes `GET /api/analyses/:analysisId` for full diagnosis inspection (HTTP 404 on missing record).
   - Exposes `POST /api/repos/:owner/:repo/runs/:runId/analyze` to trigger the end-to-end diagnosis and persistence pipeline.

### Single-Instance Deployment Constraint
DeployPulse assumes a single-instance SQLite deployment. In Docker deployments, the SQLite database directory must reside on a persistent host or Docker volume. Horizontal multi-instance write clustering requires future migration to a client-server relational store (e.g., PostgreSQL).

---

## 6. Reliability, Fault Tolerance & Testing Architecture

DeployPulse enforces resilience through layered failure-isolation boundaries:

```text
[ Incoming Request ]
        |
        v
+-------------------------------------------------------------+
| Express Body Parser & Central Error Middleware              |
| - Catches SyntaxError (malformed JSON) -> 400 INVALID_JSON  |
| - Intercepts SQLite BUSY/LOCKED -> 503 DATABASE_LOCKED      |
| - Suppresses stack traces & system paths on 500 errors      |
+------------------------------+------------------------------+
                               |
                               v
+-------------------------------------------------------------+
| Strict Route & Query Validation                             |
| - Positive integer regex (/^\d+$/) for runId, jobId, page    |
| - Pagination bounds: 1 <= perPage <= 100                    |
| - Whitelist validation for categories & severity values     |
+------------------------------+------------------------------+
                               |
                               v
+-------------------------------------------------------------+
| Log Downloader Stream Limiting & SSRF Containment           |
| - 10 MB streaming byte cap with immediate stream abort      |
| - Whitelisted GitHub redirect domains (.github.com, etc.)   |
| - Strips Authorization headers on external 302 redirects    |
+------------------------------+------------------------------+
                               |
                               v
+-------------------------------------------------------------+
| SQLite Persistence & Transaction Isolation                  |
| - Multi-operation rollback via transaction<T>() helper       |
| - Atomic versioned migrations rollback on failure           |
| - Idempotent duplicate caching; upsert on force=true        |
| - Deserialization fallbacks for corrupted stored JSON       |
+-------------------------------------------------------------+
```

Comprehensive test specifications and results are detailed in `docs/RELIABILITY_TESTING.md`.

---

## 7. Containerization & Continuous Integration Architecture

DeployPulse is packaged as a unified, minimal production container combining the Express backend and pre-built React frontend:

```text
+---------------------------------------------------------------+
| GitHub Actions CI Pipeline (.github/workflows/ci.yml)         |
| 1. Checkout (actions/checkout@v4)                             |
| 2. Setup Node.js 24 LTS (actions/setup-node@v4 with cache)    |
| 3. Reproducible Install (npm ci)                              |
| 4. Type Checking (npm run typecheck)                          |
| 5. Backend Tests (npm run test --workspace=@deploypulse/backend)|
| 6. Frontend Tests (npm run test --workspace=@deploypulse/frontend)|
| 7. Full Test Suite (npm test)                                 |
| 8. Coverage Reporting (backend & frontend)                    |
| 9. Production Monorepo Build (npm run build)                  |
| 10. Multi-Stage Docker Buildx Validation (docker/build-push)   |
+-------------------------------+-------------------------------+
                                |
                                v
+---------------------------------------------------------------+
| Multi-Stage Docker Container (deploypulse:latest)             |
| Stage 1: builder (node:24-bookworm-slim + make/g++/python3)    |
| - npm ci -> npm run build -> npm prune --omit=dev             |
| Stage 2: runner (node:24-bookworm-slim, non-root user node)   |
| - Pre-created /app/data with node:node ownership & chmod 775  |
| - Express serves API (/api/*) and static frontend (/*)        |
| - SQLite storage mounted to persistent volume deploypulse-data|
| - Container HEALTHCHECK queries /api/health via curl          |
+---------------------------------------------------------------+
```

For complete deployment specifications, refer to `docs/DOCKER.md`.

