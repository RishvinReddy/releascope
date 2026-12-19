# DeployPulse — Code Studio: Implementation Plan & Milestone Roadmap

**Document Version:** 1.0.0  
**Phase:** Code Studio Workspace  
**Status:** Implementation Proposal (Milestone 0)  
**Author:** Antigravity Engineering  
**Prerequisites:** All Phase 12.6, 13.0, and 13.1 tests passing (451/451)  

---

## 1. Phased Implementation Sequence

To avoid destabilizing the functioning DeployPulse platform, Code Studio is partitioned into **8 sequential, self-contained milestones**. Each milestone has explicit dependencies, deliverables, test requirements, and acceptance criteria.

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                          CODE STUDIO IMPLEMENTATION SEQUENCE                           │
├─────────────┬──────────────────────────────────────────────────────────────────────────┤
│ Milestone 0 │ Architecture, Security Design & Planning (CURRENT)                       │
├─────────────┼──────────────────────────────────────────────────────────────────────────┤
│ Milestone 1 │ Repository Discovery, Tree Traversal & Workspace Scaffolding             │
├─────────────┼──────────────────────────────────────────────────────────────────────────┤
│ Milestone 2 │ Monaco Editor Integration & Local Working Copy System                    │
├─────────────┼──────────────────────────────────────────────────────────────────────────┤
│ Milestone 3 │ Contextual AI Code Assistant (Ollama Qwen2.5-Coder Bounded Prompts)      │
├─────────────┼──────────────────────────────────────────────────────────────────────────┤
│ Milestone 4 │ Repository Intelligence & Multi-Category Static Analysis Engine          │
├─────────────┼──────────────────────────────────────────────────────────────────────────┤
│ Milestone 5 │ AI Patch Generation, Git-Style Diff Review & Reversibility Lab           │
├─────────────┼──────────────────────────────────────────────────────────────────────────┤
│ Milestone 6 │ Static Validation Lab (In-Memory TS, Linting & Schema Integrity)         │
├─────────────┼──────────────────────────────────────────────────────────────────────────┤
│ Milestone 7 │ Advanced Intelligence (Impact Predictor, Debt Heatmap, Multi-Role Review)│
├─────────────┼──────────────────────────────────────────────────────────────────────────┤
│ Milestone 8 │ GitHub Publishing Workflow (EXPLICITLY DEFERRED / ON HOLD)               │
└─────────────┴──────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Milestone Details & Acceptance Criteria

### Milestone 0 — Repository Discovery, Architecture & Planning (Current)
* **Deliverables**:
  - `docs/CODE_STUDIO_ARCHITECTURE.md`: Complete system architecture, 4-panel layout, and data flow.
  - `docs/CODE_STUDIO_SECURITY_DESIGN.md`: Threat model, prompt injection defense, secret redaction, and path sanitization.
  - `docs/CODE_STUDIO_IMPLEMENTATION_PLAN.md`: Milestone sequence, risk register, and test strategy.
* **Acceptance Criteria**:
  - All existing platform invariants verified (451/451 tests passing, database isolation clean, `blueprint.txt` unchanged).
  - Clear architectural alignment with existing `GitHubClient`, `OllamaClient`, and SQLite WAL database conventions.
  - User review and authorization requested before proceeding to Milestone 1.

---

### Milestone 1 — Repository Workspace & Directory Tree Explorer
* **Focus**: Repository and branch discovery, recursive tree fetching, and client explorer panel.
* **Deliverables**:
  - Backend API:
    - `GET /api/code-studio/repositories`: Lists accessible repositories.
    - `GET /api/code-studio/repositories/:repoId/branches`: Lists branches for selected repository.
    - `POST /api/code-studio/workspaces`: Initializes workspace session.
    - `GET /api/code-studio/workspaces/:workspaceId/tree`: Fetches recursive tree with caching.
    - `GET /api/code-studio/workspaces/:workspaceId/file`: Retrieves raw baseline file contents.
  - Frontend:
    - New route `/app/code-studio` integrated into `Sidebar.tsx` and `App.tsx`.
    - Panel A (`RepositoryExplorer.tsx`): Repo selector, branch dropdown, file tree with folder expansion and extension-based icons.
  - Database: Additive Migration `007_code_studio` implementing `code_workspaces` and `code_workspace_files`.
* **Testing**:
  - Backend integration tests for repo authorization, invalid path handling, tree caching, and rate-limit recovery.
  - Frontend unit tests for tree rendering, directory collapse/expand, and search filtering.
