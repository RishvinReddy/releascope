# Phase 13 — Cross-Commit Regression Intelligence Implementation Plan
**DeployPulse — Intelligent Deployment Failure Analyzer**  
*Comprehensive Architecture Investigation, Hybrid Deterministic/AI Design, Database Schema, and Sequential Execution Roadmap*

---

## Document Metadata
- **Project**: DeployPulse — Intelligent Deployment Failure Analyzer
- **Phase**: Phase 13 — Cross-Commit Regression Intelligence
- **Baseline Git Commit**: `4782634a354f385ab26286de0e9a956dba4d3788`
- **Model Runtime**: Local Ollama daemon (`qwen2.5-coder:3b` on `http://127.0.0.1:11434`)
- **Status**: **Architecture Plan & Inspection (Strictly Read-Only)**

---

## 1. Current Architecture Assessment

DeployPulse currently provides isolated, per-commit intelligence. The baseline implementation was inspected to evaluate its readiness for cross-commit relational analysis:

### Current Capabilities & Invariants
1. **Repository Polling & Event Detection** ([`repository.monitor.service.ts`](file:///d:/deploy%20pulse/packages/backend/src/services/monitoring/repository.monitor.service.ts)):
   - Evaluates monitored repositories on a 30-second cadence using conditional HTTP 304 ETags.
   - Detects newly pushed commit SHAs, stores commit metadata, author details, parent SHAs, and changed files in `monitoring_events`.
   - Asynchronously enqueues newly detected commits into `aiQueueService`.
2. **AI Queue & Concurrency Management** ([`ai-queue.service.ts`](file:///d:/deploy%20pulse/packages/backend/src/modules/ai/ai-queue.service.ts)):
   - SQLite-backed FIFO queue (`ai_analysis_jobs`) with strict single concurrency (`concurrency = 1`).
   - Crash recovery (`recoverQueue`) resets interrupted `RUNNING` jobs on boot.
   - Deduplicates requests by `(repo_id, commit_sha)`.
3. **Commit Analysis Pipeline** ([`commit-analysis.service.ts`](file:///d:/deploy%20pulse/packages/backend/src/modules/ai/commit-analysis.service.ts)):
   - Retrieves full git commit diffs from GitHub API.
   - Sanitizes tokens, keys, and credentials using `AiSanitizer`.
   - Formulates prompts and executes local Qwen2.5-Coder 3B inference via `OllamaClient`.
   - Validates JSON output against Zod schemas.
   - Correlates live GitHub Actions workflow runs and deployment status.
4. **Deterministic Failure Diagnostics** ([`analyzer.engine.ts`](file:///d:/deploy%20pulse/packages/backend/src/services/analyzer/analyzer.engine.ts)):
   - 47 deterministic rules across 10 categories.
   - Persists historical failure diagnoses in `analyses` table in SQLite.
5. **Persistence Subsystem** ([`ai.repository.ts`](file:///d:/deploy%20pulse/packages/backend/src/database/repositories/ai.repository.ts)):
   - Manages SQLite tables: `ai_analysis_jobs`, `ai_commit_analyses`, and `ai_findings`.

### Architectural Gap to Address in Phase 13
- **Isolated Evaluation Horizon**: Every commit is currently analyzed as a self-contained unit. The model receives only the current commit's diff and metadata.
- **Missing Temporal Context**: If Commit A refactors a shared interface, Commit B adapts one call site, and Commit C fails to adapt another call site, the system cannot currently identify that Commit C's failure stems from the interaction with Commit A.
- **Unlinked Historical Findings**: If a previous commit had an AI finding (e.g., potential type casting defect in `checksum.ts`), a subsequent commit modifying that same file is evaluated without awareness of the prior warning.
- **Uncorrelated CI Regressions**: If CI breaks immediately after a commit that touched a file with historical test failures, the system diagnoses the log failure but does not correlate it with the specific preceding commit that triggered the regression.

---

## 2. Reusable Existing Modules

Phase 13 will build upon existing verified components without rewriting working logic:

| Existing Module | Path | Role in Phase 13 |
|---|---|---|
| **`GitHubClient`** | `packages/backend/src/services/github/github.client.ts` | Reused for fetching commit lists, parent trees, and commit range comparisons (`GET /repos/:owner/:repo/compare/:base...:head`). |
| **`AiSanitizer`** | `packages/backend/src/modules/ai/ai.sanitizer.ts` | Reused to sanitize multi-commit diffs and commit messages before feeding to LLM. |
| **`OllamaClient`** | `packages/backend/src/modules/ai/ollama.client.ts` | Reused to communicate with local `qwen2.5-coder:3b` using existing timeout and retry protections. |
| **`AiQueueService`** | `packages/backend/src/modules/ai/ai-queue.service.ts` | Reused to handle asynchronous regression analysis jobs without blocking monitoring or server requests. |
| **`AnalysisRepository`** | `packages/backend/src/database/repositories/analysis.repository.ts` | Reused to query historical deterministic CI failure diagnoses for regression correlation. |
| **`AiRepository`** | `packages/backend/src/database/repositories/ai.repository.ts` | Extended to persist cross-commit regression analyses and link historical findings. |
| **`MonitoringRepository`**| `packages/backend/src/database/repositories/monitoring.repository.ts` | Reused to traverse commit history and checkpoints from `monitoring_events`. |
| **`StatusBadge` & Design System** | `packages/frontend/src/` | Reused for rendering Aurora Precision risk badges, pill indicators, and motion cards. |

---

## 3. Phase 13 Architecture: Hybrid Deterministic & AI Intelligence

Cross-Commit Regression Intelligence employs a **two-tier hybrid architecture**:
1. **Deterministic Tier (Fast, 100% Verifiable, Zero Hallucination)**: Analyzes git graphs, file intersection matrices, architectural blast radiuses, and links historical database records.
2. **AI Tier (Local Qwen2.5-Coder 3B)**: Interprets semantic interactions between related changes, explains why a regression occurred, and produces actionable remediation recommendations.

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                        PHASE 13 REGRESSION PIPELINE ARCHITECTURE                       │
└────────────────────────────────────────────────────────────────────────────────────────┘

  [New Commit Analyzed in Phase 12]
                 │
                 ▼
  ┌─────────────────────────────────────────────────────────────┐
  │                 DETERMINISTIC ANALYSIS TIER                 │
  │                                                             │
  │  1. CommitGraphService                                      │
  │     - Query parent commit SHA & last 5 commits on branch    │
  │     - Fetch commit comparison range via GitHub API          │
  │                                                             │
  │  2. FileIntersectionEngine                                  │
  │     - Compute file overlap: CurrentDiff ∩ HistoricalDiffs   │
  │     - Identify high-churn files and co-modified components  │
  │                                                             │
  │  3. ChangeImpactAnalyzer (Blast Radius)                     │
  │     - Classify modules: Shared Core, API, DB, Frontend, CI  │
  │     - Detect interface/contract breaking changes            │
  │                                                             │
  │  4. HistoricalCorrelationEngine                             │
  │     - Query historical CI failures from `analyses` table    │
  │     - Query previous AI findings from `ai_findings` table   │
  │     - Calculate Deterministic Risk Score (0 - 100)          │
  │     - Assign Evidence Tier:                                 │
  │       * CONFIRMED_EVIDENCE                                  │
  │       * STRONGLY_SUPPORTED                                  │
  │       * POSSIBLE_CORRELATION                                │
  │       * INSUFFICIENT_EVIDENCE                               │
  └──────────────────────────────┬──────────────────────────────┘
                                 │
                     Deterministic Signals Package
                                 │
                                 ▼
  ┌─────────────────────────────────────────────────────────────┐
  │                       AI REASONING TIER                     │
  │                    (Local Qwen2.5-Coder 3B)                 │
  │                                                             │
  │  - Context: Compact summaries of related commits            │
  │  - Context: Overlapping files and historical findings       │
  │  - Context: Deterministic failure rules triggered           │
  │  - Output: Structured JSON validating against Zod Schema:   │
  │    * regressionDetected (boolean)                           │
  │    * regressionRiskLevel ('LOW' | 'MEDIUM' | 'HIGH' | 'CRIT')│
  │    * regressionSummary (concise technical diagnosis)        │
  │    * rootCauseCommitSha (identified introducing commit)     │
  │    * affectedComponents (blast radius breakdown)            │
  │    * recommendedMitigation (concrete fix recommendation)    │
  └──────────────────────────────┬──────────────────────────────┘
                                 │
                                 ▼
  ┌─────────────────────────────────────────────────────────────┐
  │                PERSISTENCE & OBSERVABILITY                  │
  │                                                             │
  │  - Store in `ai_regression_analyses` table                  │
  │  - Store links in `ai_commit_relationships` table           │
  │  - Surface in Frontend Aurora "Regression Intelligence" tab │
  └─────────────────────────────────────────────────────────────┘
```

---

## 4. Evidence Tiers & Non-Negotiable Invariants

To prevent hallucinated causality, DeployPulse strictly enforces 4 evidence tiers:

| Evidence Tier | Criteria | Example |
|---|---|---|
| **Tier 1: `CONFIRMED_EVIDENCE`** | Deterministic proof: the commit directly modified/reverted code in a file that immediately produced a matching deterministic CI failure (e.g. TypeScript compile error TS2322 on the exact modified line), or broke an explicit import. | Commit modifies `checksum.ts`, CI fails on `BLD-001` at line 40 with `TS2345: Argument of type 'BufferSource' is not assignable`. |
| **Tier 2: `STRONGLY_SUPPORTED`** | A commit modified a shared function or type, and a subsequent commit within 3 revisions failed a unit test covering that exact function. | Commit A alters auth token format; Commit B fails `TST-001` in `auth.service.test.ts`. |
| **Tier 3: `POSSIBLE_CORRELATION`** | Commit modified files in the same directory or module within the blast radius of historical failures, but no exact line/test match exists. | Commit touches `packages/shared`, preceding a flaky network timeout in CI. |
| **Tier 4: `INSUFFICIENT_EVIDENCE`** | Disjoint files, documentation-only changes, or independent features with zero overlapping components. | Commit touches `README.md` while a CI job fails in Docker build. |

**Causality Invariant**: The system will NEVER assert that a commit "caused" a failure unless supported by Tier 1 or Tier 2 evidence. Tier 3 is labeled as an *Advisory Correlation*, and Tier 4 explicitly reports *No Regression Detected*.

---

## 5. Database Schema Proposal (Migration 3)

The existing SQLite database schema (`deploypulse.sqlite`) contains tables from Migration 1 (`analyses`, `monitored_repositories`, `monitoring_checkpoints`, `monitoring_events`) and Migration 2 (`ai_analysis_jobs`, `ai_commit_analyses`, `ai_findings`).

Phase 13 introduces **Migration 3** with two dedicated, normalized tables:

```sql
-- Migration 3: Cross-Commit Regression Intelligence Subsystem

-- Table 1: Stores high-level regression assessments per commit
CREATE TABLE IF NOT EXISTS ai_regression_analyses (
  id TEXT PRIMARY KEY,                             -- Format: reg_an_<repoId>_<commitSha10>
  analysis_id TEXT NOT NULL,                       -- Foreign key to ai_commit_analyses.id
  repo_id INTEGER NOT NULL,                        -- Monitored repository ID
  repo_owner TEXT NOT NULL,                        -- Repository owner (e.g. YashwanthNavari)
  repo_name TEXT NOT NULL,                         -- Repository name (e.g. testingfile)
  commit_sha TEXT NOT NULL,                        -- Target commit SHA evaluated
  base_commit_sha TEXT NOT NULL,                   -- Base/parent commit SHA compared against
  branch TEXT NOT NULL,                            -- Branch name (e.g. main)
  regression_detected INTEGER NOT NULL,            -- 0 (false) or 1 (true)
  regression_risk_level TEXT NOT NULL,             -- 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'
  regression_risk_score INTEGER NOT NULL,          -- 0 to 100 deterministic risk score
  evidence_tier TEXT NOT NULL,                     -- 'CONFIRMED_EVIDENCE', 'STRONGLY_SUPPORTED', 'POSSIBLE_CORRELATION', 'INSUFFICIENT_EVIDENCE'
  summary TEXT NOT NULL,                           -- Concise executive regression summary
  root_cause_commit_sha TEXT,                      -- Identified root cause commit if regression detected
  blast_radius_json TEXT NOT NULL DEFAULT '[]',    -- JSON Array of affected architectural domains & files
  related_commits_json TEXT NOT NULL DEFAULT '[]', -- JSON Array of related historical commits evaluated
  historical_ci_correlation_json TEXT,             -- JSON Object linking matching failure categories/rule IDs
  historical_findings_correlation_json TEXT,       -- JSON Object linking prior ai_findings records
  recommendations_json TEXT NOT NULL DEFAULT '[]', -- JSON Array of recommended remediation actions
  model_name TEXT NOT NULL,                        -- Model utilized (e.g. qwen2.5-coder:3b)
  inference_duration_ms INTEGER,                   -- Time taken for LLM evaluation in ms
  created_at TEXT NOT NULL,                        -- ISO 8601 timestamp
  updated_at TEXT NOT NULL,                        -- ISO 8601 timestamp
  FOREIGN KEY (analysis_id) REFERENCES ai_commit_analyses(id) ON DELETE CASCADE
);

-- Table 2: Stores explicit pairwise commit relationships
CREATE TABLE IF NOT EXISTS ai_commit_relationships (
  id TEXT PRIMARY KEY,                             -- Format: rel_<repoId>_<headSha7>_<baseSha7>
  repo_id INTEGER NOT NULL,                        -- Repository ID
  head_commit_sha TEXT NOT NULL,                   -- Child / Head commit SHA
  base_commit_sha TEXT NOT NULL,                   -- Parent / Historical commit SHA
  relationship_type TEXT NOT NULL,                 -- 'DIRECT_PARENT', 'FILE_OVERLAP', 'INTERFACE_DEPENDENCY', 'REVERT', 'RECURRING_HOTSPOT'
  shared_files_json TEXT NOT NULL DEFAULT '[]',    -- List of files modified in both commits
  shared_files_count INTEGER NOT NULL DEFAULT 0,   -- Count of overlapping files
  similarity_score REAL NOT NULL DEFAULT 0.0,      -- Jaccard file similarity index (0.0 to 1.0)
  created_at TEXT NOT NULL                         -- ISO 8601 timestamp
);

-- Indexes for rapid timeline queries & lookups
CREATE INDEX IF NOT EXISTS idx_regression_analyses_commit ON ai_regression_analyses(repo_id, commit_sha);
CREATE INDEX IF NOT EXISTS idx_regression_analyses_risk ON ai_regression_analyses(regression_risk_level);
CREATE INDEX IF NOT EXISTS idx_regression_analyses_created ON ai_regression_analyses(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_commit_rel_head ON ai_commit_relationships(repo_id, head_commit_sha);
CREATE INDEX IF NOT EXISTS idx_commit_rel_base ON ai_commit_relationships(repo_id, base_commit_sha);
```

### Migration Safety & Crash Recovery
- Schema changes are strictly additive: zero drops or modifications to existing tables.
- Foreign key constraints ensure cascading cleanup if a commit analysis is pruned or re-analyzed.
- Queries utilize explicit indexes on `(repo_id, commit_sha)`.

---

## 6. Backend Implementation Breakdown

### New Modules (`packages/backend/src/modules/regression/`)
1. **`commit-graph.service.ts`**:
   - Queries `monitoring_events` and GitHub API (`/repos/:owner/:repo/commits`) to build linear commit chains (last 5–10 commits on branch).
   - Computes Jaccard file similarity: $\text{Similarity} = \frac{|A \cap B|}{|A \cup B|}$.
   - Detects merge points and direct parent-child relationships.
2. **`change-impact-analyzer.ts`**:
   - Categorizes changed files into architectural domains:
     - `CORE_CONTRACTS`: `packages/shared`, `.d.ts`, `types/`, API interfaces.
     - `DATABASE`: migrations, models, repositories, SQLite schemas.
     - `INFRA_CI`: `.github/workflows`, Dockerfile, docker-compose.
     - `SERVICES`: backend business logic, route handlers.
     - `FRONTEND_UI`: components, styles, layouts.
   - Calculates blast radius score based on domain weights.
3. **`historical-correlation.service.ts`**:
   - Interrogates `analyses` table (Phase 1–11) to check if any overlapping files have previously triggered any of the 47 deterministic diagnostic rules.
   - Interrogates `ai_findings` table (Phase 12) to check if previously identified defects were reintroduced.
4. **`regression-prompt.builder.ts` & `regression-schemas.ts`**:
   - Enforces strict Zod schema validation on Qwen's response:
     ```typescript
     export const AiRegressionOutputSchema = z.object({
       regressionDetected: z.boolean(),
       regressionRiskLevel: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']),
       regressionRiskScore: z.number().int().min(0).max(100),
       evidenceTier: z.enum(['CONFIRMED_EVIDENCE', 'STRONGLY_SUPPORTED', 'POSSIBLE_CORRELATION', 'INSUFFICIENT_EVIDENCE']),
       summary: z.string(),
       rootCauseCommitSha: z.string().nullable(),
       affectedComponents: z.array(z.object({
         domain: z.string(),
         file: z.string(),
         impactLevel: z.enum(['LOW', 'MEDIUM', 'HIGH'])
       })),
       recommendations: z.array(z.string())
     });
     ```
5. **`regression-analysis.service.ts`**:
   - Orchestrates the full lifecycle: Deterministic signals $\to$ LLM evaluation $\to$ SQLite storage.
   - Integrated into `commit-analysis.service.ts` to trigger automatically after Stage 4 (CI correlation).
6. **`ai-regression.repository.ts`**:
   - Encapsulates database CRUD for `ai_regression_analyses` and `ai_commit_relationships`.

---

## 7. API Contract Proposal

Phase 13 introduces 4 read-only REST endpoints under `/api/ai/regression`:

### 1. `GET /api/ai/commits/:owner/:repo/:sha/regression`
Retrieve the cross-commit regression assessment for a specific commit SHA.
```json
{
  "id": "reg_an_1323851939_e0408dccfc",
  "commitSha": "e0408dccfcaeadaa57b17fd4ce3ab3b24d035a17",
  "baseCommitSha": "e9483acb030acca254542d591c426dbdad45908a",
  "regressionDetected": false,
  "regressionRiskLevel": "LOW",
  "regressionRiskScore": 5,
  "evidenceTier": "INSUFFICIENT_EVIDENCE",
  "summary": "Non-functional documentation change modifying README.md. Zero overlap with executable logic or historical test failure areas.",
  "rootCauseCommitSha": null,
  "blastRadius": [
    { "domain": "DOCUMENTATION", "file": "README.md", "impactLevel": "LOW" }
  ],
  "relatedCommits": [
    {
      "commitSha": "e9483acb030a",
      "relationshipType": "FILE_OVERLAP",
      "sharedFiles": ["README.md"],
      "commitMessage": "Update README with DeployPulse description and logo"
    }
  ],
  "historicalCiCorrelation": null,
  "historicalFindingsCorrelation": null,
  "recommendations": [
    "Safe to merge into production branch."
  ],
  "modelName": "qwen2.5-coder:3b",
  "inferenceDurationMs": 28400,
  "createdAt": "2026-10-31T09:26:20.000Z"
}
```

### 2. `GET /api/ai/repos/:owner/:repo/regressions`
Paginated listing of regression assessments with query filters (`?riskLevel=HIGH&page=1&perPage=20`).

### 3. `GET /api/ai/repos/:owner/:repo/commits/:sha/lineage`
Returns the recent commit lineage graph with overlapping file metrics and risk scores.

### 4. `GET /api/ai/repos/:owner/:repo/hotspots`
Returns repository components with high churn and recurring failure correlations.

---

## 8. Frontend Design: Aurora Precision Regression Intelligence

Phase 13 enhances the existing `AiIntelligenceView.tsx` with dedicated, non-intrusive regression panels:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│  AI Commit Intelligence  [Qwen2.5-Coder-3B Local LLM]                                  │
└────────────────────────────────────────────────────────────────────────────────────────┘

 [ KPI CARD 1 ]       [ KPI CARD 2 ]       [ KPI CARD 3 ]       [ KPI CARD 4 ]
 Model Runtime        Commits Reviewed     Regression Alerts    Queue Concurrency
 qwen2.5-coder:3b     4                    1 High Risk          Idle
 Online               All Clean            1 File Overlap       0 pending

 ┌──────────────────────────────────────────────────────────────────────────────────────┐
 │ COMMIT REVIEW CARD: YashwanthNavari/testingfile:main @ 2d0303b                       │
 │ Status: READY TO SHIP   |   Regression Risk: MEDIUM [55/100] (STRONGLY SUPPORTED)     │
 ├──────────────────────────────────────────────────────────────────────────────────────┤
 │ 1. Detected ✓  2. Analyzed ✓  3. Reviewed ✓  4. CI Passed ✓  5. Deploy ✓  6. Regression│
 ├──────────────────────────────────────────────────────────────────────────────────────┤
 │ ⮑ COMMIT RELATIONSHIP & REGRESSION TIMELINE                                          │
 │   ● Commit ccf8572 (Author: Yashwanth) - Implemented WebCrypto hashing               │
 │     └─ Touched: src/lib/checksum.ts                                                  │
 │   ● Commit 2d0303b (Author: Yashwanth) - Cast validData to BufferSource [THIS COMMIT] │
 │     └─ Touched: src/lib/checksum.ts (File Overlap: 100%)                             │
 │                                                                                      │
 │ ⮑ BLAST RADIUS & ARCHITECTURAL IMPACT                                                │
 │   [CORE UTILITIES] src/lib/checksum.ts ── Impact: HIGH (Crypto Integrity)            │
 │                                                                                      │
 │ ⮑ HISTORICAL FINDINGS CORRELATION                                                    │
 │   Connected Finding: finding-1 (TypeScript mismatch in SHA-256 calculation)          │
 │   Status: Corrective fix confirmed; no re-introduction of anti-pattern detected.     │
 └──────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 9. Security & Resource Bounding

1. **Strict Context Bounding**:
   - Limit historical commit comparisons to maximum 5 commits.
   - Limit diff summaries to maximum 2,000 characters per historical commit.
   - Truncate prompt context to 4,000 tokens, well within Qwen's 32K window.
2. **Deterministic Fallback**:
   - If Ollama is offline or times out (>120s), the deterministic risk score (0–100) and evidence tier are persisted, with AI interpretation marked as `UNAVAILABLE_FALLBACK`. The application remains fully functional.
3. **Secret Redaction**:
   - All multi-commit diffs and commit messages pass through `AiSanitizer` before reaching the prompt.
4. **Read-Only Operation**:
   - Phase 13 executes zero remote pushes, zero source code edits, and zero cloud API requests.

---

## 10. Sequential Implementation Stages

The implementation will proceed in 6 verifiable stages:

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐     ┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   STAGE 1   │ ──► │   STAGE 2   │ ──► │   STAGE 3   │ ──► │   STAGE 4   │ ──► │   STAGE 5   │ ──► │   STAGE 6   │
│ DB Schema & │     │ CommitGraph │     │ Historical  │     │ Qwen Prompt │     │ Backend API │     │ Frontend UI │
│ Domain Types│     │ & Blast Rad │     │ Correlation │     │ & Zod Schema│     │ & Services  │     │ Integration │
└─────────────┘     └─────────────┘     └─────────────┘     └─────────────┘     └─────────────┘     └─────────────┘
```

### Stage 1: Domain Modeling & Database Migration 3
- **Objective**: Define shared types and apply SQLite Migration 3.
- **Files**: `packages/shared/src/index.ts`, `packages/backend/src/database/migrations.ts`.
- **Tests**: Add migration execution test verifying table creation and indexes.
- **Acceptance Criteria**: Database initializes clean with 3 migrations applied.

### Stage 2: Deterministic Commit Graph & Impact Engine
- **Objective**: Implement `CommitGraphService` and `ChangeImpactAnalyzer`.
- **Files**: `packages/backend/src/modules/regression/commit-graph.service.ts`, `change-impact-analyzer.ts`.
- **Tests**: Unit tests with synthetic commit trees verifying Jaccard index and domain classification.
- **Acceptance Criteria**: Correctly computes file overlap and blast radius without LLM calls.

### Stage 3: Historical Failure & Finding Correlation
- **Objective**: Connect previous deterministic rule triggers and prior AI findings.
- **Files**: `packages/backend/src/modules/regression/historical-correlation.service.ts`.
- **Tests**: Unit tests verifying matching against `analyses` and `ai_findings`.
- **Acceptance Criteria**: Accurately maps shared files to prior failure categories.

### Stage 4: Local Qwen Regression Prompts & Zod Schema
- **Objective**: Construct high-signal regression prompt and Zod schema validator.
- **Files**: `packages/backend/src/modules/regression/regression-schemas.ts`, `regression-prompts.ts`.
- **Tests**: Unit tests validating valid JSON, schema fallbacks, and prompt injection defense.
- **Acceptance Criteria**: Schema validator parses and normalizes raw model responses without errors.

### Stage 5: Backend Service Orchestration & REST Endpoints
- **Objective**: Implement `RegressionAnalysisService` and register `/api/ai/regression` routes.
- **Files**: `packages/backend/src/modules/regression/regression-analysis.service.ts`, `ai.regression.router.ts`, `app.ts`.
- **Tests**: API route tests via Supertest verifying 200, 400, 404 responses.
- **Acceptance Criteria**: REST API returns complete regression objects with zero test failures.

### Stage 6: Frontend Aurora Regression Intelligence UI
- **Objective**: Add regression risk badges, lineage timeline, and blast radius panels to `AiIntelligenceView.tsx`.
- **Files**: `packages/frontend/src/components/ai/AiIntelligenceView.tsx`, `index.css`.
- **Tests**: Frontend Vitest tests and headless browser visual audit.
- **Acceptance Criteria**: UI displays regression risk indicators, timeline, and blast radius across viewports.

---

## 11. Testing & Acceptance Matrix

| Test Case | Scenario | Expected Outcome |
|---|---|---|
| **Test 1** | Two related commits touching `src/lib/checksum.ts` | Detects 100% file overlap, reports `STRONGLY_SUPPORTED` relationship. |
| **Test 2** | Two unrelated commits (`README.md` vs `checksum.ts`) | Detects 0% overlap, reports `INSUFFICIENT_EVIDENCE` / `LOW` risk. |
| **Test 3** | Commit modifying shared contract (`packages/shared/src/index.ts`) | Classifies blast radius as `CORE_CONTRACTS`, flags `HIGH` architectural impact. |
| **Test 4** | Change touching file with historical `DEP-002` failure | Correlates historical rule ID, assigns `MEDIUM` risk with failure warning. |
| **Test 5** | Reintroduced code matching prior finding | Detects recurring pattern, assigns `HIGH` risk with prior finding ID. |
| **Test 6** | First commit in a repository (no prior commits) | Safely defaults to `INSUFFICIENT_EVIDENCE` without throwing errors. |
| **Test 7** | Ollama offline or timed out | Returns deterministic risk score and evidence tier with fallback flag. |
| **Test 8** | Prompt injection in commit message | Sanitizer neutralizes input; parser adheres strictly to Zod schema. |
| **Test 9** | Regression suite stability | Existing 299 tests continue passing (target: 315+ passing tests). |
| **Test 10**| Blueprint invariant | `blueprint.txt` preserved at exactly 52,298 bytes and 1,138 lines. |

---

## 12. Verification & Next Steps

This document is strictly an architecture and implementation plan.
- **Baseline Git Commit**: `4782634a354f385ab26286de0e9a956dba4d3788` (Verified)
- **Working Tree**: Clean (Verified)
- **`blueprint.txt`**: 52,298 bytes, 1,138 lines (Preserved)
- **Source Code**: Untouched in this planning turn.

**Next Decision Point**: Review and authorize Stage 1 (Domain Modeling & Database Schema) when ready to proceed with Phase 13 development.

