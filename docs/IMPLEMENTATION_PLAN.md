# DeployPulse — Master Implementation Plan

**Project:** DeployPulse — Intelligent Deployment Failure Analyzer  
**Status:** Greenfield Development  
**Current Phase:** Phase 0 (Repository Inspection and Planning)  
**Document Version:** 1.0  
**Date:** October 30, 2026  

---

## 1. Executive & Architecture Summary

DeployPulse is an intelligent developer-operations platform designed to solve a core engineering pain point: **investigating extensive, noisy CI/CD logs to diagnose failed workflow runs**. DeployPulse connects directly to GitHub's REST API for public repositories, extracts workflow runs, inspects failed job logs, applies an explainable rule-based diagnostic engine to classify root causes, extracts sanitized evidence snippets, provides actionable remediation recommendations, and persists the analysis history in a localized SQLite database.

### Core System Architecture

```text
+-----------------------------------------------------------------------------------+
|                                 React + Vite Frontend                             |
|  - Overview Dashboard (KPIs, recent runs, failure distributions)                  |
|  - Repository & Workflow Explorer (search, filter by status/branch, pagination)   |
|  - Failure Analysis Detail (explanation, categorized evidence, recommendations)    |
|  - Analysis History (auditable historical diagnoses with direct GitHub links)     |
|  - About & Methodology (transparency into rules, limits, redaction policies)       |
+------------------------------------------+----------------------------------------+
                                           | HTTP / REST API (/api/*)
                                           v
+-----------------------------------------------------------------------------------+
|                             Express + TypeScript Backend                          |
|  - Routes & Controllers (health, repos, runs, jobs, analyses)                     |
|  - Request Validation & Centralized Error Handler (standard error envelope)       |
|  - Rate Limiting & Security Headers (Helmet, CORS policies, size bounds)          |
+--------------------+---------------------+-------------------+--------------------+
                     |                     |                   |
                     v                     v                   v
+--------------------------+  +--------------------------+  +-----------------------+
|    GitHub API Client     |  | Log Preprocessing Engine |  | Failure Analysis      |
| - Public repo validation |  | - Line ending normalize  |  |   Engine              |
| - Runs / Jobs metadata   |  | - Max input size bounds  |  | - 10 Rule categories  |
| - Redirect-following log |  | - Regex Secret Redactor  |  | - Match strength      |
|   retrieval (streamed/   |  |   (Tokens, Keys, Auth)   |  | - Evidence extraction |
|   ephemeral, not saved)  |  | - Safe snippet bounds    |  | - Remediation mapping |
+--------------------------+  +--------------------------+  +-----------------------+
                                           |
                                           v
+-----------------------------------------------------------------------------------+
|                               SQLite Database Layer                               |
|  - analyses table (unique run_id + job_id, sanitized evidence JSON, UTC timestamp)|
|  - Parameterized queries, WAL mode, migrations, persistent volume mount           |
+-----------------------------------------------------------------------------------+
                                           |
                                           v
+-----------------------------------------------------------------------------------+
|                              DevOps & Containerization                            |
|  - Multi-stage Dockerfile (Frontend build -> Backend compile -> Production run)   |
|  - Docker Compose with persistent SQLite volume                                   |
|  - GitHub Actions Workflows (deploypulse-ci.yml, security.yml, deploy.yml)        |
+-----------------------------------------------------------------------------------+
```

---

## 2. Technical Stack & Governance

| Component | Technology | Rationale |
|---|---|---|
| **Frontend Framework** | React 18 / 19, Vite, TypeScript | Modern developer experience, sub-second HMR, type safety, optimized production bundle |
| **Frontend Styling** | Vanilla Modern CSS (Custom Design System Tokens) | Dark developer aesthetic, high density, accessible contrast, zero bloat, full styling control |
| **Backend Framework** | Node.js (v24 LTS compatible), Express, TypeScript | Robust asynchronous I/O, enterprise standard routing, rich ecosystem |
| **Database** | SQLite via `better-sqlite3` or `sqlite3` | In-process, zero-config relational storage, ACID compliant, persistent file mount |
| **API Client** | Native Fetch / Axios / Undici with redirect tracking | Direct GitHub REST API v3 / 2022-11-28 integration with rate-limit tracking |
| **Testing Suite** | Vitest, Supertest, Testing Library | Lightning-fast test runner, shared TypeScript configs, comprehensive assertions |
| **Containerization** | Docker, Docker Compose | Multi-stage minimal footprint, non-root user, persistent volume mounting |
| **CI/CD Automation** | GitHub Actions | Automated linting, unit/integration testing, container building, security scanning |

---

## 3. Implementation Phases & Task Breakdown

