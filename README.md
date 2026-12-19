<div align="center">

  <img src="assets/logo-horizontal.png" alt="Releascope — See the evidence. Ship with confidence." width="100%" />

  <br />
  <br />

  [![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
  [![React](https://img.shields.io/badge/React-18.3-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
  [![Node.js](https://img.shields.io/badge/Node.js-LTS-339933?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org/)
  [![Better-SQLite3](https://img.shields.io/badge/SQLite-WAL%20Mode-003B57?style=for-the-badge&logo=sqlite&logoColor=white)](https://www.sqlite.org/)
  [![AWS S3](https://img.shields.io/badge/AWS-S3%20Evidence%20Vault-FF9900?style=for-the-badge&logo=amazonaws&logoColor=white)](https://aws.amazon.com/s3/)
  [![Ollama](https://img.shields.io/badge/Ollama-Local%20Daemon-white?style=for-the-badge&logo=ollama&logoColor=black)](https://ollama.ai/)
  [![Qwen2.5-Coder](https://img.shields.io/badge/Model-Qwen2.5--Coder%3A3B-blueviolet?style=for-the-badge)](https://github.com/QwenLM/Qwen2.5-Coder)
  [![Vitest](https://img.shields.io/badge/Vitest-477%2F477%20Passed-FCC72B?style=for-the-badge&logo=vitest&logoColor=black)](https://vitest.dev/)
  [![Zero Cloud Egress](https://img.shields.io/badge/Inference-100%25%20Local%20(No%20Cloud%20LLMs)-10B981?style=for-the-badge)](https://github.com/YashwanthNavari/deploypulse-devops)

  <br />

  <h3>Releascope — See the evidence. Ship with confidence.</h3>

  <p align="center">
    <b>Releascope</b> (built on the DeployPulse engineering core) is an intelligent, privacy-first Software Delivery Intelligence &amp; Release Assurance platform that correlates real-time GitHub Actions CI/CD failures, grounds code modifications using directional diff polarity, executes local inference via Ollama (Qwen2.5-Coder), provides tamper-evident release-evidence archival using SHA-256 integrity hashes and Amazon S3 server-side encryption, and enforces hard deterministic policy gates so engineers ship with verified confidence.
  </p>

  <p align="center">
    <a href="#-the-problem--architectural-thesis">The Dilemma</a> •
    <a href="#-tripartite-trust-formula">Trust Boundaries</a> •
    <a href="#-system-architecture">Architecture</a> •
    <a href="#-multi-branch-monitoring-engine-phase-131">Multi-Branch Engine</a> •
    <a href="#-deterministic-47-rule-ground-truth">Deterministic Rules</a> •
    <a href="#-controlled-defect-validation-pr-1">CRC32 Defect Grounding</a> •
    <a href="#-quickstart--installation">Quickstart</a> •
    <a href="#-verification-matrix--test-results">Test Invariants</a>
  </p>

</div>

---

## ⚡ Executive Overview & The Problem

Modern continuous integration produces mountains of log telemetry, but actionable clarity remains difficult to obtain:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                 THE DEVOPS DILEMMA                                     │
├──────────────────────────────────────┬─────────────────────────────────────────────────┤
│ Cloud PR Bots & LLM Wrappers         │ Releascope Local LLM Intelligence               │
├──────────────────────────────────────┼─────────────────────────────────────────────────┤
│ ❌ Proprietary source code leaked to  │ ✅ 100% Local LLM inference via Ollama (zero    │
│    cloud LLMs (SOC2/IP violation)    │    cloud LLM egress; GitHub & optional S3 external)│
├──────────────────────────────────────┼─────────────────────────────────────────────────┤
│ ❌ Inverted Diff Reasoning: Hallucin- │ ✅ Directional Diff Grounding explicitly bounds │
│    ates deleted code as newly added  │    (-) deleted lines vs (+) introduced lines    │
├──────────────────────────────────────┼─────────────────────────────────────────────────┤
│ ❌ Unbounded Authority: Bots blindly │ ✅ Deterministic Policy Gate: Hard override     │
│    approve or push unverified diffs  │    forces CHANGES_REQUESTED if CI is red        │
├──────────────────────────────────────┼─────────────────────────────────────────────────┤
│ ❌ Fragile Single-Branch Pollers     │ ✅ 500-Branch Discovery with ETag HTTP 304      │
│    silently drop non-default branches│    caching & Deletion Guard protection          │
└──────────────────────────────────────┴─────────────────────────────────────────────────┘
```

Releascope bridges the gap between **rigorous deterministic software engineering** and **modern localized language models**. It operates on a bedrock invariant: **AI proposes, deterministic systems validate, and human engineers retain 100% deployment authority.**

---

## 🛡️ Tripartite Trust Formula

Autonomous AI agents that execute merges without deterministic guardrails introduce existential operational vulnerability. DeployPulse codifies an uncompromising, auditable three-pillar lifecycle:

<div align="center">

```
  ┌───────────────────────┐         ┌───────────────────────────────┐         ┌───────────────────────┐
  │  1. QWEN PROPOSES     │   ───►  │  2. DETERMINISTIC VALIDATES   │   ───►  │  3. HUMAN APPROVES    │
  │                       │         │                               │         │                       │
  │ • Local Qwen2.5-Coder │         │ • 47 Pattern Recognition Rules│         │ • Strict Advisory Mode│
  │ • Directional Diff    │         │ • 6-Check Remediation Engine  │         │ • Zero Auto-Merge     │
  │ • Strict JSON Contract│         │ • Hard Policy Gate Override   │         │ • Human Decision Gate │
  └───────────────────────┘         └───────────────────────────────┘         └───────────────────────┘
```

</div>

### The Three Safety Invariants:
1. **Advisory Invariant**: The local AI engine is strictly non-autonomous. It produces diagnostic insights and advisory unified diffs; it has **zero credentials or permissions** to push commits, merge pull requests, or alter remote infrastructure.
2. **Deterministic Precedence**: If GitHub Actions CI indicates a failure or the 47-rule engine isolates a high-severity test regression, the **Policy Gate deterministically overrides** any AI assessment to `CHANGES_REQUESTED`. The AI model can never declare a build `READY_TO_SHIP` while ground-truth CI fails.
3. **6-Check Patch Sanitization**: Every suggested patch is subjected to deterministic lint and syntax verification:
   - Unified diff structure validation (valid `@@` hunk headers).
   - Modified file target alignment (patch strictly modifies files present in the commit diff).
   - Directional polarity check (patch reverses or corrects the offending operator rather than compounding it).
   - Non-empty hunk enforcement.
   - Non-generic advice rejection (must provide actionable code).
   - Bounded hunk line-count limits.

---

## 🏗️ System Architecture

DeployPulse is organized as an enterprise-grade TypeScript monorepo with strict package boundaries, type sharing, and high-performance persistence:

```mermaid
flowchart TD
    subgraph GitHub ["GitHub Infrastructure"]
        GH_C[Git Commits & Diffs]
        GH_B[Branches & Heads]
        GH_R[GitHub Actions Workflows & Logs]
    end

    subgraph Ingestion ["Continuous Ingestion Engine"]
        POL[Poller Daemon (30s Cadence)]
        ETAG[ETag HTTP 304 Cache]
        DISC[Branch Discovery (5-Min TTL / 500 Cap)]
        GUARD[Deletion Guard Filter]
    end

    subgraph Backend ["Releascope Core Backend (Express + TypeScript)"]
        SQL[(Better-SQLite3 WAL + json_each)]
        DET[Deterministic 47-Rule Pattern Engine]
        DIFF[Directional Diff Grounder]
        QUEUE[Bounded AI Queue (Cap 50)]
        S3[AWS S3 Evidence Vault]
    end

    subgraph LocalAI ["Local Machine Boundary (No Egress)"]
        OLLAMA[Ollama Daemon (127.0.0.1:11434)]
        QWEN[Qwen2.5-Coder:3B-Instruct]
    end

    subgraph Gate ["Safety & Policy Layer"]
        VAL[6-Check Remediation Validator]
        GATE[Hard Policy Gate (CHANGES_REQUESTED Override)]
    end

    subgraph Frontend ["React 18 Frontend Console"]
        DASH[Continuous Monitoring Stream]
        AI_VIEW[Ground Truth & Review Engine]
        SPEC_VIEW[Technical Specs & Specs Matrix]
        AUDIT[Audit Explorer & History]
    end

    GH_C & GH_B & GH_R --> POL
    POL <--> ETAG
    POL --> DISC --> GUARD --> SQL
    SQL --> DET
    SQL & DET --> DIFF
    DIFF --> QUEUE
    QUEUE <--> |REST API /api/generate| OLLAMA <--> QWEN
    QUEUE --> VAL --> GATE --> SQL
    GATE --> |AES256 JSON Bundle| S3
    SQL <--> |REST API| Frontend
    Frontend --> |Final Approval| Human[👨‍💻 Human Engineer]
```

---

## 🌿 Multi-Branch Monitoring Engine (Phase 13.1)

Releascope includes a multi-branch monitoring engine engineered for high branch volatility, monorepos, and team pipelines:

* **Autonomous Branch Discovery**: Discovers up to **500 branches** per repository across paginated GitHub endpoints (`per_page=100`, 5-page ceiling).
* **Releascope Deletion Guard**: Network partitions, transient HTTP 5xx errors, or pagination limits **never** falsely mark absent branches as deleted. A branch is only marked `DELETED` when a complete enumeration confirms its absence.
* **Preserved Historical Continuity**: Deleted branches retain their entire observation log, commit telemetry, and audit trail with soft-delete flags (`is_deleted = 1`).
* **Zero-Ingestion Baseline**: First-time branch discovery establishes a clean checkpoint at the branch's current `head_sha` without backfilling or overwhelming the AI analysis queue with historical commits.
* **Per-Branch AI Analysis Policies**:
  - `DEFAULT_BRANCH_ONLY` *(Default)*: Full commit and CI monitoring on all branches; automated local AI analysis queueing runs exclusively on the default branch (`main` / `master`).
  - `ALL_NEW`: Automated AI analysis executes on every newly observed commit across all monitored branches.
  - `MANUAL_ONLY`: CI and commit telemetry streams continuously, but AI analysis requires explicit human click trigger.
* **In-Flight Disablement Safety**: Toggling branch monitoring off immediately aborts in-flight analysis jobs via atomic SQLite transaction rollbacks (`BRANCH_DISABLED`), freeing up worker bandwidth immediately.

---

## 🎯 Deterministic 47-Rule Ground Truth

Releascope does not rely on stochastic LLM reasoning to identify why a build broke. It uses a precision-calibrated **47-rule pattern recognition engine** that extracts ground truth directly from raw runner logs:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                         DETERMINISTIC RULE COVERAGE (47 RULES)                         │
├──────────────────────────────┬─────────────────────────────────────────────────────────┤
│ Rule Category                │ Extracted Telemetry & Forensic Artifacts                │
├──────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Unit & Integration Tests     │ Assertion mismatches, expected vs received values,      │
│                              │ exact file:line stack frames (Vitest, Jest, Mocha, Go)  │
├──────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Compiler & Type Checkers     │ TS2322, TS2345, Rustc borrow checker, GCC/Clang syntax  │
├──────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Linters & Formatting         │ ESLint, Prettier, RuboCop, Checkstyle rule breaches     │
├──────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Timeouts & Deadlocks         │ Async test timeouts (5000ms), hung processes, SIGKILL   │
├──────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Out of Memory (OOM)          │ V8 heap exhaustion, JavaScript heap out of memory       │
├──────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Build Harness Regressions    │ Missing package exports, broken symlinks, bad scripts   │
└──────────────────────────────┴─────────────────────────────────────────────────────────┘
```

---

## ❄️ Winter Hacks 2026 — Simulated Winter Relief Demo & AWS S3 Evidence Vault

### Simulated Winter-Relief Dispatch Scenario
Releascope includes an explicitly labeled simulated scenario (`POST /api/demo/winter-relief`) for `build-bros/winter-relief-dispatch` to demonstrate how release assurance protects seasonal operations:
- **Expected behavior:** An alert triggers when ambient temperature is at or below `0°C` (`temperature <= 0`).
- **Introduced regression:** Changing the condition from `temperature <= 0` to `temperature < 0` misses an alert at exactly `0°C`.
- **Releascope response:** Processes the simulated CI log through the real log normalizer, secret redactor, and 47-rule deterministic analyzer (`TEST_FAILURE` / `TEST_ASSERTION_ERROR`), and returns a simulated `releaseGate.decision: "BLOCKED"` alongside the persisted analysis. It is a controlled simulation, not a deployed emergency-response system.

### AWS S3 Evidence Vault (Implemented, Mock-Tested)
Releascope generates SHA-256 integrity digests for canonical evidence bundles and archives them in Amazon S3 using `AES256` server-side encryption (`@aws-sdk/client-s3`). Retrieval-side integrity verification and S3 Object Lock retention are not currently implemented. The integration is covered by 7 unit and API tests using mocked `S3Client` boundaries; live AWS bucket connectivity and uploads have not been verified with production credentials.

---

## 🔬 Historical Controlled Defect Validation (CRC32 Regression)

The underlying DeployPulse engineering core was also validated against a historical controlled regression on `YashwanthNavari/testingfile` (PR #1, distinct from the Winter Relief demo):

* **The Defect**: Commit `9a224ed` on branch `deploypulse/manual-ai-test` introduced an intentional arithmetic fault into `src/checksum.ts:21`:
  ```diff
  - crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 0xFF];
  + crc = (crc >>> 8) + crcTable[(crc ^ byte) & 0xFF];
  ```
* **The CI Ground Truth**: GitHub Actions workflow run `#129381` failed:
  ```
  AssertionError: expected '0x12345678' to equal '0x4B3B3B3B'
    at checksum.test.ts:18:14
  ```
* **DeployPulse Correlation**:
  1. The 47-rule engine isolated `TEST_FAILURE` (Specificity: 95/100), extracting `Expected: 0x4B3B3B3B` and `Received: 0x12345678`.
  2. The ground truth correlator linked `checksum.test.ts:18` directly to modified source file `src/checksum.ts:21`.
  3. The **Directional Diff Grounder** tagged the addition operator (`+`) as newly introduced and the bitwise XOR (`^`) as the working baseline.
  4. Local **Qwen2.5-Coder:3B** correctly diagnosed that bitwise XOR was mistakenly replaced with arithmetic addition and proposed restoring `^`.
  5. The **Remediation Validator** scored the patch 6/6.
  6. The **Deterministic Policy Gate** locked the commit status to `CHANGES_REQUESTED` until a human engineer verified and approved the change.

---

## 📦 Monorepo Structure

```
deploypulse/
├── assets/
│   └── banner.svg                     # High-fidelity animated SVG banner
├── docs/                              # Formal Phase 12-13 architecture & audit reports
│   ├── PHASE_12_ACCEPTANCE_REPORT.md
│   ├── PHASE_13_0_IMPLEMENTATION_REPORT.md
│   ├── PHASE_13_1_CLOSURE_SUMMARY.md
│   └── PHASE_13_1_STEP_5_VERIFICATION_REPORT.md
├── packages/
│   ├── shared/                        # Shared TypeScript contracts, DTOs & schemas
│   │   └── src/index.ts
│   ├── backend/                       # Express, SQLite WAL & Local AI Ingestion Core
│   │   ├── src/
│   │   │   ├── database/              # SQLite migrations (001-006) & repositories
│   │   │   ├── middleware/            # Error handling, rate limits & sanitizers
│   │   │   ├── modules/ai/            # Qwen prompts, diff grounder & remediation validator
│   │   │   ├── routes/                # REST endpoints for monitoring, runs & AI
│   │   │   └── services/              # GitHub poller, log normalizer & 47-rule analyzer
│   │   └── dist/
│   └── frontend/                      # React 18.3 Editorial Precision UI & Command Center
│       ├── public/                    # Favicons, webmanifest & icons
│       ├── src/
│       │   ├── components/ai/         # Ground truth presentation & diff viewers
│       │   ├── components/landing/    # Light editorial product landing page
│       │   ├── components/monitoring/ # Real-time telemetry stream & branch drawer
│       │   ├── router/                # Client-side history routing
│       │   └── index.css              # Editorial Precision token system
│       └── dist/
├── scripts/
│   └── check_db_isolation.cjs         # Zero-leakage verification harness
├── blueprint.txt                      # Immutable engineering blueprint (52,298 bytes)
└── package.json                       # Monorepo workspaces configuration
```

---

## 🚀 Quickstart & Installation

### Prerequisites
* **Node.js**: A currently supported LTS release (`^20.0.0` or `^22.0.0`).
* **Ollama**: Locally installed and running on `http://127.0.0.1:11434`.
* **Model**: Download Qwen2.5-Coder:
  ```bash
  ollama pull qwen2.5-coder:3b
  ```

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/YashwanthNavari/deploypulse-devops.git
cd deploypulse-devops
npm install
```

### 2. Environment Configuration
Create a `.env` file in the root directory:
```env
PORT=3001
GITHUB_TOKEN=your_fine_grained_github_pat
GITHUB_POLL_INTERVAL_SECONDS=30
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=qwen2.5-coder:3b
DATABASE_PATH=data/deploypulse.sqlite
AWS_REGION=us-east-1
AWS_S3_BUCKET=
```

### 3. Build Monorepo
Compile `@deploypulse/shared`, `@deploypulse/backend`, and `@deploypulse/frontend`:
```bash
npm run build
```

### 4. Execute Full Test Suite
Verify that all 477 unit, integration, and security tests pass:
```bash
# Run backend tests (403 tests)
npm run test --workspace=@deploypulse/backend

# Run frontend tests (74 tests)
npm run test --workspace=@deploypulse/frontend
```

### 5. Launch Releascope
```bash
# Start backend server daemon (serves API & pre-compiled frontend on port 3001)
node packages/backend/dist/server.js
```
Open **`http://localhost:3001`** in your browser to access the landing page and launch the command center.

---

## 📊 Comprehensive Technical Specifications

| Parameter | Specification | Verification & Notes |
|---|---|---|
| **AI Inference Model** | `qwen2.5-coder:3b-instruct` | Runs locally via Ollama REST API; zero cloud LLM egress (GitHub API & optional S3 archival communicate externally) |
| **Decoding Temperature** | `0.1` | Deterministic, low-variance code patch suggestions |
| **Commit Polling Cadence** | `30s` | Continuous background polling with conditional ETags |
| **Branch Discovery TTL** | `5 minutes (300,000ms)` | Decoupled discovery timer; does not stall commit ingestion |
| **Branch Ceiling** | `500 branches` per repository | Enforces bounded pagination with Deletion Guard safety |
| **Persistence Layer** | `Better-SQLite3` with WAL Mode | Instant synchronous writes; exact `json_each` querying |
| **Database Migrations** | `001_initial_schema` to `006_multibranch` | Automated schema versioning and index optimization |
| **AI Queue Capacity** | `50 jobs` maximum | Drops gracefully to `SKIPPED_QUEUE_FULL` during bursts |
| **Deterministic Rules** | `47 active rules` | Extracts unit test assertions, timeouts, AST errors |
| **Remediation Validator** | `6 deterministic checks` | Validates unified diff syntax, hunk scope, polarity |

---

## 🧪 Verification Matrix & Test Results

```
========================================================================================
RELEASCOPE TEST VERIFICATION SUITE — 477 / 477 PASSING (100%)
========================================================================================
Suite                                       Test Files      Passed Tests    Status
----------------------------------------------------------------------------------------
@deploypulse/backend (Express & SQLite)     41 files        403 tests       PASS
@deploypulse/frontend (React 18.3 & Router) 12 files         74 tests       PASS
----------------------------------------------------------------------------------------
TOTAL MONOREPO TEST COVERAGE                53 files        477 tests       100% PASS
========================================================================================
```

### Project Invariant Guarantees:
- **Zero SQLite Test Leakage**: Verified by `scripts/check_db_isolation.cjs` (0 E2E records in persistent database).
- **Blueprint Preservation**: `blueprint.txt` preserved at exactly **52,298 bytes** (SHA `bd819ceb48ab3fbbe8ae8d8f653a34dae6f6fb7a`).
- **Controlled Regression PR #1**: Remained untouched as open draft PR on `YashwanthNavari/testingfile`.

---

## 🗺️ Product Roadmap & Milestones

- [x] **Phase 12.6**: Ground-Truth Presentation & Controlled Defect Verification *(Frozen Baseline)*
- [x] **Phase 13.0**: Editorial Command Center & Interactive Console Previews *(Frozen Baseline)*
- [x] **Phase 13.1**: Multi-Branch Discovery, Deletion Guard & AI Policies *(Frozen Baseline)*
- [ ] **Phase 13.2**: Pull Request Telemetry & Corroboration Engine *(Planned)*
- [ ] **Phase 13.3**: Multi-Model Cross-Validation & Ensemble Scoring *(Planned)*
- [ ] **Phase 13.4**: Dependency Change Analysis & CVE Security Auditing *(Planned)*

---

## 📜 License & Intellectual Property

Distributed under the **MIT License**. See `LICENSE` for details.

```
Copyright (c) 2026 Yashwanth Navari.
Releascope (built on the DeployPulse engineering core) is an open-source software delivery intelligence project engineered for deterministic CI/CD diagnostics and human-controlled release gates. Current scope targets single-team or controlled network deployments (multi-user auth/authz is not implemented).
```
