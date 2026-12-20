<div align="center">

  <img src="assets/logo-horizontal.png" alt="Releascope — See the evidence. Ship with confidence." width="100%" />

  <br />
  <br />

  [![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
  [![React](https://img.shields.io/badge/React-18.3-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
  [![Node.js](https://img.shields.io/badge/Node.js-LTS-339933?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org/)
  [![SQLite](https://img.shields.io/badge/SQLite-WAL%20Mode-003B57?style=for-the-badge&logo=sqlite&logoColor=white)](https://www.sqlite.org/)
  [![Ollama](https://img.shields.io/badge/Ollama-Local%20Daemon-white?style=for-the-badge&logo=ollama&logoColor=black)](https://ollama.com/)
  [![AWS S3](https://img.shields.io/badge/AWS-S3%20Evidence%20Vault%20(Mock--Tested)-FF9900?style=for-the-badge&logo=amazonaws&logoColor=white)](https://aws.amazon.com/s3/)
  [![Vitest](https://img.shields.io/badge/Vitest-546%2F546%20Passed-FCC72B?style=for-the-badge&logo=vitest&logoColor=black)](https://vitest.dev/)

  <h3>Releascope — See the evidence. Ship with confidence.</h3>

  <p align="center">
    <b>Software Delivery Intelligence &amp; Release Assurance</b> built on the DeployPulse TypeScript monorepo.<br />
    <b>AI assists. Evidence validates. Engineers decide.</b>
  </p>

  <p align="center">
    <a href="docs/README.md">Documentation Index</a> •
    <a href="docs/submission/PROJECT_OVERVIEW.md">Submission Dossier</a> •
    <a href="docs/submission/SYSTEM_ARCHITECTURE.md">Architecture</a> •
    <a href="docs/submission/DEMO_GUIDE.md">Winter Relief Demo</a> •
    <a href="docs/submission/SECURITY_AND_PRIVACY.md">Security</a> •
    <a href="docs/submission/TESTING_AND_VALIDATION.md">Test Results</a>
  </p>

</div>

---

## Overview & The Problem

Engineering teams shipping critical software face noisy multi-megabyte CI logs, fragmented GitHub visibility, and cloud AI review bots that hallucinate diff polarity or bypass failing tests. Releascope combines **47 deterministic diagnostic rules**, **local Ollama inference (`qwen3.5:9b`)**, **directional diff grounding**, **Code Studio workspace validation**, and **optional Amazon S3 evidence archival** in a single local-first platform.

## Core Capabilities

- **Telemetry & Continuous Monitoring (`/app`, `/app/monitor`):** Conditional ETag `304` polling across branches with Deletion Guard protection and live GitHub API quota tracking.
- **Workflow Explorer & 47-Rule Diagnostics (`/app/explorer`, `/app/rules`):** Streams CI logs (10MB cap), strips secrets, and classifies failures across 10 deterministic categories.
- **Winter Relief `0°C` Regression Demo (`POST /api/demo/winter-relief`):** Reproducible simulation demonstrating how a `temperature <= 0` → `temperature < 0` regression is caught and blocked.
- **AI Intelligence & Command Center (`/app/ai`, `/app/ai-chat`):** 5 grounded AI pipelines plus multi-scope GitHub workspace chat backed by local Ollama (`127.0.0.1:11434`).
- **Local AI Model Hub (`/app/local-ai`):** Discover models, check hardware estimates, pull via native Ollama `/api/pull`, benchmark in Playground, and assign workloads.
- **Code Studio (`/app/studio`):** Path-validated workspace inspection, Monaco editing, revert, AI patch review, and static syntax validation.
- **Encrypted GitHub Token Vault:** Store, verify, and pool multiple Fine-Grained PATs encrypted with `AES-256-GCM` in SQLite.
- **In-App Documentation Centre (`/guide`):** 22-chapter interactive user & developer portal with search, API reference, and Mermaid diagrams.

## Architecture

```mermaid
flowchart LR
    UI["React 18.3 SPA (Vite)"] --> API["Express 4 REST API (/api/*)"]
    API --> DB["SQLite WAL + Migrations"]
    API --> GH["GitHub REST API (ETag 304)"]
    API --> OL["Local Ollama (127.0.0.1:11434)"]
    API -. optional .-> S3["Amazon S3 Evidence Vault (SHA-256 + AES256)"]
```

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

Verify startup: `curl -s http://localhost:3001/api/health`

## Verification Summary (December 20, 2026)

| Check | Result | Scope |
| :--- | :--- | :--- |
| `npm run typecheck` | **PASS** | `@deploypulse/shared`, `backend`, `frontend` |
| `npm run build` | **PASS** | Shared `tsc`, Backend `tsc`, Frontend `vite build` |
| Backend Tests (`vitest run`) | **432/432 PASS** | 47/47 test files |
| Frontend Tests (`vitest run`) | **114/114 PASS** | 25/25 test files |
| AWS S3 Integration | **Mock-Tested (7 tests)** | Live AWS upload requires user credentials |

## Security & Known Limitations

- **Deployment Boundary:** Targets localhost or controlled-network deployments; multi-user OAuth/RBAC is not implemented.
- **Code Studio:** Uses application-level path validation and syntax checks, not an OS container sandbox.
- **S3 Evidence Vault:** Generates `SHA-256` hashes with `AES256` SSE-S3; true WORM requires configuring S3 Object Lock in AWS.

See [SECURITY.md](SECURITY.md) and [docs/submission/LIMITATIONS_AND_FUTURE_SCOPE.md](docs/submission/LIMITATIONS_AND_FUTURE_SCOPE.md).

## Team — Build Bros (`CBFR26`)

- **Rishvin Reddy** (`@rishvinreddy`)
- **Navari Yashwanth Reddy** (`@yashwanthreddy`)
- **Pocharam Gayathri** (`@gayathri_pocharam`)
- **Yogamruth Reddy** (`@yogamruth`)

Licensed under the [MIT License](LICENSE).
