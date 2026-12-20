# Implementation Details

## Monorepo Layout

```
packages/
├── shared/     # @deploypulse/shared — TypeScript contracts & domain types
├── backend/    # @deploypulse/backend — Express 4 API, SQLite WAL, analyzers, AI, AWS S3
└── frontend/   # @deploypulse/frontend — React 18.3 SPA, Landing, App Shell, Code Studio, Guide
```

## Backend Modules & Routers (`packages/backend/src/`)

- `routes/health.router.ts` — `GET /api/health`
- `routes/repositories.router.ts` — `GET /api/repos/:owner/:repo`, `/runs`, `/runs/:runId/jobs`
- `routes/analysis.router.ts` — `GET /api/analyses`, `GET /api/analyses/:analysisId`, `POST /api/repos/:owner/:repo/runs/:runId/analyze`
- `routes/github.account.router.ts` — `GET /api/github/connection`, `/account`, `/repositories`, `/permissions`
- `routes/monitoring.router.ts` — `GET/POST/PUT` monitoring status, repositories, events, branch policies
- `routes/ai.router.ts` — `GET /api/ai/status`, `POST /api/ai/ollama/start|stop`, `POST /api/ai/intelligence/*`
- `routes/ai-chat.router.ts` — `GET/POST/PATCH/DELETE` conversations, messages, workspaces, GitHub inventory
- `modules/ollama-management/ollama-management.router.ts` — `/api/local-ai/*` (runtime, hardware, catalog, pull, downloads, models, compare, assignments)
- `modules/code-studio/code-studio.router.ts` — `/api/code-studio/*` (workspaces, tree, file, revert, AI explain/analyze/patch, validate)
- `routes/aws.router.ts` — `GET /api/aws/status`, `POST /api/aws/evidence/archive`, `GET /api/aws/evidence/archives`
- `routes/demo.router.ts` — `GET/POST /api/demo/winter-relief`
- `routes/settings.router.ts` — `/api/settings/*` (overview, monitoring, rules, security, export, encrypted GitHub token vault)

## Frontend Routes (`packages/frontend/src/AppRoot.tsx` & `App.tsx`)

- Public routes: `/`, `/journal`, `/guide`, `/guide/:slug`, `/team/:slug`
- Workspace routes: `/app` (Telemetry Overview), `/app/monitor`, `/app/studio`, `/app/ai`, `/app/ai-chat`, `/app/local-ai`, `/app/explorer`, `/app/archive`, `/app/rules`, `/app/settings`
