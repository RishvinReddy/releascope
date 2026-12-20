# Setup & Installation

## Prerequisites

- **Node.js** `>= 20 LTS` and `npm`
- **Git**
- **Optional:** [Ollama](https://ollama.com/) installed locally (`http://127.0.0.1:11434`) with a model such as `qwen3.5:9b`
- **Optional:** GitHub Fine-Grained PAT (`Metadata`, `Actions`, `Contents` — all read-only)

## Step-by-Step Setup

```bash
git clone https://github.com/RishvinReddy/releascope.git
cd releascope
npm install
cp .env.example .env
npm run typecheck
npm run build
node packages/backend/dist/server.js
```

## Development Mode

```bash
# Terminal 1 — Express backend + SQLite WAL (port 3001)
npm run dev:backend

# Terminal 2 — Vite React frontend
npm run dev:frontend
```

## Health Verification

```bash
curl -s http://localhost:3001/api/health
```

Expected response: `{"status":"ok","version":"1.0.0",...,"database":"connected"}`.