* **Acceptance Criteria**:
  - Private repositories visible only when accessible.
  - Zero GitHub credentials exposed to frontend.
  - Trees up to 10,000 files load smoothly without locking the UI.

---

### Milestone 2 — Monaco Code Editor & Local Working Copy
* **Focus**: Monaco editor integration, multi-file tab state, local edits, and dirty tracking.
* **Deliverables**:
  - Frontend:
    - Panel B (`CodeEditorWorkspace.tsx`): Monaco Editor integration using `@monaco-editor/react`.
    - Tab strip (`EditorTabs.tsx`): Multi-tab navigation, close buttons, active tab highlighting, dirty indicators (`●`).
    - Editor controls: Read-Only vs Local Edit toggle, line numbers, code folding, minimap toggle.
  - Backend:
    - `PUT /api/code-studio/workspaces/:workspaceId/file`: Saves local working copy changes.
    - `GET /api/code-studio/workspaces/:workspaceId/changes`: Returns list of modified, added, and deleted files.
    - `POST /api/code-studio/workspaces/:workspaceId/revert`: Reverts file(s) to immutable baseline.
  - Database: `code_file_changes` table in Migration 007.
* **Testing**:
  - Unit tests verifying dirty state tracking and file revert behavior.
  - Multi-tab switching preserves unsaved edits without data loss.
* **Acceptance Criteria**:
  - Editing writes strictly to the local workspace; zero remote mutations.
  - Reverting restores exact baseline text.
  - Binary and oversized files (>500KB) trigger read-only preview mode.

---

### Milestone 3 — Contextual AI Code Assistant
* **Focus**: Grounded conversational assistant with bounded context and prompt action chips.
* **Deliverables**:
  - Backend:
    - `POST /api/code-studio/workspaces/:workspaceId/ai/chat`: Context-aware chat endpoint using `OllamaClient`.
    - Context selector module: Extracts active file snippet, selected line ranges, and immediate imports.
    - Token budget manager: Enforces 2,048 token context bound; truncates gracefully with `[CONTEXT_TRUNCATED]`.
    - Secret scrubber: Filters out GitHub PATs and private keys before sending prompt to Ollama.
  - Frontend:
    - Panel C (`AiAssistantPanel.tsx`): Chat stream, action chips (*Explain*, *Find Bugs*, *Refactor*, *Generate Tests*, *Security Audit*).
    - Context preview pill showing which file and line range is currently grounded.
  - Database: `code_ai_conversations` table.
* **Testing**:
  - Ollama timeout and offline error handling tests.
  - Secret scrubber unit tests verifying redaction of credentials in prompts.
* **Acceptance Criteria**:
  - Local Qwen2.5-Coder model used exclusively; zero cloud model egress.
  - Model uncertainty communicated honestly when context is truncated.

---

### Milestone 4 — Repository Intelligence & Static Analysis Engine
* **Focus**: Automated multi-category static analysis and findings aggregation.
* **Deliverables**:
  - Backend:
    - `POST /api/code-studio/workspaces/:workspaceId/ai/analyze-file`: Runs deterministic rules + Qwen on target file.
    - `POST /api/code-studio/workspaces/:workspaceId/ai/analyze-repo`: Multi-stage batch analysis with deduplication.
    - Findings categorization: Correctness, Security, Performance, Maintainability, Architecture, Testing.
  - Frontend:
    - Panel D Findings tab (`AnalysisFindingsTable.tsx`): Filterable findings table with severity chips (CRITICAL, HIGH, MEDIUM, LOW) and file line evidence.
  - Database: `code_analysis_sessions` and `code_analysis_findings` tables.
* **Testing**:
  - Finding parser validation tests; deduplication verification across repeated runs.
* **Acceptance Criteria**:
  - Every finding points to a valid file path and line reference.
  - Model interpretations are explicitly labeled as `QWEN_INTERPRETATION` and distinguished from deterministic rule outputs.

---

### Milestone 5 — AI Patch Generation & Diff Review Workspace
* **Focus**: Structured JSON patch proposals, side-by-side diff review, and accept/reject controls.
* **Deliverables**:
  - Backend:
    - `POST /api/code-studio/workspaces/:workspaceId/ai/propose-patch`: Generates structured patch conforming to Zod schema.
    - `POST /api/code-studio/workspaces/:workspaceId/patches/:patchId/apply`: Applies approved patch to local working copy.
    - `POST /api/code-studio/workspaces/:workspaceId/patches/:patchId/reject`: Marks patch rejected.
    - Patch validator: Enforces unified diff syntax, non-empty hunks, and stale-base detection.
  - Frontend:
    - Panel D Diff Review tab (`DiffReviewWorkspace.tsx`): Monaco Diff Editor displaying original vs modified content with green/red line highlighting.
    - Approval action bar: *Accept Patch*, *Reject Patch*, *Revert*.
  - Database: `code_generated_patches` table.
