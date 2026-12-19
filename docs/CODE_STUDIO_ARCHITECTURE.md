# DeployPulse — Code Studio: Architecture Specification

**Document Version:** 1.0.0  
**Phase:** Code Studio Workspace  
**Status:** Architecture Proposal (Milestone 0)  
**Author:** Antigravity Engineering  
**Baseline Compatibility:** Preserves Phase 12.6, 13.0, and 13.1 Frozen Baselines  

---

## 1. Executive Summary & Objective

DeployPulse currently provides deterministic continuous integration failure diagnostics, real-time multi-branch monitoring, and directional commit diff analysis. **Code Studio** introduces a dedicated, independently governed AI-powered software development workspace within DeployPulse.

Code Studio enables developers to:
1. Connect to accessible GitHub repositories using existing server-managed read-only credentials.
2. Lazy-load and navigate full repository directory trees across multiple branches.
3. Open, inspect, and edit source files in a professional **Monaco Code Editor** with multi-tab support and dirty-state tracking.
4. Interact with a localized AI Code Assistant powered by `qwen2.5-coder:3b` via Ollama (`http://127.0.0.1:11434`).
5. Execute file-level and repository-level code quality analyses across 9 distinct categories.
6. Propose structured code patches and review changes side-by-side in a Git-style diff interface.
7. Accept or reject modifications into an isolated **Local Working Copy** without altering the remote GitHub repository.
8. Execute static validation checks (TypeScript diagnostics, ESLint rules, syntax parsing) before manual human sign-off.

### Core Safety Tenet
$$\text{Qwen Proposes} \longrightarrow \text{Deterministic Systems Validate} \longrightarrow \text{Human Approves}$$

Under no circumstances does Code Studio mutate remote repositories directly, commit code without authorization, or execute arbitrary repository binaries on the host machine.

---

## 2. Platform Preservation & Architectural Boundaries