### Phase 0: Repository Inspection and Planning (Current)
- [x] Inspect workspace directory and existing files (`blueprint.txt`).
- [x] Verify toolchain: Git (v2.55), Node.js (v24.19.0), npm (v11.17.0), Docker CLI (v29.8.2).
- [x] Note environment limitations: Docker daemon requires startup if Docker container build is tested locally; local Git repo needs initialization.
- [x] Author `docs/IMPLEMENTATION_PLAN.md` and `docs/PROJECT_STATUS.md`.

### Phase 1: Project Foundation and Scaffolding
- [ ] Initialize Git repository with default branch `main`, `.gitignore`, `.editorconfig`.
- [ ] Establish Monorepo directory structure:
  - `packages/backend`: Express TypeScript server, routes, services, repositories.
  - `packages/frontend`: React Vite TypeScript client, components, design tokens.
  - `packages/shared`: Shared TypeScript types, API contracts, diagnostic schemas.
  - `fixtures`: Sanitized log fixtures for test suites.
- [ ] Configure TypeScript configs (`tsconfig.json`), ESLint, formatting.
- [ ] Scaffold Express application with:
  - Root middleware: JSON parser, Helmet security headers, CORS, request logger.
  - Centralized error handler returning standard JSON error envelope `{ error: { code, message, details } }`.
  - Health check endpoint `GET /api/health` verifying uptime and DB readiness.
- [ ] Scaffold React + Vite application with initial layout and verify local build and dev proxy.

### Phase 2: GitHub API Integration Layer
- [ ] Implement robust GitHub client service (`github.service.ts`):
  - Owner/Repo format validation (`/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/`).
  - GitHub REST API header conventions (`User-Agent: DeployPulse`, `Accept: application/vnd.github+json`).
  - Upstream rate limit tracking (inspect `x-ratelimit-remaining`, `x-ratelimit-reset`).
- [ ] Implement API endpoints:
  - `GET /api/repos/:owner/:repo` (Repository verification & metadata).
  - `GET /api/repos/:owner/:repo/runs` (Workflow runs listing with pagination `page`, `perPage`, and `conclusion` filter).
  - `GET /api/repos/:owner/:repo/runs/:runId/jobs` (Job inspection and step status extraction).
- [ ] Handle error states: 404 (Repo/Run not found), 403/429 (Rate limit reached), 502/503 (Upstream outage).

### Phase 3: Workflow Explorer Frontend
- [ ] Establish design tokens in `index.css`:
  - Deep charcoal/navy background (`#0d1117`, `#161b22`, `#21262d`).
  - Restrained accent blues (`#58a6ff`, `#1f6feb`).
  - Distinct status colors: Success (`#238636` / `#3fb950`), Failed (`#da3633` / `#f85149`), Warning/Amber (`#d29922`), Neutral (`#8b949e`).
- [ ] Build reusable UI components:
  - Header & Navigation Shell with API status indicator.
  - Repository Search Bar with validation, recent repo quick-links, and clear button.
  - Metrics Cards (Total Runs, Failed Runs, Success Rate in window, Top Failure Category).
  - Runs Data Table with badges, branch, commit SHA, trigger event, duration, and action buttons.
  - Filter Controls (Branch filter, Conclusion status dropdown, Pagination controls).
  - Skeletons, Error Banners, and Empty States.

### Phase 4: Job-Log Retrieval and Preprocessing
- [ ] Implement failed job selector logic: Identify failed jobs (`conclusion === 'failure'`) from a workflow run.
- [ ] Implement GitHub job-log downloader:
  - Follow GitHub 302 redirects to temporary signed storage URLs within 60-second window.
  - Enforce streaming size limits (default max 10MB input log limit) to prevent memory exhaustion.
  - Ephemeral handling: **Never persist raw log files or log download URLs**.
- [ ] Build the Log Preprocessor (`log.preprocessor.ts`):
  - Strip ANSI terminal escape sequences and normalize CRLF/LF line endings.
  - Bound tail/head sections when logs exceed snippet processing limits (e.g., retain last 5,000 lines where fatal errors typically land).
  - Implement Secret Redactor (`redactor.ts`):
    - Redact Authorization Bearer headers (`Bearer gh[pousr]_[A-Za-z0-9_]+`).
    - Redact GitHub tokens (`ghp_`, `gho_`, `ghs_`, `github_pat_`).
    - Redact AWS keys (`AKIA[0-9A-Z]{16}`), generic private keys (`-----BEGIN [A-Z ]+ PRIVATE KEY-----`), and cloud tokens.
    - Replace matched secrets with `[REDACTED_SECRET]`.

