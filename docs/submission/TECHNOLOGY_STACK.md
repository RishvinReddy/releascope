# Technology Stack

All versions below are verified directly from `package.json`, `packages/backend/package.json`, `packages/frontend/package.json`, and `packages/shared/package.json`.

| Layer | Technology | Version / Spec | Purpose |
| :--- | :--- | :--- | :--- |
| **Language** | TypeScript | `^5.7.3` | Strict typing across shared contracts, backend, and frontend |
| **Frontend** | React & React DOM | `^18.3.1` | Single-page application & interactive consoles |
| **Build Tool** | Vite | `^6.1.0` | Frontend bundling and dev server |
| **Editor & UI** | `@monaco-editor/react`, `lucide-react`, `framer-motion` | `^4.7.0`, `^1.65.0`, `^14.9.0` | Code Studio editor, icons, and accessible motion |
| **Backend** | Node.js + Express | Node LTS, `express ^4.21.2` | REST API, static frontend serving, background poller |
| **Database** | `better-sqlite3` | `^13.0.3` (WAL mode) | Local persistence for analyses, monitor state, workspaces, downloads, PATs |
| **Validation & Security** | `zod`, `helmet`, `cors` | `^4.6.7`, `^8.0.0`, `^2.8.5` | Request/AI schema validation, HTTP security headers, CORS |
| **Cloud Storage (Optional)** | `@aws-sdk/client-s3` | `^3.1194.0` | Optional S3 Evidence Vault archival |
| **Local AI Runtime** | Ollama HTTP API | `http://127.0.0.1:11434` | Local model discovery, `/api/pull`, `/api/ps`, `/api/chat` (default `qwen3.5:9b`) |
| **Testing** | Vitest, Supertest, Testing Library | `^3.0.0`, `^7.0.0`, `^16.3.3` | Unit, API integration, security regression, and UI component tests |