* **Testing**:
  - Stale patch rejection tests (when file was modified after patch generation).
  - Malformed unified diff parsing rejection tests.
* **Acceptance Criteria**:
  - No patch is applied automatically; explicit human click is mandatory.
  - Applied patches modify strictly the local working copy.

---

### Milestone 6 — Static Validation Lab
* **Focus**: In-memory static validation of modified files before user sign-off.
* **Deliverables**:
  - Backend:
    - `POST /api/code-studio/workspaces/:workspaceId/validate`: In-memory static check runner.
    - TypeScript AST diagnostic runner (uses TypeScript Compiler API in-memory).
    - JSON/YAML schema syntax checker.
    - Unified diff integrity validator.
  - Frontend:
    - Panel D Validation tab (`ValidationLabView.tsx`): List of validation checks with pass/fail/skipped indicators and exact line diagnostics.
* **Testing**:
  - Tests validating catching TypeScript syntax errors, invalid JSON keys, and broken patch hunks.
* **Acceptance Criteria**:
  - Zero host shell executions (`child_process.exec` is strictly prohibited).
  - Failed checks clearly indicate line and syntax error; skipped checks never shown as passed.

---

### Milestone 7 — Advanced Intelligence Features
* **Focus**: Higher-order intelligence modules built on top of stable Milestones 1–6.
* **Deliverables**:
  - **Change Impact Predictor**: Maps changed files to dependent modules via import graph.
  - **Repository Memory**: Scoped architecture notes and known conventions stored per repository in SQLite.
  - **Technical Debt Heatmap**: File-level debt indicators based on aggregated findings.
  - **Multi-Role AI Review**: Sequential perspectives (Security Auditor, Performance Specialist, Senior Architect) using localized Qwen prompts.
* **Testing**:
  - Isolation tests ensuring repository memory is strictly scoped and never bleeds between repos.
* **Acceptance Criteria**:
  - Advanced features are purely advisory and build cleanly on existing database structures.

---

### Milestone 8 — GitHub Publishing Workflow (Explicitly Deferred)
* **Status**: **ON HOLD / NOT AUTHORIZED**.
* **Reasoning**: Existing GitHub credentials are read-only. Adding write scopes or implementing remote pushes requires separate user authorization.
* **Architecture when Authorized**:
  - Strict pull-request-only workflow: Local Workspace ➔ Branch Creation (`deploypulse/feature-*`) ➔ Commit ➔ Pull Request ➔ CI Trigger. Direct pushes to default branches will remain prohibited.

---

## 3. Dependency Inventory & Addition Recommendations

To implement Monaco Editor and structured diffs cleanly, the following two standard frontend packages are proposed for Milestone 2:

1. **`@monaco-editor/react` (`^4.6.0`)**: Official, highly maintained React wrapper for Microsoft's Monaco Editor. Reuses the Monaco bundle with lazy loading.
2. **`diff` (`^7.0.0`)**: Standard lightweight unified diff parsing and patch application utility for Node.js and TypeScript.

*All other requirements (Zod, Better-SQLite3, Express, Lucide icons, Framer Motion, TypeScript) are already installed in the monorepo.*

---

## 4. Key Decisions for User Sign-Off (Milestone 0 Checkpoint)

Before beginning Milestone 1 implementation, the following three architectural decisions are presented for user confirmation:

1. **Monaco Editor Installation**:
   * *Recommendation*: Install `@monaco-editor/react` in `packages/frontend`. It provides seamless React lifecycle bindings, web worker support, and multi-tab state management out of the box.
2. **Local Working Copy Storage**:
   * *Recommendation*: Store working copy file modifications in SQLite (`code_file_changes`) on the backend, complemented by React state on the frontend. This ensures unsaved work survives browser refreshes or browser crashes without touching GitHub.
3. **Static Validation Scope**:
   * *Recommendation*: Restrict Milestone 6 validation strictly to in-memory TypeScript diagnostics, JSON/YAML linting, and diff syntax checks. Keep shell/container execution disabled until a secure sandbox environment is configured.