### Phase 5: Intelligent Failure-Analysis Engine
- [ ] Implement modular Rules Engine (`packages/backend/src/analyzer/`):
  - Interface `AnalysisRule`:
    - `id`: Unique rule string identifier.
    - `category`: Category enum.
    - `matcher(lines: string[]): RuleMatch | null`.
    - `severity`: `'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW'`.
    - `specificity`: Numeric score (1-100) prioritizing exact error signatures over generic warnings.
    - `explanation`: Clear root-cause explanation.
    - `remediation`: Ordered list of actionable investigation steps.
- [ ] Implement 10 Core Failure Categories:
  1. **Dependency Installation Failure** (`ERESOLVE`, `npm ERR! code 1`, `pip install failed`, `yarn lockfile mismatch`, `bundler resolution error`).
  2. **Test Failure** (`AssertionError`, `FAIL ... test`, `Vitest failed`, `pytest FAILED`, `exit code 1 in test suite`).
  3. **Build & Compilation Failure** (`TS2304`, `SyntaxError`, `webpack build error`, `gcc/g++ error`, `cannot find module`).
  4. **Lint & Formatting Failure** (`eslint`, `prettier --check`, `ruff format`, `golangci-lint failed`).
  5. **Docker Build Failure** (`COPY failed: file not found`, `The command '/bin/sh -c ...' returned a non-zero code`, `Dockerfile parse error`).
  6. **Missing Configuration Failure** (`Missing required environment variable`, `config file not found: .env`, `Secret XYZ is not set`).
  7. **Permission & Authorization Failure** (`Permission denied (publickey)`, `HTTP 403 Forbidden`, `Resource not accessible by integration`).
  8. **Network & Timeout Failure** (`ETIMEDOUT`, `ECONNRESET`, `getaddrinfo ENOTFOUND`, `Workflow timed out after X minutes`).
  9. **Resource Limit Failure** (`JavaScript heap out of memory`, `Fatal process OOM`, `Killed: 9`, `no space left on device`).
  10. **Unknown Failure** (Fallback when no high-specificity signature matched; returns log tail evidence and recommends manual inspection).
- [ ] Match Strength Scoring & Ambiguity Resolution:
  - `HIGH`: Specific compiler/tool error codes or exact stack traces matched.
  - `MEDIUM`: Tool error banner matched without exact line reference.
  - `LOW`: Broad error message detected.
  - Ambiguity resolution: Rank matches by specificity; present primary diagnosis with alternative signals if present.

### Phase 6: SQLite Persistence & History Views
- [ ] SQLite Database Setup (`database.ts`):
  - Implement schema with table `analyses` and table indexes on `(repo_owner, repo_name)`, `run_id`, `created_at`.
  - Enforce UNIQUE constraint on `(repo_owner, repo_name, run_id, job_id)`.
  - Store sanitized JSON for `evidence_json` and `recommendations_json`.
  - Store timestamps in UTC ISO-8601.
- [ ] Implement Endpoints:
  - `POST /api/repos/:owner/:repo/runs/:runId/analyze` (Run analyzer, upsert analysis record, return complete diagnosis).
  - `GET /api/analyses` (List recent saved analyses with filtering by repo).
  - `GET /api/analyses/:analysisId` (Fetch detailed saved diagnosis).
- [ ] Frontend Failure Analysis Detail Page:
  - Run metadata, failed job title, conclusion pill.
  - Diagnostic summary card with category icon, match strength badge, and severity.
  - Sanitized log evidence panel with line numbers and copy-snippet capability.
  - Recommended Investigation checklist with actionable numbered steps.
  - Direct links to GitHub run and re-analyze button.
- [ ] Frontend Analysis History Screen:
  - Table of previous runs, timestamps, categories, match strengths, and direct navigation links.
  - Shared storage disclaimer modal/notice.
- [ ] Frontend About & Methodology Screen:
  - Full transparent breakdown of taxonomy, rules logic, secret redaction, and limitations.

### Phase 7: Testing and Reliability Hardening
- [ ] Test Suite Architecture:
  - Minimum 30 comprehensive automated tests (targeting 40+).
  - Classifier Unit Tests: Positive fixtures for all 10 failure categories + Negative fixtures preventing false positives.
  - Redactor Unit Tests: Multi-pattern secret masking validation (ensuring fake secrets never leak into evidence).
  - API Integration Tests (Supertest): Health, repository validation, runs listing, job inspection, analyze flow, error formats.
  - Database Tests: Migration verification, upsert semantics on duplicate analysis requests, persistence across simulated restarts.
  - Frontend Component Tests: Search form validation, status badges, empty states, error fallbacks.

