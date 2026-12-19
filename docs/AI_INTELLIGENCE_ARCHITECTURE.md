# DeployPulse — AI Commit Intelligence Architecture

DeployPulse Commit Intelligence is an autonomous engineering review and telemetry correlation platform powered by a locally running Large Language Model: **Qwen2.5-Coder-3B-Instruct** (`qwen2.5-coder:3b`) via **Ollama**.

---

## 1. High-Level System Architecture

```mermaid
flowchart TD
    GH[GitHub API<br/>Commits & Diffs] -->|30s Poller or Manual| Mon[Repository Monitor / Direct Trigger]
    Mon -->|New Commit Detected| Queue[AI Analysis Queue<br/>Concurrency: 1, SQLite Backed]
    Queue --> Sanitizer[AI Sanitizer<br/>Token Redaction & Diff Truncation]
    Sanitizer --> Prompt[Prompt Builder<br/>Commit Metadata + Diffs + 47-Rule Logs]
    Prompt --> Ollama[Local Ollama Daemon<br/>127.0.0.1:11434<br/>qwen2.5-coder:3b]
    Ollama --> Validator[JSON Validator & Normalizer]
    Validator --> SQLite[(SQLite WAL Storage<br/>ai_commit_analyses & ai_findings)]
    GH_CI[GitHub Actions CI<br/>47-Rule Runner Logs] -.->|Correlates Failures| SQLite
    SQLite --> REST[REST API /api/ai/*]
    REST --> UI[DeployPulse Aurora UI<br/>Interactive AI Intelligence Workspace]
```

---

## 2. Core Subsystems

### 2.1 Local Inference Engine (`OllamaClient`)
- **Model:** `qwen2.5-coder:3b` (Qwen2.5-Coder-3B-Instruct, ~1.9 GB download, ~2.5 GB RAM).
- **Binding:** `http://127.0.0.1:11434` (Strict local loopback only; zero telemetry sent to external third parties).
- **Endpoint:** `POST /api/chat` with `format: "json"` and `options.temperature: 0.1` to enforce deterministic, schema-compliant JSON output.
- **Resilience:** Health check probes via `GET /api/tags`, exponential backoff retries, and configurable request timeouts (`OLLAMA_TIMEOUT_MS`).

### 2.2 Security & Data Boundary (`AiSanitizer`)
- **Secret Redaction:** Automatically scans and strips credentials before sending prompts to the LLM:
  - GitHub Classic PATs (`ghp_...`) and Fine-Grained PATs (`github_pat_...`)
  - AWS Access Keys (`AKIA...`) and Secret Keys
  - Slack Tokens, Bearer Tokens, and SSH/RSA Private Keys
  - Generic password assignments in config files
- **Diff Budgeting:** Enforces `AI_ANALYSIS_MAX_DIFF_BYTES` (default: 100,000 bytes) and `AI_ANALYSIS_MAX_FILES` (default: 25). Prioritizes core source code files over generated lockfiles (`package-lock.json`, `pnpm-lock.yaml`, `yarn.lock`) and minified assets.
- **Prompt Injection Defense:** Strips control fences (`<system>`, `</system>`, ```system`) to prevent malicious commits from altering reviewer instructions.

### 2.3 Two-Tier Diagnostic Integration
DeployPulse deliberately combines two specialized analysis engines:
1. **Deterministic 47-Rule Engine:** Classifies raw runner logs with line-exact precision into 10 failure categories (Dependency, Test, Build, Lint, Docker, Config, Permissions, Network, Resource, Unknown).
2. **LLM Semantic Reviewer (`Qwen2.5-Coder`):** Analyzes the actual code changes, identifying subtle bugs, logic errors, architectural anti-patterns, and correlates code edits directly with diagnosed CI runner failures.

### 2.4 Asynchronous Worker Queue (`AiQueueService`)
- Operates with **concurrency: 1** to prevent overloading local hardware resources (GPU/CPU/RAM).
- Persistent queue backed by SQLite table `ai_analysis_jobs` (`PENDING` -> `RUNNING` -> `COMPLETED` / `FAILED`).
- Non-blocking: background repository monitoring cycles continue uninterrupted while the AI queue processes commits independently.
- Idempotency: `(repo_id, commit_sha)` unique constraint prevents duplicate inference on identical commits.

---

## 3. Database Schema (Migration `003_ai_commit_intelligence`)

```sql
CREATE TABLE IF NOT EXISTS ai_analysis_jobs (
  id TEXT PRIMARY KEY,
  repo_id INTEGER NOT NULL,
  repo_owner TEXT NOT NULL,
  repo_name TEXT NOT NULL,
  commit_sha TEXT NOT NULL,
  status TEXT NOT NULL,
  error TEXT,
  created_at TEXT NOT NULL,
  started_at TEXT,
  completed_at TEXT
);

CREATE TABLE IF NOT EXISTS ai_commit_analyses (
  id TEXT PRIMARY KEY,
  repo_id INTEGER NOT NULL,
  repo_owner TEXT NOT NULL,
  repo_name TEXT NOT NULL,
  commit_sha TEXT NOT NULL,
  parent_sha TEXT,
  branch TEXT NOT NULL,
  commit_message TEXT NOT NULL,
  author_name TEXT NOT NULL,
  commit_timestamp TEXT NOT NULL,
  model_name TEXT NOT NULL,
  model_version TEXT NOT NULL,
  lifecycle_stage TEXT NOT NULL,
  commit_summary_json TEXT NOT NULL,
  functional_changes_json TEXT NOT NULL,
  architecture_review_json TEXT NOT NULL,
  ci_status TEXT NOT NULL,
  ci_workflow_name TEXT,
  ci_run_id INTEGER,
  ci_job_failures_count INTEGER DEFAULT 0,
  deterministic_correlation_json TEXT,
  deployment_status TEXT NOT NULL,
  deployment_environment TEXT,
  deployment_details TEXT,
  final_assessment_json TEXT NOT NULL,
  limitations_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(repo_id, commit_sha)
);

CREATE TABLE IF NOT EXISTS ai_findings (
  id TEXT PRIMARY KEY,
  analysis_id TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  severity TEXT NOT NULL,
  confidence TEXT NOT NULL,
  file_path TEXT NOT NULL,
  line_start INTEGER,
  line_end INTEGER,
  evidence TEXT NOT NULL,
  explanation TEXT NOT NULL,
  why_it_matters TEXT,
  recommendation TEXT NOT NULL,
  suggested_patch TEXT,
  verification_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (analysis_id) REFERENCES ai_commit_analyses(id) ON DELETE CASCADE
);
```

