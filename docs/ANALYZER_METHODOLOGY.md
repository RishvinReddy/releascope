# DeployPulse — Intelligent Failure-Analysis Engine Methodology

**Module:** `@deploypulse/backend/src/services/analyzer/`  
**Phase:** Phase 5 — Intelligent Failure-Analysis Engine  
**Engine Version:** 1.0.0  

---

## 1. Overview and Core Philosophy

The DeployPulse Failure-Analysis Engine is an explainable, deterministic, rule-based diagnostic system designed to analyze sanitized GitHub Actions job logs (`ProcessedJobLog`).

### Foundational Principles:
1. **Explainable and Deterministic:** Every diagnostic classification is directly derived from observable patterns, verified rules, and calibrated specificity weights. There are no stochastic outputs, black-box hallucinations, or hidden scoring variables.
2. **Distinguishing Evidence from Inference:** A matched error signature (e.g., `error TS2322`) is direct evidence; the root cause is a diagnostic inference. DeployPulse clearly delineates observed facts from proposed conclusions.
3. **No Made-Up Probabilities:** We use `MatchStrength` (`HIGH`, `MEDIUM`, `LOW`) rather than false statistical precision (e.g. "97.4% probability").
4. **Honest Ambiguity Handling:** If a log displays competing signals from multiple categories with similar specificity, the engine acknowledges the ambiguity, flags competing categories, and reduces match strength rather than asserting unverified certainty.
5. **Safe Fallback to Unknown:** When logs lack recognized error signatures or contain only generic non-zero exit codes, the engine safely classifies the run as `UNKNOWN` with `LOW` match strength.
6. **Zero External AI / LLM Dependencies:** Operates entirely locally with zero recurring API costs, zero data egress to third-party AI providers, and sub-millisecond execution times.

---

## 2. Supported Failure Categories (10 Categories)

DeployPulse implements exactly 10 failure categories covering standard CI/CD lifecycle stages:

| # | Category Identifier | Display Label | Illustrative Signatures | Diagnostic Scope |
|---|---|---|---|---|
| 1 | `DEPENDENCY_ERROR` | Dependency | `npm ERR! code ERESOLVE`, `Cannot find module`, peer dependency conflict | Package resolution, module availability, lockfile desync, registry 404s |
| 2 | `TEST_FAILURE` | Test | `AssertionError`, `Tests: \d+ failed`, Jest/Vitest/Pytest failures | Unit/integration test assertion failures, test runner crashes |
| 3 | `BUILD_OR_COMPILATION` | Build/Compilation | `error TS\d{4}:`, `SyntaxError:`, Vite/Webpack/Rollup failures | Static type errors, syntax parsing errors, native compilation errors |
| 4 | `LINT_OR_FORMATTING` | Lint/Formatting | ESLint rule violations, Prettier differences, Black formatting | Code style violations, static analysis checks, code formatting |
| 5 | `DOCKER_BUILD` | Docker Build | `COPY failed:`, `Dockerfile parse error:`, daemon connection refusal | Dockerfile syntax errors, missing context files, layer execution failures |
| 6 | `MISSING_CONFIGURATION` | Missing Configuration | `Environment variable ... is not defined`, missing config file | Missing environment variables, missing secrets, invalid config schema |
| 7 | `PERMISSION_OR_AUTH` | Permission/Authorization | `EACCES: permission denied`, `HTTP 401/403`, token scope denial | OS filesystem permissions, GitHub Actions token scopes, Cloud IAM |
| 8 | `NETWORK_OR_TIMEOUT` | Network/Timeout | `connect ETIMEDOUT`, `read ECONNRESET`, `getaddrinfo ENOTFOUND` | TCP connection timeouts, socket resets, DNS resolution, HTTP 502/503 |
| 9 | `RESOURCE_LIMIT` | Resource Limits | `JavaScript heap out of memory`, `process killed: SIGKILL`, `ENOSPC` | Node.js V8 heap exhaustion, OS OOM killer, disk space exhaustion |
| 10 | `UNKNOWN` | Unknown | Generic non-zero exit code (e.g. `exit code 1`) without error trace | Unrecognized error formats, truncated logs lacking error messages |

---

## 3. Rules Engine Architecture

The rules engine is organized in `packages/backend/src/services/analyzer/`:

```text
packages/backend/src/services/analyzer/
├── analyzer.types.ts            # Core rule, match, and scoring interfaces
├── analyzer.constants.ts        # Thresholds, bounds, and category constants
├── analyzer.utils.ts            # Line truncation, UUID generation, label resolution
├── analyzer.scoring.ts          # Specificity-weighted scoring and ambiguity logic
├── analyzer.evidence.ts         # Evidence extraction, deduplication, and bounding
├── analyzer.summary.ts          # Deterministic 4-part explanation generator
├── analyzer.recommendations.ts  # Category-specific investigation guidance
├── analyzer.engine.ts           # Primary pipeline orchestrator
└── rules/
    ├── dependency.rules.ts      # 7 granular dependency rules
    ├── test.rules.ts            # 6 test failure rules
    ├── build.rules.ts           # 6 build and compilation rules
    ├── lint.rules.ts            # 4 linter and formatter rules
    ├── docker.rules.ts          # 5 Docker build and daemon rules
    ├── configuration.rules.ts   # 4 configuration and secret rules
    ├── permission.rules.ts      # 5 permission and auth rules
    ├── network.rules.ts         # 5 network and timeout rules
    ├── resource.rules.ts        # 4 hardware and resource limit rules
    ├── unknown.rules.ts         # 1 fallback rule
    └── index.ts                 # Aggregated rule registry (47 rules total)
```

