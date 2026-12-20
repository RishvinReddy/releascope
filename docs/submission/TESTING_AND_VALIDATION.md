# Testing & Validation

All results below were observed from direct command execution on the current repository state (December 20, 2026).

| Validation | Result | Evidence / Command |
| :--- | :--- | :--- |
| **TypeScript Typecheck** | **PASS** | `npm run typecheck` (`shared`, `backend`, `frontend`) — exit code `0` |
| **Production Build** | **PASS** | `npm run build` (`tsc` + `vite build`) — exit code `0` |
| **Frontend Tests** | **PASS (114/114)** | `npm test --workspace=@deploypulse/frontend` — 25/25 test files passed |
| **Backend Tests** | **PASS (432/432)** | `npm test --workspace=@deploypulse/backend` — 47/47 test files passed |
| **Total Automated Suite** | **PASS (546/546)** | 72/72 test files across backend + frontend |
| **Git Diff Hygiene** | **PASS** | `git diff --check` — exit code `0` |
| **AWS S3 Integration** | **MOCK-TESTED (7 tests)** | `s3-evidence.service.test.ts` (4) + `aws.router.test.ts` (3); live AWS upload not verified |
| **Live GitHub Integration** | **NOT LIVE-VERIFIED IN CI** | Covered by reliability/mock tests; requires user PAT at runtime |
| **Live Ollama Integration** | **NOT LIVE-VERIFIED IN CI** | Covered by mocked client/management tests; requires local Ollama daemon at runtime |
| **Docker Image Build** | **BLOCKED (ENV)** | Docker CLI/daemon not running in local verification environment |

> **Note on Backend Test Execution:** Supertest integration tests bind ephemeral `127.0.0.1` TCP ports and therefore require an environment that permits local socket binding.