Code Studio is designed as an additive workspace that does not modify, destabilize, or refactor frozen platform features:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                 DEPLOYPULSE MONOREPO                                   │
├──────────────────────────────────────────────────────┬─────────────────────────────────┤
│ FROZEN CORE ENGINE (Untouched & Invariant)           │ CODE STUDIO WORKSPACE (Additive)│
├──────────────────────────────────────────────────────┼─────────────────────────────────┤
│ • Phase 12.6: Ground-truth CI correlation            │ • Route: /app/code-studio       │
│ • Phase 13.0: Editorial light landing page & router  │ • Server API: /api/code-studio/*│
│ • Phase 13.1: 500-branch discovery & Deletion Guard  │ • Isolated Local Working Copies │
│ • 47 Deterministic Regex/AST pattern rules           │ • Monaco Multi-Tab Editor       │
│ • 30s Polling background monitor & SQLite WAL        │ • Contextual Qwen Code Assistant│
│ • Immutable blueprint.txt (52,298 bytes)             │ • Structured Patch Lab & Diffs  │
│ • Zero modification to PR #1 on testingfile          │ • Additive Migration 007        │
└──────────────────────────────────────────────────────┴─────────────────────────────────┘
```

---

## 3. Four-Panel Workspace Layout

The user interface at route `/app/code-studio` is structured into four coordinated panels designed for high information density, dark-first visual ergonomics, and responsive pane resizing.

```
┌──────────────────────────────────────────────────────────────────────────────────────────────┐
│ TOP NAVIGATION BAR: Breadcrumb | Branch Switcher | Sync Status | Local Changes (Dirty Count) │
├───────────────┬──────────────────────────────────────────────┬───────────────────────────────┤
│ PANEL A       │ PANEL B                                      │ PANEL C                       │
│ Repository    │ Monaco Code Editor                           │ AI Code Assistant             │
│ Explorer      │                                              │                               │
│               │ [Tabs: checksum.ts* | index.ts | types.ts]   │ Grounded Context:             │
│ • Repo Select │                                              │ • Active: checksum.ts:18-24   │
│ • Branch Pick │ 18 export function crc32(...) {              │ • Branch: main                │
│ • Tree View   │ 19   let crc = 0xFFFFFFFF;                   │                               │
│ • Search File │ 20   for (let i = 0; i < len; i++) {         │ Prompt Action Chips:          │
│ • File Meta   │ 21     crc = (crc >>> 8) ^ table[...];       │ [Explain] [Find Bugs] [Fix]   │
│ • Icon Grid   │ 22   }                                       │ [Refactor] [Generate Tests]   │
│               │ 23   return (crc ^ 0xFFFFFFFF) >>> 0;        │                               │
│               │ 24 }                                         │ Conversational Stream:        │
│               │                                              │ User: Explain XOR logic       │
│               │                                              │ Qwen: In CRC-32, the XOR...   │
├───────────────┴──────────────────────────────────────────────┴───────────────────────────────┤
│ PANEL D: Analysis & Change Review Workspace (Collapsible Bottom Drawer)                     │
│ [Findings (3)] | [Recommendations] | [AI Changes (1)] | [Diff Review] | [Validation] | [Log] │
│ • Target: src/checksum.ts | Type: Bug Fix | Status: PENDING REVIEW | Validator: PASS (6/6)   │
│ [Accept Change] [Reject Change] [Revert to Original] [Run Static Validation]                 │
└──────────────────────────────────────────────────────────────────────────────────────────────┘
```

### Detailed Panel Responsibilities

#### Panel A — Repository Explorer (Left Sidebar, 280px–360px)
* **Repository Picker**: Dropdown of accessible repositories populated from server-side GitHub account integration.
* **Branch Switcher**: Dropdown populated from `monitored_branches` or live GitHub branch API.
* **Directory Tree**: Recursive hierarchical file tree with collapsible directories and file extension icons (TS, JS, PY, JSON, YAML, MD, etc.).
* **Lazy Loading**: File blobs are only fetched when explicitly opened in the editor; directory trees are loaded via GitHub Git Trees API (`recursive=1` with 100,000 entry ceiling).
* **Search Filter**: Client-side fuzzy path filter across loaded tree items.
* **Repository Header Card**: Displays owner, repository name, primary language, star count, last commit date, visibility (`public`/`private`), and ETag cache status.

#### Panel B — Monaco Code Editor (Center, Flexible Width)
* **Editor Core**: Monaco Editor integration (`@monaco-editor/react`).
* **Multi-Tab Management**: Tab strip supporting multiple simultaneous open files, active tab indicator, and dirty dot (`●`) for unsaved modifications.
* **Language Support**: Dynamic language binding based on file extensions (TypeScript, JavaScript, Python, Go, Rust, Java, C/C++, HTML, CSS, JSON, YAML, Markdown, SQL).
* **Mode Toggle**: Instant switching between **Read-Only Mode** (original repository state) and **Local Edit Mode** (editable local working copy).
* **Editor Utilities**: Line numbers, code folding, minimap toggle, search/replace, keyboard shortcuts (Ctrl/Cmd+S, Ctrl/Cmd+F), and dark-first high-contrast theme.

#### Panel C — AI Code Assistant (Right Sidebar, 340px–420px)
* **Context Assembly Engine**: Dynamically captures active file path, selected line numbers, selected code snippet, and surrounding context.
* **Prompt Strategy Chips**: Pre-engineered high-specificity prompt templates:
  - *Explain Code*: Technical explanation of algorithmic complexity, invariants, and edge cases.
  - *Find Bugs*: Static defect hunting for null pointer dereferences, off-by-one errors, and resource leaks.
  - *Propose Fix*: Generation of minimal surgical patches adhering to the structured JSON patch schema.
  - *Refactor Function*: Readability and structural decomposition without changing external behavior.
  - *Generate Unit Tests*: Unit test generation tailored to the target language and testing framework.
* **Conversational Stream**: History-aware conversation loop bounded by strict token budgets.
* **Evidence Attribution**: Clear distinction between Qwen suggestions, deterministic static rules, and verified ground truth.

#### Panel D — Analysis & Change Review Workspace (Bottom Drawer, 240px–380px)
* **Findings Tab**: Categorized diagnostic findings table (Correctness, Security, Performance, Maintainability, Architecture).
* **Recommendations Tab**: Actionable architectural and algorithmic improvement steps.
* **AI Changes Tab**: Inventory of AI-proposed file modifications with metadata, risk assessments, and targeted line numbers.
* **Diff Review Tab**: Side-by-side or unified diff comparison displaying original repository content versus proposed modifications.
* **Validation Lab Tab**: Static check results (syntax verification, TypeScript check, ESLint rule enforcement, patch integrity).
* **History Tab**: Comprehensive audit trail of accepted, rejected, and reverted edits within the active workspace.

---

## 4. Local Working Copy & Patch Lifecycle Architecture

To protect user repositories and uphold the safety invariant, Code Studio introduces an **isolated Local Working Copy engine**.

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                              LOCAL WORKING COPY LIFECYCLE                              │
└────────────────────────────────────────────────────────────────────────────────────────┘

  GitHub Repository (Remote)
          │
          │ [1. Read-Only Tree & Blob Ingestion]
          ▼
  Workspace Baseline Snapshot (Immutable SQLite Record)
          │
          ├────────────────────────────────────────┬─────────────────────────────────────┐
          ▼                                        ▼                                     ▼
   [Manual User Edit]                    [AI Proposed Patch]                   [File Addition/Deletion]
          │                                        │                                     │
          │                                  [Validator]                                 │
          │                                        │                                     │
          │                               [Diff Review Gate]                             │
          │                                        │                                     │
          ▼                                        ▼                                     ▼
  Local Working Copy Staging (Mutable In-Memory / SQLite State) ◄────────────────────────┘
          │
          ├──────────────────────────────────────────────────────────────────────┐
          ▼                                                                      ▼
  [Run Static Validation]                                              [Discard Changes / Revert]
  (Syntax, TS diagnostics, ESLint)                                     (Restores Immutable Baseline)
          │
          ▼
  Verified Local Artifacts (Ready for Human Developer Export)
```

### Invariant Rules for Local Changes
1. **Zero Remote Egress**: All edits, additions, and deletions exist strictly inside DeployPulse's local SQLite database and memory state. No write calls are dispatched to GitHub.
2. **Immutable Baseline**: When a repository and branch are opened, the baseline commit SHA and file contents are preserved as the ground truth comparator.
3. **Reversibility**: Any modified file can be instantly reverted to its baseline state with a single click, completely removing unstaged or staged deltas.
4. **Stale Patch Detection**: If a user modifies a file manually after Qwen proposes a patch for that file, the patch is automatically flagged as `STALE_BASE_MODIFIED` and cannot be applied without re-generating against the new base.

---

## 5. AI Code Analysis & Generation Engine

Code Studio features a dedicated analysis pipeline decoupled from the existing CI-failure analyzer.

### 5.1 Analysis Categorization & Severity Schema

| Category | Scope | Primary Detection Method |
|---|---|---|
| **CORRECTNESS** | Logic bugs, null safety, type mismatches, division by zero | Deterministic static checks + Qwen verification |
| **SECURITY** | Injection risks, unvalidated inputs, hardcoded secrets | Regex secret detectors + Qwen contextual audit |
| **PERFORMANCE** | Memory allocations, unbounded loops, unindexed queries | Deterministic AST parsing + Qwen optimization |
| **MAINTAINABILITY**| Cyclomatic complexity, dead code, code duplication | Static AST metrics + Qwen refactoring guidance |
| **ARCHITECTURE** | Circular imports, layer bleeding, missing abstractions | Import dependency graph + Qwen synthesis |
| **TESTING** | Untested edge cases, missing assertions, mock issues | Test file mapper + Qwen test generation |

### 5.2 Structured Patch Response Schema (Zod Contract)

All AI code modification proposals must conform to the following strict Zod schema; raw, unstructured text is rejected by the backend:

```typescript
export const CodeStudioPatchFileSchema = z.object({
  path: z.string().min(1),
  action: z.enum(['MODIFY', 'CREATE', 'DELETE']),
  originalContent: z.string().optional(),
  modifiedContent: z.string(),
  unifiedDiff: z.string(),
  reason: z.string().min(10),
  evidence: z.string(),
  startLine: z.number().int().positive().optional(),
  endLine: z.number().int().positive().optional()
});

export const CodeStudioPatchProposalSchema = z.object({
  operation: z.enum(['FIX', 'REFACTOR', 'OPTIMIZE', 'TEST_GEN', 'DOCUMENTATION', 'SECURITY']),
  summary: z.string().min(10),
  explanation: z.string().min(20),
  files: z.array(CodeStudioPatchFileSchema).min(1).max(10),
  risks: z.array(z.string()),
  limitations: z.array(z.string()),
  requiresValidation: z.boolean().default(true)
});
```

---

## 6. Static Validation Lab Architecture

DeployPulse enforces a **Static-First Validation Policy**. Arbitrary shell commands, uncontrolled `eval`, and uncontained test runners are strictly prohibited on the host.

### Supported Static Checks
1. **Diff Syntax Integrity**: Verifies that generated unified diffs adhere to valid GNU diff format with consistent line offsets and headers.
2. **File Boundary Enforcement**: Confirms that all target files exist within the workspace and do not traverse outside the root.
3. **JSON / YAML Linting**: Validates syntax correctness of configuration and manifest files.
4. **TypeScript Syntax & Diagnostics**: In-memory TypeScript AST parsing via the TypeScript compiler API (`ts.createSourceFile` and transpile checks) to catch compiler errors without invoking host shell processes.
5. **Language Syntax Linting**: Uses language-specific parser tokens to verify syntax tree closure.

*Note on Execution Sandboxing*: Dynamic test execution (e.g. running `npm test` or `pytest`) remains **disabled** until a formal containerized execution boundary (Docker or gVisor sandbox with CPU/RAM/network caps) is verified and authorized.

---

## 7. Database Architecture (Migration 007)

Code Studio persists workspaces, snapshots, file changes, and analysis findings in SQLite via additive migration `007_code_studio`.

```sql
-- Migration 007: Code Studio Persistence Layer

-- 1. Code Studio Workspaces
CREATE TABLE IF NOT EXISTS code_workspaces (
  id TEXT PRIMARY KEY,
  repo_id INTEGER NOT NULL,
  repo_owner TEXT NOT NULL,
  repo_name TEXT NOT NULL,
  branch_name TEXT NOT NULL,
  base_commit_sha TEXT NOT NULL,
  title TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (repo_id) REFERENCES monitored_repositories(repo_id) ON DELETE CASCADE
);

-- 2. Workspace File Baselines (Immutable cache of fetched blobs)
CREATE TABLE IF NOT EXISTS code_workspace_files (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  file_path TEXT NOT NULL,
  blob_sha TEXT NOT NULL,
  file_size INTEGER NOT NULL,
  encoding TEXT NOT NULL DEFAULT 'utf-8',
  baseline_content TEXT NOT NULL,
  created_at TEXT NOT NULL,
  CONSTRAINT uq_workspace_file UNIQUE (workspace_id, file_path),
  FOREIGN KEY (workspace_id) REFERENCES code_workspaces(id) ON DELETE CASCADE
);

-- 3. Local File Changes (Mutable working-copy layer)
CREATE TABLE IF NOT EXISTS code_file_changes (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  file_path TEXT NOT NULL,
  change_type TEXT NOT NULL, -- 'MODIFIED', 'ADDED', 'DELETED'
  working_content TEXT NOT NULL,
  diff_text TEXT,
  is_staged INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CONSTRAINT uq_workspace_change UNIQUE (workspace_id, file_path),
  FOREIGN KEY (workspace_id) REFERENCES code_workspaces(id) ON DELETE CASCADE
);

-- 4. Code Studio Analysis Sessions
CREATE TABLE IF NOT EXISTS code_analysis_sessions (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  session_type TEXT NOT NULL, -- 'FILE', 'REPOSITORY', 'SELECTION'
  target_file TEXT,
  model_name TEXT NOT NULL DEFAULT 'qwen2.5-coder:3b',
  status TEXT NOT NULL DEFAULT 'COMPLETED', -- 'QUEUED', 'RUNNING', 'COMPLETED', 'FAILED'
  summary TEXT NOT NULL,
  findings_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES code_workspaces(id) ON DELETE CASCADE
);

-- 5. Code Studio Findings
CREATE TABLE IF NOT EXISTS code_analysis_findings (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  category TEXT NOT NULL,
  severity TEXT NOT NULL,
  title TEXT NOT NULL,
  file_path TEXT NOT NULL,
  line_start INTEGER,
  line_end INTEGER,
  evidence TEXT NOT NULL,
  explanation TEXT NOT NULL,
  suggested_action TEXT NOT NULL,
  detection_source TEXT NOT NULL, -- 'STATIC_ANALYZER', 'QWEN_INTERPRETATION'
  created_at TEXT NOT NULL,
  FOREIGN KEY (session_id) REFERENCES code_analysis_sessions(id) ON DELETE CASCADE
);

-- 6. Code Studio AI Conversations
CREATE TABLE IF NOT EXISTS code_ai_conversations (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  role TEXT NOT NULL, -- 'user', 'assistant', 'system'
  content TEXT NOT NULL,
  context_file TEXT,
  context_lines TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES code_workspaces(id) ON DELETE CASCADE
);

-- 7. Code Studio Generated Patches & Reviews
CREATE TABLE IF NOT EXISTS code_generated_patches (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  operation TEXT NOT NULL,
  target_file TEXT NOT NULL,
  patch_diff TEXT NOT NULL,
  validation_status TEXT NOT NULL DEFAULT 'PENDING', -- 'PENDING', 'VALID', 'INVALID'
  review_status TEXT NOT NULL DEFAULT 'PENDING', -- 'PENDING', 'ACCEPTED', 'REJECTED'
  rejection_reason TEXT,
  created_at TEXT NOT NULL,
  reviewed_at TEXT,
  FOREIGN KEY (workspace_id) REFERENCES code_workspaces(id) ON DELETE CASCADE
);

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_code_workspaces_repo ON code_workspaces (repo_id, branch_name);
CREATE INDEX IF NOT EXISTS idx_code_workspace_files_path ON code_workspace_files (workspace_id, file_path);
CREATE INDEX IF NOT EXISTS idx_code_file_changes_path ON code_file_changes (workspace_id, file_path);
CREATE INDEX IF NOT EXISTS idx_code_findings_session ON code_analysis_findings (session_id);
CREATE INDEX IF NOT EXISTS idx_code_findings_severity ON code_analysis_findings (severity);
CREATE INDEX IF NOT EXISTS idx_code_ai_conv_workspace ON code_ai_conversations (workspace_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_code_patches_workspace ON code_generated_patches (workspace_id, review_status);
```

---

## 8. REST API Specification (`/api/code-studio/*`)

All Code Studio endpoints are mounted under `/api/code-studio` and leverage the existing `GitHubClient`, `OllamaClient`, and database layer.

| Method | Endpoint | Description | Request Body / Query | Response DTO |
|---|---|---|---|---|
| `GET` | `/api/code-studio/repositories` | List accessible repositories with metadata | `?page=1&perPage=25` | `CodeStudioRepoListResponse` |
| `GET` | `/api/code-studio/repositories/:repoId/branches` | Fetch repository branches | — | `BranchListResponse` |
| `POST` | `/api/code-studio/workspaces` | Create or open a local working copy workspace | `{ repoId, branch }` | `CodeWorkspaceDTO` |
| `GET` | `/api/code-studio/workspaces/:workspaceId/tree` | Fetch recursive directory tree | — | `CodeTreeResponse` |
| `GET` | `/api/code-studio/workspaces/:workspaceId/file` | Retrieve baseline or working file content | `?path=src/app.ts` | `CodeFileContentResponse` |
| `PUT` | `/api/code-studio/workspaces/:workspaceId/file` | Save manual user edits to local working copy | `{ path, content }` | `CodeFileSaveResponse` |
| `POST` | `/api/code-studio/workspaces/:workspaceId/revert` | Revert file(s) to immutable baseline | `{ path }` or `{ all: true }` | `CodeRevertResponse` |
| `GET` | `/api/code-studio/workspaces/:workspaceId/changes` | Get all modified, added, and deleted files | — | `WorkspaceChangesResponse` |
| `POST` | `/api/code-studio/workspaces/:workspaceId/ai/chat` | Conversational assistant with bounded context | `{ message, context: { path, selection } }` | `CodeStudioChatResponse` |
| `POST` | `/api/code-studio/workspaces/:workspaceId/ai/analyze-file` | Run structured static + AI file analysis | `{ path }` | `CodeFileAnalysisResponse` |
| `POST` | `/api/code-studio/workspaces/:workspaceId/ai/propose-patch` | Request structured modification patch | `{ path, operation, prompt, selection }` | `PatchProposalResponse` |
| `POST` | `/api/code-studio/workspaces/:workspaceId/patches/:patchId/apply` | Accept and apply patch to local working copy | — | `PatchApplyResponse` |
| `POST` | `/api/code-studio/workspaces/:workspaceId/patches/:patchId/reject` | Reject patch proposal with reason | `{ reason? }` | `PatchRejectResponse` |
| `POST` | `/api/code-studio/workspaces/:workspaceId/validate` | Run in-memory static validation lab | `{ paths? }` | `ValidationLabReportResponse` |

---

## 9. Failure Handling & Resilience Matrix

| Failure Mode | Detection | Mitigation & Fallback |
|---|---|---|
| **GitHub Rate Limit Exceeded** | HTTP 403 with `x-ratelimit-remaining: 0` | Return standard rate-limit envelope with `resetTime`; serve cached tree and blob state from SQLite. |
| **Ollama Daemon Offline / Model Missing** | Health probe failure (`ECONNREFUSED` / `MODEL_MISSING`) | Display clear offline banner in Panel C with instruction to run `ollama serve` and `ollama pull qwen2.5-coder:3b`; disable AI actions without disabling code editing. |
| **Qwen Inference Timeout** | 120,000ms request timeout | Abort request safely; notify user that context was too large or model hung; discard incomplete tokens. |
| **Malformed AI Patch JSON** | Zod schema parse failure | Automatic single-retry with corrective schema prompt; if still malformed, reject patch with actionable error. |
| **Oversized Repository Tree (>10,000 files)** | GitHub Git Trees response check | Truncate deep node traversal; load subdirectories on-demand via blob lookup. |
| **Binary or Minified File Opened** | Extension check & null-byte scan | Display read-only binary badge: *"Binary or minified file cannot be edited in Code Studio"*. |
| **Concurrent Discard / Revert** | SQLite transaction boundary | Atomic rollback of `code_file_changes` and restoration of baseline text. |

