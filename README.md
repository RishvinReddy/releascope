# Releascope

**Software Delivery Intelligence & Release Assurance** — *See the evidence. Ship with confidence.*

Releascope (built on the DeployPulse TypeScript monorepo) monitors GitHub Actions workflows, redacts secrets from CI logs, diagnoses failures using 47 deterministic rules, supports optional local AI investigation via Ollama, and enforces evidence-backed release gates.

**Core Principle:** *AI assists. Evidence validates. Engineers decide.*

---

## Production URLs

| Service | URL |
| :--- | :--- |
| **Releascope Frontend** | https://main.d2t0fkmgdd1yme.amplifyapp.com |
| **Backend API** | https://13.206.198.78.sslip.io |
| **Backend Health Endpoint** | https://13.206.198.78.sslip.io/api/health |
| **Source Repository** | https://github.com/RishvinReddy/releascope |

---

## Team — Build Bros (`CBFR26`)

Winter Hacks 2026 — Bharat Builds Tour. All four builders participate equally without hierarchy.

| Member | Handle | Focus Areas | GitHub | LinkedIn | Portfolio |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Rishvin Reddy** | `@rishvinreddy` | Full-Stack, Cybersecurity, IoT, Blockchain | [RishvinReddy](https://github.com/RishvinReddy) | [LinkedIn](https://www.linkedin.com/in/rishvinreddy/) | [Portfolio](https://rishvin-reddy-portfolio.vercel.app/) · [Rishvin Labs](https://rishvin-labs.vercel.app/) |
| **Navari Yashwanth Reddy** | `@yashwanthreddy` | Data Science, ML, Computer Vision, Full-Stack, IoT | [YashwanthNavari](https://github.com/YashwanthNavari) | [LinkedIn](https://www.linkedin.com/in/navari-yashwanth-reddy-4a7065357/) | [Portfolio](https://navariyashwanthreddy.vercel.app/) |
| **Pocharam Gayathri** | `@gayathri_pocharam` | Data Science, Full-Stack, UI/UX, Smart Systems, IoT | [Gayathripocharam](https://github.com/Gayathripocharam) | [LinkedIn](https://www.linkedin.com/in/gayathripocharam/) | [Portfolio](https://gayathripocharam.github.io/) |
| **Guggilla Yogamruth Reddy** | `@yogamruth` | Network Security, Cryptography, Biometrics, IoT | [YogamruthReddy](https://github.com/YogamruthReddy) | [LinkedIn](https://www.linkedin.com/in/yogamruthreddy/) | [Portfolio](https://yogamruthreddy.vercel.app/) |

---

## Problem & Approach

Engineering teams face noisy multi-megabyte CI logs, fragmented GitHub workflow visibility, and cloud AI tools that hallucinate diff polarity or bypass failing checks. Releascope separates deterministic ground truth from AI advisory outputs: failing CI jobs and rule matches always block release regardless of LLM summaries.

---

## Core Capabilities

| Capability | Route / Endpoint | Summary |
| :--- | :--- | :--- |
| **Telemetry & Continuous Monitor** | `/app`, `/app/monitor` | Conditional ETag `304` polling (`30s` default), branch Deletion Guard, and live GitHub API quota tracking. |
| **Workflow Explorer & 47-Rule Engine** | `/app/explorer`, `/app/rules` | Streams job logs (`10MB` cap), strips secrets, and classifies failures across 10 deterministic categories. |
| **Winter Relief `0°C` Demo** | `POST /api/demo/winter-relief` | Reproducible simulation catching a `temperature <= 0` → `temperature < 0` boundary regression at `0°C`. |
| **AI Intelligence & Command Center** | `/app/ai`, `/app/ai-chat` | 5 structured AI pipelines and 5-scope GitHub workspace chat using local Ollama (`qwen3.5:9b` default). |
| **Local AI Model Hub** | `/app/local-ai` | Catalog discovery, hardware estimates, native Ollama `/api/pull` downloads, playground, and workload routing. |
| **Code Studio** | `/app/studio` | Path-validated workspace tree, Monaco editor, revert support, AI patch review, and static syntax checks. |
| **Encrypted GitHub Token Vault** | `/api/settings/github-tokens` | Stores Fine-Grained or Classic PATs encrypted with `AES-256-GCM` in SQLite with multi-token failover. |
| **AWS S3 Evidence Vault (Optional)** | `/api/aws/evidence/archive` | Archives canonical JSON evidence bundles with `SHA-256` digests and `AES256` SSE-S3 encryption. |
| **Documentation Centre** | `/guide`, `/guide/:slug` | 22-chapter interactive user, developer, API, architecture, and troubleshooting portal. |

---

## Architecture & Technology Stack

| Layer | Technologies | Notes |
| :--- | :--- | :--- |
| **Frontend** | React `18.3.1`, TypeScript `5.7.3`, Vite `6.1.0`, Monaco Editor, Lucide | Served via Express static or standalone Vite/Amplify |
| **Backend** | Node.js LTS, Express `4.21.2`, Zod `4.6.7`, Helmet `8.0.0` | 12 domain routers mounted under `/api` |
| **Persistence** | `better-sqlite3` `13.0.3` (WAL mode) | Stores analyses, monitor state, workspaces, downloads, encrypted PATs |
| **Local AI** | Ollama HTTP API (`http://127.0.0.1:11434`) | Loopback-guarded runtime; defaults to `qwen3.5:9b` |
| **Cloud (Optional)** | `@aws-sdk/client-s3` `3.1194.0` | Enabled when `AWS_S3_BUCKET` is configured |

**Data Flow:** `React 18.3 Frontend` → `Express 4 REST API (/api/*)` → `SQLite WAL` + `GitHub REST API (ETag 304)` + `Local Ollama (127.0.0.1:11434)` + optional `Amazon S3 Evidence Vault`.

---

## Quick Start

```bash
git clone https://github.com/RishvinReddy/releascope.git
cd releascope
npm install
cp .env.example .env
npm run typecheck
npm run build
node packages/backend/dist/server.js
```

Verify local health: `curl -s http://localhost:3001/api/health`

---

## Verification Summary

| Check | Result | Scope |
| :--- | :--- | :--- |
| `npm run typecheck` | **PASS** | `@deploypulse/shared`, `@deploypulse/backend`, `@deploypulse/frontend` |
| `npm run build` | **PASS** | Shared `tsc`, Backend `tsc`, Frontend `vite build` |
| Backend Tests (`vitest run`) | **432/432 PASS** | 47/47 test files |
| Frontend Tests (`vitest run`) | **119/119 PASS** | 26/26 test files |
| AWS S3 Integration | **Mock-Tested (7 tests)** | Live AWS upload requires runtime credentials |

---

## Security & Known Limitations

| Area | Current State & Boundary |
| :--- | :--- |
| **Authentication** | Multi-user OAuth/RBAC is not implemented; deploy behind localhost, VPN, or an authenticating reverse proxy. |
| **Code Studio** | Enforces application-level path-traversal rejection and syntax checks, not an OS container sandbox. |
| **AWS S3 Evidence Vault** | Generates `SHA-256` digests with `AES256` SSE-S3; true WORM requires configuring S3 Object Lock in AWS. |
| **Network Scope** | AI inference runs locally via Ollama, while GitHub integration and optional S3 archival communicate externally. |

---

## Documentation Index

| Document | Link |
| :--- | :--- |
| **Documentation Index** | [docs/README.md](docs/README.md) |
| **Submission Dossier** | [docs/submission/PROJECT_OVERVIEW.md](docs/submission/PROJECT_OVERVIEW.md) |
| **System Architecture** | [docs/submission/SYSTEM_ARCHITECTURE.md](docs/submission/SYSTEM_ARCHITECTURE.md) |
| **Winter Relief Demo Guide** | [docs/submission/DEMO_GUIDE.md](docs/submission/DEMO_GUIDE.md) |
| **Security & Privacy** | [SECURITY.md](SECURITY.md) · [docs/submission/SECURITY_AND_PRIVACY.md](docs/submission/SECURITY_AND_PRIVACY.md) |
| **Testing & Validation** | [docs/submission/TESTING_AND_VALIDATION.md](docs/submission/TESTING_AND_VALIDATION.md) |
| **Changelog** | [CHANGELOG.md](CHANGELOG.md) |

Licensed under the [MIT License](LICENSE).