### Phase 8: Docker Containerization & GitHub Actions CI
- [ ] Multi-stage production `Dockerfile`:
  - Stage 1: Build frontend static assets using Vite.
  - Stage 2: Compile TypeScript backend and prune devDependencies.
  - Stage 3: Minimal Node.js Alpine runtime, non-root user (`node` or custom `deploypulse`), persistent `/data` volume for SQLite, static file serving via Express.
- [ ] `docker-compose.yml`:
  - Service definition with port mapping (e.g. `3000:3000`).
  - Persistent volume for SQLite database (`./data:/app/data`).
  - Health check verification (`curl -f http://localhost:3000/api/health`).
- [ ] GitHub Actions CI (`.github/workflows/ci.yml`):
  - Triggered on push & pull_request to `main`.
  - Node.js LTS setup, cache dependencies.
  - Linting & typecheck verification (`tsc --noEmit`).
  - Frontend and backend automated test execution.
  - Docker container build verification.
- [ ] Security Workflow (`.github/workflows/security.yml`):
  - Dependency vulnerability scan (`npm audit`).
  - Secret scanning check.

### Phase 9: Deployment and Security Automation
- [ ] Deployment workflow (`.github/workflows/deploy.yml`):
  - Gated behind successful CI completion.
  - Environment/secret-based configuration.
  - Health check smoke-test step.
- [ ] Security Review & Hardening:
  - Validate non-root execution.
  - Ensure zero raw logs or secrets in database or git tracking.
  - Confirm rate-limiting and input constraints.

### Phase 10: Documentation & Final Validation
- [ ] Complete Documentation in `docs/`:
  - `README.md`: Master project guide, architecture diagram, quickstart, demo guide.
  - `docs/ARCHITECTURE.md`: Detailed system topology and data flows.
  - `docs/API.md`: Complete OpenAPI/REST specifications with request/response examples.
  - `docs/ANALYZER_METHODOLOGY.md`: Exhaustive rules taxonomy, regexes, match strength criteria.
  - `docs/SECURITY.md`: Security architecture, redaction engine, threat model.
  - `docs/TEST_PLAN.md`: Test plan and executed test results.
  - `docs/DEPLOYMENT.md`: Docker, compose, and hosting runbook.
- [ ] Final End-to-End Validation:
  - Clean clone test.
  - Real public GitHub repository test with real failed runs.
  - Successful workflow verification.

---

## 4. Dependencies Between Tasks

```mermaid
graph TD
    P0[Phase 0: Inspection & Planning] --> P1[Phase 1: Foundation & Scaffolding]
    P1 --> P2[Phase 2: GitHub API Integration]
    P2 --> P3[Phase 3: Workflow Explorer Frontend]
    P2 --> P4[Phase 4: Log Retrieval & Preprocessor]
    P4 --> P5[Phase 5: Failure Analysis Engine]
    P5 --> P6[Phase 6: Persistence & History UI]
    P3 --> P6
    P6 --> P7[Phase 7: Hardening & Testing]
    P7 --> P8[Phase 8: Docker & CI/CD]
    P8 --> P9[Phase 9: Security & Deployment Automation]
    P9 --> P10[Phase 10: Documentation & Final Verification]
```

---

## 5. Risk Assessment and Mitigation

| Risk | Likelihood | Impact | Mitigation Strategy |
|---|---|---|---|
| **GitHub API Rate Limits** | Medium | High | Implement HTTP 403/429 detection, display reset countdown, cache repository metadata where appropriate, allow optional user-provided GitHub Token via server environment variable for higher limit (5000/hr instead of 60/hr). |
| **Temporary Log Redirect Expiration** | Medium | Medium | Fetch logs immediately on demand; never store redirect URLs; handle expired URLs with a fresh retrieval retry. |
| **Oversized / Noisy CI Logs** | High | Medium | Enforce streaming byte caps (10MB); parse log tail (last 5000 lines) where errors typically terminate; signal truncation clearly in the UI. |
| **Secret Leakage in Evidence** | High | Critical | Multi-tier regex redaction occurs *before* evidence extraction and *before* SQLite persistence. Test rigorously with fake token fixtures. |
| **Docker Desktop Daemon Inactivity** | Medium | Low | Ensure code and test suites run natively via Node.js/npm; Dockerfile and Compose configurations will be verified when Docker daemon is initiated. |

---

## 6. Definition of Done & Completion Criteria

Every phase will be marked complete only when:
1. All specified files are created and implemented with strict TypeScript.
2. Automated tests pass with zero errors.
3. Code compiles with zero TypeScript errors (`tsc --noEmit`).
4. `docs/PROJECT_STATUS.md` is updated with accurate metrics and evidence.
5. No fake data or mock responses exist in production paths.
