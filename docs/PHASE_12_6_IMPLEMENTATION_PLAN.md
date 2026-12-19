# Phase 12.6: Evidence-Grounded Reasoning Implementation Plan
**DeployPulse — DevSecOps & AI Commit Intelligence Engine**  
*Deterministic Enforcement Gate, Directional Diff Grounding, Test Telemetry Anchoring, and LLM Defect Localization*

---

## Document Metadata
- **Project:** DeployPulse — Intelligent Deployment Failure Analyzer
- **Phase:** Phase 12.6 — Evidence-Grounded Reasoning
- **Baseline Experiment:** Phase 12.5 Real CI Failure Correlation ([Report](file:///d:/deploy%20pulse/docs/PHASE_12_5_CI_CORRELATION_REPORT.md))
- **Target Repository:** `YashwanthNavari/testingfile` (PR #1 Draft, Commit `9a224ed`)
- **Inference Runtime:** Local Ollama daemon (`qwen2.5-coder:3b` on `127.0.0.1:11434`)
- **Status:** **Ready for Execution**

---

## 1. Problem Statement & Empirical Motivation

In Phase 12.5, DeployPulse demonstrated that injecting real GitHub Actions test failure telemetry (`AssertionError: expected '81e9b7de' to be 'feb118af'`) into `qwen2.5-coder:3b` caused the model to flip its macro assessment from `READY_TO_SHIP` to `CHANGES_REQUESTED`.

However, the experiment revealed a critical limitation inherent to small language models (3B parameters):
1. **Diff Direction Confusion:** In standard git unified diff format (`-` for removed line, `+` for added line), the model frequently inverts the direction of change. Qwen reasoned: *"The line incorrectly uses XOR (^) instead of addition (+) for CRC32 calculation."* It attributed the defect to the removed operator rather than the introduced operator.
2. **Generic Remediation:** The model produced a passive recommendation (*"Review the suggested patch and ensure it resolves the issue"*) instead of concrete code-level remediation (*"Restore bitwise XOR `^` in `(crc ^ data[i]) & 0xff`"*).
3. **Absence of a Deterministic Hard Gate:** The current architecture relies on the LLM to output `CHANGES_REQUESTED`. If a prompt edge-case or model hallucination causes the LLM to output `READY_TO_SHIP` despite an objectively failing CI pipeline, DeployPulse lacks a deterministic policy layer to override the LLM and enforce safety.

### Core Architectural Principle
> **"Deterministic systems enforce known CI facts; the LLM interprets them. Never rely on a 3B model to override an objectively failed required test."**

---

## 2. Phase 12.6 Architecture & Core Components

```
                          GitHub Actions CI / Runner Logs
                                        │
                                        ▼
                         [47-Rule Diagnostic Engine]
                                        │
                         Deterministic Failure Facts:
                      - Category: TEST_FAILURE (95/100)
                      - Expected: "feb118af"
                      - Received: "81e9b7de"
                      - Test: "tests/unit/checksum.test.ts"
                                        │
             ┌──────────────────────────┴──────────────────────────┐
             ▼                                                     ▼
 [Deterministic Policy Gate]                             [Directional Diff Grounder]
 - If CI == FAILURE:                                     - Dissect patch hunk into:
   * Block READY_TO_SHIP                                   * BASELINE / WORKING (Old: `^`)
   * Minimum status: CHANGES_REQUESTED                     * INTRODUCED / DEFECT (New: `+`)
   * Inject deterministic constraint                     - Explicit operator delta labeling
             │                                                     │
             └──────────────────────────┬──────────────────────────┘
                                        │
                                        ▼
                      [Evidence-Grounded Prompt Builder]
                      - Grounding Block: Old vs New Operator
                      - Grounding Block: Expected vs Received
                      - Grounding Block: Causal explanation constraint
                                        │
                                        ▼
                       [Local Qwen2.5-Coder 3B Model]
                                        │
                                        ▼
                         [Schema & Policy Validator]
                      - Validates JSON structure
                      - Validates operator direction consistency
                      - Enforces Deterministic Policy Gate
                                        │
                                        ▼
                           [DeployPulse Dashboard]
                      - Deterministic Facts Badge
                      - AI Interpretation Badge
```

---

## 3. Detailed Technical Specifications

### Module 1: Deterministic Safety & Policy Gate Layer
**Location:** `packages/backend/src/modules/ai/ai-schemas.ts` and `commit-analysis.service.ts`
- **Objective:** Ensure DeployPulse never reports `READY_TO_SHIP` when an associated required CI workflow has failed.
- **Rules:**
  1. If `ciStatus === 'FAILURE'`, the maximum allowed assessment is `CHANGES_REQUESTED` or `BLOCKED_BY_FAILURE`.
  2. If the LLM generates `READY_TO_SHIP` while `ciStatus === 'FAILURE'`, the validator overrides `finalAssessment.status` to `CHANGES_REQUESTED`, prepends a deterministic override notice to `finalAssessment.summary`, and increments a `deterministicOverridesCount` audit metric.
  3. If `deterministicDiagnostics` contains a `HIGH` or `CRITICAL` severity finding, `READY_TO_SHIP` is strictly disallowed regardless of LLM output.

### Module 2: Directional Diff Grounder (`DiffDirectionParser`)
**Location:** `packages/backend/src/modules/ai/diff-grounder.ts`
- **Objective:** Eliminate small-model diff bias and directional inversion by converting raw patch hunks into explicit, structured semantic comparisons.
- **Transformation:**
  Instead of raw diff:
  ```diff
  -    crc = (crc >>> 8) ^ crcTable[(crc ^ data[i]) & 0xff];
  +    crc = (crc >>> 8) ^ crcTable[(crc + data[i]) & 0xff];
  ```
  The prompt formatter presents:
  ```markdown
  ### SEMANTIC CODE CHANGE BREAKDOWN
  File: src/lib/checksum.ts (Line 21)
  - PREVIOUS WORKING CODE (REMOVED by this commit):
    `crc = (crc >>> 8) ^ crcTable[(crc ^ data[i]) & 0xff];`
    Operator in baseline: Bitwise XOR (`^`)
  - NEW INTRODUCED CODE (ADDED by this commit, currently under review):
    `crc = (crc >>> 8) ^ crcTable[(crc + data[i]) & 0xff];`
    Operator in new code: Arithmetic Addition (`+`)
  - EXACT OPERATOR CHANGE:
    Replaced bitwise XOR (`^`) with arithmetic addition (`+`) inside `crcTable[...]` index computation.
  ```

### Module 3: Test Assertion Failure Grounding & Causal Prompting
**Location:** `packages/backend/src/modules/ai/ai-prompts.ts`
- **Objective:** Force the model to explain how the specific operator change produced the observed test assertion discrepancy.
- **Prompt Directive:**
  ```markdown
  ### REQUIRED CAUSAL EXPLANATION DIRECTIVES:
  1. The automated test `tests/unit/checksum.test.ts` failed on this commit.
  2. Expected value: "feb118af" (produced by PREVIOUS WORKING CODE).
  3. Received value: "81e9b7de" (produced by NEW INTRODUCED CODE).
  4. Your finding must explicitly state:
     - Which newly introduced operator caused the test failure.
     - Why the NEW code is defective compared to the PREVIOUS code.
     - What exact token or operator must be restored to return the test to passing.
  ```

### Module 4: Concrete Remediation Schema & Patch Generator
**Location:** `packages/backend/src/modules/ai/ai-schemas.ts`
- **Objective:** Require concrete, copy-pasteable replacement code rather than vague advice.
- **Enforcement:**
  - `recommendation` must not contain generic phrases like *"review the patch"* or *"ensure it resolves the issue"*.
  - `suggestedPatch` must provide the exact line or block replacement to revert/fix the defect.

### Module 5: UI & API Delineation
**Location:** `packages/frontend/src/components/ai/` and `@deploypulse/shared`
- **Objective:** Clearly separate deterministic facts (unimpeachable runner data) from AI interpretations (model reasoning).
- **UI Presentation:**
  - **Section 1: Deterministic Pipeline Verification (Ground Truth)**
    - CI Run Status (`FAILURE`), Job Name (`build-and-test`), Step (`Unit Tests & Verification Harness`).
    - Raw runner assertion failure log.
    - Deterministic policy enforcement notice.
  - **Section 2: AI Code Review & Root Cause Analysis (Interpretation)**
    - Model identity (`qwen2.5-coder:3b`).
    - Defect localization, explanation, and recommended code patch.

---

## 4. Verification & Experimental Acceptance Criteria

We will re-evaluate commit `9a224ed` from PR #1 against the improved Phase 12.6 pipeline:

| Evaluation Dimension | Phase 12.5 (Current Baseline) | Phase 12.6 Acceptance Target |
|---|---|---|
| **Deterministic Gate** | None (relied entirely on LLM) | Hard safety gate: `READY_TO_SHIP` impossible when CI fails |
| **Old vs. New Code Attribution** | Inverted (`XOR was bug`) | Correct (`Addition '+' is the bug introduced by this commit`) |
| **Remediation Recommendation** | Generic (`Review suggested patch`) | Concrete (`Restore XOR '^' in (crc ^ data[i]) & 0xff`) |
| **Test Evidence Linkage** | Mentioned test failed | Causal link between `+` operator and `81e9b7de` output |
| **Automated Tests** | 300 / 300 passing | 300 / 300 passing + new unit tests for Policy Gate & Diff Grounder |
| **Blueprint Invariant** | 52,298 bytes / 1,138 lines | Preserved intact |

---

## 5. Execution Steps

1. **Step 1 — Create Deterministic Policy Gate:**
   Implement policy enforcement in backend so CI failures strictly clamp assessment status.
2. **Step 2 — Implement Directional Diff Grounder:**
   Build semantic patch parser identifying line-by-line additions, deletions, and operator deltas.
3. **Step 3 — Enhance Prompt Directives:**
   Anchor Qwen prompt with explicit old-vs-new comparison and expected-vs-received assertion grounding.
4. **Step 4 — Add Unit Tests:**
   Add tests for the policy gate, diff grounder, and schema validation.
5. **Step 5 — Re-run Live Inference on Commit `9a224ed`:**
   Execute live Qwen2.5-Coder 3B inference with the grounded prompt and evaluate operator reasoning.
6. **Step 6 — Browser UI & Dashboard Verification:**
   Capture screenshots showing the explicit delineation between deterministic facts and AI interpretation.
7. **Step 7 — Formal Phase 12.6 Report & Invariant Audit:**
   Document final results, commit safely, and verify all invariants.