Each rule adheres to the `AnalysisRule` interface:
```typescript
interface AnalysisRule {
  id: string;
  category: FailureCategory;
  name: string;
  description: string;
  patterns: RegExp[];
  specificity: number; // 1 to 100
  severity: Severity;  // CRITICAL | HIGH | MEDIUM | LOW
  defaultRecommendations: string[];
  contribution?: EvidenceContribution; // DIRECT | SUPPORTING | INFERENCE
}
```

---

## 4. Scoring & Specificity Methodology

### Specificity Calibration
Rule specificity reflects the diagnostic uniqueness of an observed pattern:
- **Tier 1: High Specificity (80–100):** Exact error codes, compiler diagnostics, and standardized exception names (e.g. `npm ERR! code ERESOLVE` [95], `error TS2322` [95], `AssertionError` [95], `COPY failed` [95], `JavaScript heap out of memory` [95]).
- **Tier 2: Medium Specificity (50–79):** Recognized tool output or standard failure summaries (e.g. `npm ERR! A complete log...` [70], `npm run build failed` [65], `lint command failed` [65]).
- **Tier 3: Low Specificity (10–49):** Generic process failure strings (e.g. `Process completed with exit code 1` [15]).

### Specificity-Weighted Scoring Formula
To prevent repetitive log lines (such as a generic error repeated 50 times in a loop) from overpowering a single, highly specific compiler diagnostic, the engine applies:
1. **Distinct Matches:** First match of each unique rule receives full specificity.
2. **Repeated Matches:** Subsequent matches of the same rule contribute with a damping factor (`REPEATED_MATCH_WEIGHT = 0.25`).
3. **Specificity Anchor:** The category score is heavily anchored to its highest-specificity rule match:
   $$\text{Score} = (\text{maxSpecificity} \times 0.70) + (\min(\text{DistinctSum} + \text{RepeatedSum}, 100) \times 0.30)$$

---

## 5. Match Strength & Ambiguity Resolution

Match strength reflects evidence quality and category separation:

| Match Strength | Criteria | Meaning |
|---|---|---|
| **HIGH** | Top score $\ge 75$ AND $\text{maxSpecificity} \ge 75$ AND clear margin ($\ge 20\%$) | Direct, specific error code observed with no competing explanations. |
| **MEDIUM** | Top score $\ge 40$ AND $\text{maxSpecificity} \ge 45$ (or downgraded from HIGH due to ambiguity) | Recognized pattern identified, but evidence is moderate or competing signals exist. |
| **LOW** | Top score $< 40$, or category is `UNKNOWN`, or significant ambiguity | Weak signals only, or insufficient diagnostic context. |

### Ambiguity Handling
When two categories both score above 0:
$$\text{Margin} = \frac{\text{Score}_1 - \text{Score}_2}{\text{Score}_1}$$
- If $\text{Margin} < 0.20$ (scores are within 20% of each other):
  - `isAmbiguous` is set to `true`.
  - The runner-up category is recorded as `competingCategory`.
  - Match strength is systematically downgraded (HIGH $\rightarrow$ MEDIUM, MEDIUM $\rightarrow$ LOW).
  - The summary explicitly alerts the operator to the competing diagnostic signals.

---

## 6. Evidence Extraction Protocol

Evidence records provide transparent traceability back to sanitized logs:
1. **Sanitized Input Only:** Operates exclusively on `ProcessedJobLog` where tokens, keys, passwords, and private keys were redacted in Phase 4.
2. **1-Indexed Line Number Fidelity:** Line numbers reflect exact positions in the normalized log.
3. **Deduplication:** When multiple rules match the same line, the match with the highest specificity is retained.
4. **Length Bounding:** Lines exceeding 500 characters are safely truncated with `isTruncated: true` and a `... [TRUNCATED]` suffix.
5. **Count Bounding:** Evidence is limited to at most 10 items, sorted by line number for natural chronological reading.
6. **Contribution Tagging:** Differentiates `DIRECT` evidence (e.g. the exact failure line) from `SUPPORTING` context.

---

## 7. Deterministic Failure Summary Generation

The engine constructs a structured, 4-part summary:
1. **What Failed:** Clear statement of the failed execution phase (e.g. `Source compilation or build bundling failed during job "build".`).
2. **What Evidence Supports Diagnosis:** Specific rule names and line numbers (e.g. `Evidence detected: TypeScript Compilation Error (line 24).`).
3. **Why Category Was Selected:** Category label and specificity score (e.g. `Categorized as Build/Compilation (HIGH match strength, specificity: 95/100).`).
4. **What Remains Uncertain:** Explicit boundary noting that diagnosis is an inference, highlighting any competing category signals or recommending local reproduction.

---

## 8. Investigative Recommendations

Recommendations provide category-specific, non-destructive troubleshooting steps:
- Focus on diagnostic reproduction (e.g., "Run npx tsc --noEmit locally").
- Check configuration consistency (e.g., "Verify package.json lockfile consistency").
- Inspect runner limits or environment secrets.
- **Strict Constraint:** Recommendations never attempt automated code modification, git commits, or external tool execution.

---

## 9. Known Limitations

1. **Heuristic Rule Coverage:** Rules cover standard tools (npm, yarn, pip, pytest, jest, vitest, go, tsc, docker, eslint, prettier). Proprietary in-house testing frameworks may fall back to `UNKNOWN`.
2. **Cascading Failures:** A failure in an early step (e.g., dependency download timeout) can produce secondary errors (e.g., build failure). The engine uses specificity weighting and ambiguity detection to isolate the primary failure, but complex multi-stage cascading failures may require manual inspection.
3. **Log Truncation:** If a job log exceeds 10 MB and was truncated, errors outside the retained log boundary cannot be analyzed.
