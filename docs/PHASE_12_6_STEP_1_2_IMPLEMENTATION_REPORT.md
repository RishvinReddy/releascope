# DeployPulse Phase 12.6: Steps 1 & 2 Implementation Report
**Deterministic Policy Gate & Directional Diff Grounder**

**Document Version:** 1.0.0  
**Date:** October 31, 2026  
**Status:** **Step 1 and Step 2 Completed & Verified**  
**Automated Test Suite Status:** **320 / 320 tests passing** across 39 suites (290 backend, 30 frontend)  
**Blueprint Invariant:** Strictly preserved at **52,298 bytes** and **1,138 lines**  
**Remote Target Repository Invariant:** [PR #1 (Draft)](https://github.com/YashwanthNavari/testingfile/pull/1) remains open, draft, and unmerged  

---

## 1. Executive Summary

In accordance with user authorization, **Step 1 (Deterministic Policy Gate)** and **Step 2 (Directional Diff Grounder)** of Phase 12.6 have been fully implemented, integrated, and verified against the test suite and production builds.

### Key Architectural Invariant Preserved
> **"The policy gate determines what the system is allowed to conclude; the LLM explains why. These responsibilities remain strictly separate."**

1. **Step 1 (Deterministic Policy Gate):** Prevents any AI-generated `READY_TO_SHIP` verdict from ever standing when an automated CI failure or high/critical deterministic test failure is present. It clamps the decision to `CHANGES_REQUESTED`, prepends an explicit deterministic override notice, and preserves the model's raw reasoning in a separate audit structure.
2. **Step 2 (Directional Diff Grounder):** Implements a deterministic unified-diff parser that rigorously separates removed lines (`PREVIOUS CODE`) from added lines (`INTRODUCED CODE`) and isolates exact operator deltas. In our controlled CRC32 case, it deterministically identified:
   ```text
   PREVIOUS CODE:   crc = (crc >>> 8) ^ crcTable[(crc ^ data[i]) & 0xff];
   INTRODUCED CODE: crc = (crc >>> 8) ^ crcTable[(crc + data[i]) & 0xff];
   EXACT CHANGE:    Bitwise XOR (^) replaced by Arithmetic addition (+).
   ```

Per instructions, **Step 3 (Prompt Directives), Step 4 (Remediation Enforcement), and Step 5 (Frontend Redesign) have not been started**, pending review and approval.

---

## 2. Files Modified & Created

| File | Change Type | Purpose |
|---|---|---|
| [`packages/shared/src/index.ts`](file:///d:/deploy%20pulse/packages/shared/src/index.ts) | Modified | Added `DeterministicOverrideInfo` interface and optional `deterministicOverride` field to `AiOverallAssessment`. |
| [`packages/backend/src/modules/ai/ai-schemas.ts`](file:///d:/deploy%20pulse/packages/backend/src/modules/ai/ai-schemas.ts) | Modified | Implemented `DeterministicPolicyGate` class and `aiSchemaValidator.applyPolicyGate` integration. |
| [`packages/backend/src/modules/ai/ai-schemas.test.ts`](file:///d:/deploy%20pulse/packages/backend/src/modules/ai/ai-schemas.test.ts) | Modified | Added 8 comprehensive unit tests covering all required policy gate override and persistence paths. |
| [`packages/backend/src/modules/ai/commit-analysis.service.ts`](file:///d:/deploy%20pulse/packages/backend/src/modules/ai/commit-analysis.service.ts) | Modified | Integrated `applyPolicyGate` into the primary analysis flow before assembling `AiCommitAnalysis`. |
| [`packages/backend/src/modules/ai/ai.service.ts`](file:///d:/deploy%20pulse/packages/backend/src/modules/ai/ai.service.ts) | Modified | Integrated `applyPolicyGate` into `correlateWorkflowRun` so asynchronous CI failures immediately revoke `READY_TO_SHIP`. |
| [`packages/backend/src/database/repositories/ai.repository.ts`](file:///d:/deploy%20pulse/packages/backend/src/database/repositories/ai.repository.ts) | Modified | Defense-in-depth gate check in `saveCommitAnalysis` ensuring invalid assessments cannot be persisted. |
| [`packages/backend/src/modules/ai/diff-grounder.ts`](file:///d:/deploy%20pulse/packages/backend/src/modules/ai/diff-grounder.ts) | **Created** | Deterministic unified-diff parser and operator delta extractor. |
| [`packages/backend/src/modules/ai/diff-grounder.test.ts`](file:///d:/deploy%20pulse/packages/backend/src/modules/ai/diff-grounder.test.ts) | **Created** | Added 12 unit tests covering all required diff scenarios (XOR vs addition, multi-operator, multi-file, hunks, binary, etc.). |

---

## 3. Step 1: Deterministic Policy Gate Architecture

### Architectural Mechanics
The `DeterministicPolicyGate` acts as a post-normalization safety validator:
1. **Input:** Candidate `AiOverallAssessment` produced by the LLM / normalization pipeline, alongside verified `PolicyGateContext` (including `ciStatus`, `ciWorkflowName`, `ciRunId`, and `deterministicDiagnostics`).
2. **Evaluation:**
   - If candidate status is **not** `READY_TO_SHIP` (e.g., already `CHANGES_REQUESTED`), the assessment is preserved as-is (`overridden: false`).
   - If candidate status is `READY_TO_SHIP`:
     - **Condition 1 (CI Pipeline Failure):** If `ciStatus === 'FAILURE'`, the gate triggers immediately.
     - **Condition 2 (Deterministic Failure):** If any established diagnostic has `(severity === 'HIGH' || severity === 'CRITICAL')` in a blocking category (`TEST_FAILURE`, `BUILD_FAILURE`, `SYNTAX_ERROR`, `TYPE_ERROR`, etc.), the gate triggers even if `ciStatus` is `UNKNOWN` or `NO_WORKFLOW`.
3. **Override Action:**
   - Clamps `finalAssessment.status` to `CHANGES_REQUESTED`.
   - Injects a clear, deterministic summary:
     ```
     [DETERMINISTIC POLICY OVERRIDE: CHANGES_REQUESTED]
     Model assessed this commit as READY_TO_SHIP, but deterministic CI evidence strictly prevents approval:
     - Reason: Automated CI pipeline reported FAILURE. A commit cannot be approved as READY_TO_SHIP when verified CI checks have failed.

     Original Model Summary: <original model text preserved verbatim>
     ```
   - Sets recommended next step: `"Resolve failing automated tests and verify clean CI pipeline execution before merging."`
   - Populates structured `deterministicOverride` object on `finalAssessment` for auditability:
     ```typescript
     {
       overridden: true,
       originalStatus: 'READY_TO_SHIP',
       originalSummary: candidate.summary,
       policyReason: '...',
       triggeringEvidence: ['CI Pipeline Status: FAILURE', 'Workflow: CI', 'Run ID: 41202826295']
     }
     ```
4. **Coverage Across Paths:**
   - **Direct Analysis Path:** Evaluated inside `commitAnalysisService.analyzeCommit`.
   - **Async Queue Path:** Enqueued and processed through `analyzeCommit`.
   - **Retry Path:** Retried jobs re-run `analyzeCommit` and invoke the gate.
   - **Asynchronous CI Correlation Path:** When GitHub Actions completes after commit review, `aiService.correlateWorkflowRun` re-evaluates the existing analysis in SQLite and clamps status if CI failed.
   - **Persistence Path:** `aiRepository.saveCommitAnalysis` enforces the gate prior to database transactions as defense-in-depth.

---

## 4. Step 2: Directional Diff Grounder Architecture

### Architectural Mechanics
`DirectionalDiffGrounder` in `packages/backend/src/modules/ai/diff-grounder.ts` deterministically parses unified diffs into structured representations:
1. **File Boundaries:** Splits patches by `diff --git` or `Index:` headers. Identifies added files (`--- /dev/null`), deleted files (`+++ /dev/null`), renamed files (`similarity index 100%`), and binary files (`Binary files ... differ`).
2. **Hunk Structure:** Extracts line ranges from `@@ -oldStart,oldCount +newStart,newCount @@`.
3. **Line Classification:**
   - Lines starting with `-` are strictly categorized as `previousCode` (the working baseline before the commit).
   - Lines starting with `+` are strictly categorized as `introducedCode` (the code being introduced by the commit).
   - Lines starting with ` ` or empty are categorized as `unchangedCode` (surrounding context).
4. **Operator Delta Extraction:**
   - Tokenizes lines using a greedy, length-descending operator lexicon (e.g. `===` before `==`, `>>>` before `>>`).
   - Pairs removed lines with introduced lines in change blocks.
   - Computes structural deltas and maps exact operator replacements.
5. **Human and LLM-Ready Formatting:** Produces clean semantic breakdowns ready for prompt injection in Step 3.

### Before vs. After Grounding on Controlled CRC32 Case
- **Raw Input Diff:**
  ```diff
  @@ -21,7 +21,7 @@ const crcTable = makeCRCTable();
   export function calculateCRC32(data: Uint8Array): string {
     let crc = 0 ^ -1;
     for (let i = 0; i < data.length; i++) {
  -    crc = (crc >>> 8) ^ crcTable[(crc ^ data[i]) & 0xff];
  +    crc = (crc >>> 8) ^ crcTable[(crc + data[i]) & 0xff];
     }
     crc = (crc ^ -1) >>> 0;
     return crc.toString(16).padStart(8, "0");
  ```
- **Directional Diff Grounder Structured Output:**
  ```text
  ### FILE: src/lib/checksum.ts (MODIFIED)
  Hunk #1 (@@ -21,7 +21,7 @@ const crcTable = makeCRCTable();):
    PREVIOUS CODE (Baseline before this commit):
      crc = (crc >>> 8) ^ crcTable[(crc ^ data[i]) & 0xff];
    INTRODUCED CODE (New code added by this commit):
      crc = (crc >>> 8) ^ crcTable[(crc + data[i]) & 0xff];
    EXACT CHANGE:
      Bitwise XOR (^) replaced by Arithmetic addition (+).
  ```

---

## 5. Test Coverage & Verification

### Step 1 Unit Tests (`packages/backend/src/modules/ai/ai-schemas.test.ts`)
| Test Case | Description | Result |
|---|---|---|
| Test 1 | `CI FAILURE` + model `READY_TO_SHIP` → `CHANGES_REQUESTED` | **PASS** |
| Test 2 | `CI FAILURE` + model `CHANGES_REQUESTED` → remains `CHANGES_REQUESTED` | **PASS** |
| Test 3 | `CI SUCCESS` + model `READY_TO_SHIP` → remains `READY_TO_SHIP` | **PASS** |
| Test 4 | `CI UNKNOWN` + no blocking evidence → no automatic override | **PASS** |
| Test 5 | `HIGH` deterministic test failure + `READY_TO_SHIP` → `CHANGES_REQUESTED` | **PASS** |
| Test 6 | `CRITICAL` deterministic test failure + `READY_TO_SHIP` → `CHANGES_REQUESTED` | **PASS** |
| Test 7 | Original model assessment preserved in audit record | **PASS** |
| Test 8 | Persistence path cannot bypass the gate (`saveCommitAnalysis`) | **PASS** |

### Step 2 Unit Tests (`packages/backend/src/modules/ai/diff-grounder.test.ts`)
| Test Case | Description | Result |
|---|---|---|
| Test 1 | XOR replaced by addition (Controlled CRC32 case) | **PASS** |
| Test 2 | Addition replaced by XOR (Remediation direction) | **PASS** |
| Test 3 | Multiple operators changed on a single line | **PASS** |
| Test 4 | Multiple files in a single commit patch | **PASS** |
| Test 5 | Multiple hunks within a single file | **PASS** |
| Test 6 | Added file (`/dev/null` -> new file) | **PASS** |
| Test 7 | Deleted file (file -> `/dev/null`) | **PASS** |
| Test 8 | Renamed file (preserving old and new paths) | **PASS** |
| Test 9 | Context-only lines (not marked as added/removed) | **PASS** |
| Test 10 | Empty diff string handling | **PASS** |
| Test 11 | Malformed or truncated diff handling | **PASS** |
| Test 12 | Binary file diff handling | **PASS** |

### Full Workspace Build & Test Summary
- **TypeScript Builds:** Clean compilations across `@deploypulse/shared`, `@deploypulse/backend`, and `@deploypulse/frontend`.
- **Backend Test Suite:** **290 / 290 tests passing** across 33 suites.
- **Frontend Test Suite:** **30 / 30 tests passing** across 6 suites.
- **Total Test Count:** **320 / 320 tests passing** (0 failures, 0 skips).

---

## 6. Security and Global Invariant Verification

1. **`blueprint.txt` Invariant:**
   - File length: **52,298 bytes** (verified via `fs.statSync`)
   - Line count: **1,138 lines** (verified via `Get-Content`)
   - Unmodified, intact.
2. **Remote Target Repository Invariant:**
   - PR #1 on `YashwanthNavari/testingfile`: **Open, draft: true, merged: false**.
   - No push performed to `main` or `deploypulse/manual-ai-test`.
3. **No Cloud AI Dependencies:** Local Ollama runtime only.
4. **Deterministic 47-Rule Engine & History:** Intact and backward-compatible.
5. **No Secrets Logged:** Credential hygiene maintained throughout.

---

## 7. Known Limitations & Next Steps

### Known Limitations
- The parser focuses on operator-level and line-level changes. Complex multi-line semantic refactoring (e.g. completely rewriting a function body with different control flow) is surfaced as block-level previous vs. introduced code rather than an operator-level delta.
- Steps 1 and 2 establish the deterministic enforcement and parsing foundations. Prompt injection (Step 3), remediation validation (Step 4), and UI presentation (Step 5) remain to be implemented in subsequent authorized steps.

### Status
**STOPPING HERE** as instructed. Steps 1 and 2 are complete. Awaiting user authorization before beginning Step 3.

