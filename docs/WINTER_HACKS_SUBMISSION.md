# Releascope — Winter Hacks 2026 Submission Package

- **Product Name:** Releascope — Software Delivery Intelligence & Release Assurance
- **Tagline:** See the evidence. Ship with confidence.
- **Team:** Build Bros (`CBFR26`)
- **Event:** Winter Hacks 2026 — Bharat Builds Tour (WeMakeDevs × AWS Builder Center)

---

## 1. Project Description (Ready for Submission Form)

**Problem:** Engineering teams shipping critical software—including seasonal civic and winter-relief dispatch services—face noisy CI/CD logs, fragile AI code-review bots that hallucinate diff polarity or bypass failing checks, and fragmented audit trails.

**Target Users:** Software engineers, DevOps/SRE leads, and release managers who need evidence-backed failure diagnosis and human-controlled release gates.

**Solution:** Releascope (*See the evidence. Ship with confidence.*) monitors GitHub repositories and Actions workflows, normalizes and redacts credentials from CI logs, runs a 47-rule deterministic failure-diagnosis engine, optionally pairs it with locally hosted Ollama (`qwen3.5:9b`) inference using directional diff grounding, provides a path-validated Code Studio with AST/JSON/YAML validation, enforces hard deterministic policy gates, and provides tamper-evident release-evidence archival using SHA-256 integrity hashes and Amazon S3 server-side encryption.

**Core Principle:** *AI assists. Evidence validates. Engineers decide.*

---

## 2. Winter-Season Demonstration & Eligibility Assessment

- **General-purpose positioning:** Releascope is a general-purpose Software Delivery Intelligence & Release Assurance platform; it is not exclusively a consumer winter app.
- **Winter-Season Demonstration:** Releascope includes an explicitly labeled simulated winter-relief dispatch scenario for `build-bros/winter-relief-dispatch` (`POST /api/demo/winter-relief`).
  - **Expected behavior:** An alert triggers when temperature is at or below `0°C` (`temperature <= 0`).
  - **Introduced regression:** Changing the alert condition from `temperature <= 0` to `temperature < 0` causes the system to miss an alert at exactly `0°C`.
  - **Releascope response:** Processes the simulated CI logs through the real log normalizer, secret redactor, and 47-rule deterministic analyzer (`TEST_FAILURE`), surfaces the relevant log evidence, and returns an explicit simulated `releaseGate.decision: "BLOCKED"` alongside the persisted analysis (distinct from the general-purpose AI commit review pipeline, which enforces `CHANGES_REQUESTED` via its policy gate).
  - **Scope:** The scenario demonstrates how release assurance can protect software supporting winter-season operations. It is a controlled simulation, not a deployed emergency-response system.

---

## 3. AWS Integration

Releascope integrates Amazon S3 through the AWS SDK for JavaScript (`@aws-sdk/client-s3`, implemented in `packages/backend/src/services/aws/s3-evidence.service.ts` and `packages/backend/src/routes/aws.router.ts`).

- Releascope generates SHA-256 integrity digests for canonical evidence bundles and archives them in Amazon S3 using `AES256` server-side encryption, alongside archive status (`GET /api/aws/status`) and listing (`GET /api/aws/evidence/archives`) APIs.
- **Scope of verification:** The integration is covered by 7 unit and API tests using mocked S3 client boundaries (`s3-evidence.service.test.ts`, `aws.router.test.ts`). Live AWS bucket connectivity and uploads have not yet been verified with production credentials.
- **Integrity & WORM note:** Retrieval-side integrity verification and S3 Object Lock retention are not currently implemented.

---

## 4. Product Security and Deployment Scope

Releascope currently targets **single-team or controlled network deployments**. Multi-user authentication, authorization, and OS-level workspace sandboxing are not implemented (Code Studio enforces path-traversal validation, file-size limits, and AST/JSON/YAML checks, not OS/container isolation). Public, unrestricted deployment is therefore not claimed.

---

## 5. Verification Status

- Local TypeScript type-checking (`npm run typecheck`), production build (`npm run build`), and **546 automated tests across 72 test files** (**432 backend tests / 47 files**, **114 frontend tests / 25 files**) pass.
- Production dependency audit (`npm audit --omit=dev`) reports **0 vulnerabilities** (with `dompurify` updated to `3.5.1`).
- Amazon S3 integration is unit- and API-tested using mocked AWS client boundaries; live AWS deployment is not verified.
- Docker image construction is **BLOCKED** in the current environment (`docker` CLI/daemon not installed).
- Local Ollama inference requires a running Ollama service (`127.0.0.1:11434`).

---

## 6. Architecture Overview

```mermaid
flowchart LR
    GH[GitHub REST API] --> MON[Multi-Branch Poller + ETag Cache]
    MON --> LOG[Log Normalizer + Secret Redactor]
    LOG --> DET[47-Rule Deterministic Analyzer]
    DET --> AI[Local Ollama Queue + Diff Grounder]
    AI --> VAL[6-Check Remediation Validator]
    VAL --> GATE[Deterministic Policy Gate]
    GATE --> DB[(SQLite WAL)]
    GATE --> S3[(Amazon S3 Evidence Vault)]
    DB --> UI[React 18 Console + Code Studio]
```

---

## 7. Under-3-Minute Demo Video Script (2:55)

- **0:00–0:20 — Problem & Target User:** Introduce engineering teams shipping critical apps (including winter-relief dispatch services) who cannot afford silent CI regressions or unverified AI auto-merges.
- **0:20–0:45 — Releascope & Architecture:** Show the Releascope landing page and architecture: Express + SQLite WAL backend, 47-rule deterministic engine, local Ollama inference, Code Studio, and Amazon S3 Evidence Vault.
- **0:45–1:30 — Monitoring & Deterministic Diagnosis:** Open `/app/settings`, click **"Load Winter Relief Demo (Simulated)"**, then open History (`/app/history`) to show the `TEST_FAILURE` diagnosis for the `temperature <= 0` → `temperature < 0` regression at `0°C` and the deterministic root cause.
- **1:30–2:10 — Evidence-Backed Investigation & Code Studio:** Open AI Intelligence (`/app/ai-intelligence`) and Code Studio (`/app/code-studio`) to show directional diff grounding, AST/JSON/YAML validation, and human-in-the-loop patch review.
- **2:10–2:35 — Release Readiness & Engineer Control:** Show the policy gate blocking release (`BLOCKED`) when CI fails—AI assists, evidence validates, engineers decide.
- **2:35–2:55 — AWS S3 Evidence Vault:** Show the AWS S3 Evidence Vault status in Settings and explain how SHA-256-hashed, AES256-encrypted evidence bundles are archived to Amazon S3 via `/api/aws/evidence/archive`.

---

## 8. Submission Checklist

- [x] Repository cleaned, built, and verified (`npm run typecheck`, `npm test`, `npm run build`)
- [x] No secrets or `.env` files committed
- [x] AWS S3 Evidence Vault implemented and mock-tested (7 tests)
- [x] Winter Hacks 2026 simulated demo scenario implemented and tested
- [x] Architecture & demo script prepared with accurate claims
- [ ] Record sub-3-minute demo video and upload
- [ ] Verify all 4 Build Bros (`CBFR26`) team member details & student verification
- [ ] Submit final external hackathon form (requires explicit user approval)
