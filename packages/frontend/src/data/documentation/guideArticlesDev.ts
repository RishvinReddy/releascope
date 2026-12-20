import type { GuideArticle } from './guideTypes';

export const GUIDE_ARTICLES_DEV: GuideArticle[] = [
  {
    slug: 'api-reference',
    order: '16',
    category: 'Developer Documentation',
    audience: ['Developers & DevOps', 'Technical Evaluators'],
    title: 'API Reference (Express REST Endpoints)',
    summary:
      'Verified REST endpoints mounted under /api in packages/backend/src/app.ts, grouped by domain with parameters, payloads, and status codes.',
    statusLabel: 'Verified Against Routers',
    version: '1.0.0',
    lastReviewed: '2026-12-20',
    readingMinutes: 10,
    appRoute: '/app/settings',
    appRouteLabel: 'Test Runtime Endpoints',
    keywords: ['api', 'rest', 'endpoints', 'health', 'repos', 'analyses', 'local-ai', 'code-studio', 'aws', 'settings'],
    prerequisites: ['Backend running on http://localhost:3001'],
    sections: [
      {
        id: 'api-conventions',
        heading: 'Base URL, Auth Boundary & Error Envelope',
        paragraphs: [
          'All backend routes are registered in packages/backend/src/app.ts under the /api prefix (with Code Studio mounted at /api/code-studio). Requests accept and return application/json with a 10MB body limit.',
          'Authentication note: Releascope does not enforce multi-user session tokens; it is designed for local or controlled-network operation. Errors return structured JSON from the centralized errorHandler middleware.'
        ]
      },
      {
        id: 'health-and-github',
        heading: 'Health, GitHub & Repository Endpoints',
        paragraphs: ['Core endpoints for verifying server/SQLite health, GitHub PAT status, and Actions workflows.'],
        endpoints: [
          {
            method: 'GET',
            path: '/api/health',
            summary: 'Check Express runtime uptime, app version, and SQLite database connectivity.',
            auth: 'None (Local/Controlled Network)',
            responseExample: `{
  "status": "ok",
  "version": "1.0.0",
  "timestamp": "2026-12-20T11:30:00.000Z",
  "uptime": 42,
  "database": "connected"
}`,
            statusCodes: [
              { code: 200, meaning: 'Database connected' },
              { code: 503, meaning: 'Database unavailable' }
            ]
          },
          {
            method: 'GET',
            path: '/api/github/connection',
            summary: 'Verify active GitHub PAT authentication, token identity, and API reachability.',
            statusCodes: [
              { code: 200, meaning: 'Connection status returned' },
              { code: 500, meaning: 'Unexpected verification error' }
            ]
          },
          {
            method: 'GET',
            path: '/api/github/repositories',
            summary: 'List accessible repositories across configured/pooled GitHub tokens.',
            parameters: [
              { name: 'page', location: 'query', type: 'integer', required: false, description: '1-indexed page number (default 1)' },
              { name: 'perPage', location: 'query', type: 'integer', required: false, description: 'Items per page (1-100, default 30)' },
              { name: 'all', location: 'query', type: 'boolean', required: false, description: 'Set true to fetch all accessible repos' }
            ],
            statusCodes: [
              { code: 200, meaning: 'Repository list returned' },
              { code: 400, meaning: 'INVALID_PAGINATION_PARAM' }
            ]
          },
          {
            method: 'GET',
            path: '/api/repos/:owner/:repo/runs',
            summary: 'Retrieve recent GitHub Actions workflow runs for a repository.',
            parameters: [
              { name: 'owner', location: 'path', type: 'string', required: true, description: 'GitHub owner or organization' },
              { name: 'repo', location: 'path', type: 'string', required: true, description: 'Repository name' },
              { name: 'conclusion', location: 'query', type: 'string', required: false, description: 'Filter by run conclusion (e.g., failure)' },
              { name: 'branch', location: 'query', type: 'string', required: false, description: 'Filter by branch name' }
            ]
          }
        ]
      },
      {
        id: 'analysis-and-demo',
        heading: 'Diagnostics, Analyses & Winter Relief Demo',
        paragraphs: ['Run 47-rule deterministic analysis against failed GitHub jobs or trigger the Winter Relief 0°C demo.'],
        endpoints: [
          {
            method: 'GET',
            path: '/api/analyses',
            summary: 'List paginated failure analyses with category, severity, and repository filters.',
            parameters: [
              { name: 'page', location: 'query', type: 'integer', required: false, description: 'Positive integer (default 1)' },
              { name: 'perPage', location: 'query', type: 'integer', required: false, description: '1-100 (default 20)' },
              { name: 'failureCategory', location: 'query', type: 'string', required: false, description: 'One of 10 analyzer categories' },
              { name: 'severity', location: 'query', type: 'string', required: false, description: 'CRITICAL | HIGH | MEDIUM | LOW' }
            ]
          },
          {
            method: 'POST',
            path: '/api/repos/:owner/:repo/runs/:runId/analyze',
            summary: 'Stream failed job logs (10MB cap), redact secrets, run 47-rule analyzer, and persist results.',
            parameters: [
              { name: 'owner', location: 'path', type: 'string', required: true, description: 'Repository owner' },
              { name: 'repo', location: 'path', type: 'string', required: true, description: 'Repository name' },
              { name: 'runId', location: 'path', type: 'integer', required: true, description: 'GitHub Actions run ID' },
              { name: 'force', location: 'query', type: 'boolean', required: false, description: 'Bypass cached analysis if true' }
            ],
            statusCodes: [
              { code: 200, meaning: 'Analysis completed' },
              { code: 400, meaning: 'JOB_NOT_FAILED or INVALID_PARAMETER' }
            ]
          },
          {
            method: 'POST',
            path: '/api/demo/winter-relief',
            summary: 'Execute the reproducible 0°C boundary regression scenario through the real 47-rule analyzer.'
          }
        ]
      },
      {
        id: 'ai-and-local-hub',
        heading: 'AI Intelligence, Chat & Local AI Model Hub',
        paragraphs: ['Local Ollama lifecycle, structured intelligence pipelines, conversational workspace, and model management.'],
        endpoints: [
          {
            method: 'POST',
            path: '/api/ai/intelligence/incident',
            summary: 'Generate structured Incident Intelligence advisory from failed run evidence.'
          },
          {
            method: 'POST',
            path: '/api/ai/intelligence/release-readiness',
            summary: 'Generate Release Readiness advisory report grounded in CI and diagnostic findings.'
          },
          {
            method: 'POST',
            path: '/api/ai/chat/conversations/:id/messages',
            summary: 'Send a scoped message in AI Command Center (Single Repo, Multi-Repo, Entire GitHub, Workflow, PR).'
          },
          {
            method: 'GET',
            path: '/api/local-ai/runtime',
            summary: 'Check local Ollama runtime connectivity (127.0.0.1:11434), version, and active model.'
          },
          {
            method: 'GET',
            path: '/api/local-ai/catalog',
            summary: 'Query discoverable Ollama model families, variants, and capability tags.'
          },
          {
            method: 'POST',
            path: '/api/local-ai/models/pull',
            summary: 'Start a background model pull via Ollama native /api/pull with SQLite job tracking.',
            requestExample: `{
  "model": "nomic-embed-text:latest"
}`
          },
          {
            method: 'PUT',
            path: '/api/local-ai/assignments',
            summary: 'Assign an installed model to a Releascope capability after validating compatibility.'
          }
        ]
      },
      {
        id: 'studio-aws-settings',
        heading: 'Code Studio, AWS S3 Vault & Settings',
        paragraphs: ['Workspace file management, optional S3 evidence archival, and encrypted GitHub token vault CRUD.'],
        endpoints: [
          {
            method: 'POST',
            path: '/api/code-studio/workspaces',
            summary: 'Create a Code Studio workspace snapshot for a repository and branch.'
          },
          {
            method: 'POST',
            path: '/api/code-studio/workspaces/:workspaceId/validate',
            summary: 'Run static JSON/YAML/TypeScript syntax validation on workspace changes.'
          },
          {
            method: 'POST',
            path: '/api/aws/evidence/archive',
            summary: 'Archive canonical JSON evidence bundle with SHA-256 hash and AES256 SSE-S3 (when AWS_S3_BUCKET is set).'
          },
          {
            method: 'POST',
            path: '/api/settings/github-tokens',
            summary: 'Verify a GitHub PAT against /user and store it encrypted (AES-256-GCM) in SQLite.'
          }
        ]
      }
    ],
    relatedSlugs: ['architecture', 'security', 'deployment']
  },
  {
    slug: 'architecture',
    order: '17',
    category: 'Developer Documentation',
    audience: ['Developers & DevOps', 'Technical Evaluators'],
    title: 'System Architecture & Verified Data Flows',
    summary:
      'Monorepo layout, Express middleware stack, SQLite WAL persistence, and subsystem interaction diagrams.',
    statusLabel: 'Implemented & Verified',
    version: '1.0.0',
    lastReviewed: '2026-12-20',
    readingMinutes: 7,
    keywords: ['architecture', 'monorepo', 'sqlite', 'wal', 'express', 'react', 'shared', 'mermaid'],
    prerequisites: ['Familiarity with TypeScript monorepos and Express'],
    sections: [
      {
        id: 'monorepo-layout',
        heading: 'Monorepo Packages & Responsibilities',
        paragraphs: [
          'Releascope is organized into three npm workspaces: @deploypulse/shared (TypeScript contracts), @deploypulse/backend (Express 4 + better-sqlite3 + Zod + AWS SDK v3), and @deploypulse/frontend (React 18.3 + Vite 6 + Lucide).'
        ],
        table: {
          title: 'Workspace Package Map',
          columns: ['Package', 'Path', 'Primary Responsibilities'],
          rows: [
            ['@deploypulse/shared', 'packages/shared', 'Shared TypeScript interfaces for analyses, monitoring, AI, and AWS evidence'],
            ['@deploypulse/backend', 'packages/backend', 'Express REST API, SQLite WAL DB + migrations, GitHub/Ollama/S3 clients, 47 rules'],
            ['@deploypulse/frontend', 'packages/frontend', 'React 18.3 SPA, landing page, application shell, Code Studio, Local AI Hub, Docs']
          ]
        }
      },
      {
        id: 'overall-diagram',
        heading: 'Overall System & Data Persistence Flow',
        paragraphs: [
          'The backend opens SQLite in WAL mode (journal_mode = WAL, foreign_keys = ON, busy_timeout = 5000) and executes idempotent schema migrations on startup. Helmet CSP headers, CORS controls, and a 10MB JSON body cap protect the Express boundary.'
        ],
        diagram: {
          title: 'Releascope Runtime Component Architecture',
          nodes: [
            { title: 'React 18.3 SPA', detail: 'Vite bundle served from Express static or port 5173', tone: 'blue' },
            { title: 'Express API Layer', detail: 'Helmet, CORS, Zod validation, 12 routers under /api', tone: 'teal' },
            { title: 'SQLite WAL Store', detail: 'Analyses, monitor state, Code Studio, encrypted PATs', tone: 'dark' },
            { title: 'External / Local Runtimes', detail: 'GitHub REST API, Ollama 127.0.0.1:11434, Optional AWS S3', tone: 'neutral' }
          ],
          mermaidSource: `flowchart LR
  SPA["React 18.3 SPA"] --> API["Express API (/api/*)"]
  API --> DB["SQLite WAL + Migrations"]
  API --> GH["GitHub REST API"]
  API --> OL["Local Ollama (127.0.0.1:11434)"]
  API -. optional .-> S3["AWS S3 Evidence Vault"]`
        }
      }
    ],
    relatedSlugs: ['api-reference', 'security', 'core-concepts']
  },
  {
    slug: 'security',
    order: '18',
    category: 'Developer Documentation',
    audience: ['Developers & DevOps', 'Technical Evaluators'],
    title: 'Security, Privacy & Threat Model',
    summary:
      'Implemented protections (secret redaction, AES-256-GCM vault, loopback SSRF guards, path validation) and explicit operational boundaries.',
    statusLabel: 'Audited & Verified',
    version: '1.0.0',
    lastReviewed: '2026-12-20',
    readingMinutes: 7,
    appRoute: '/app/settings',
    appRouteLabel: 'Inspect Security Controls in Settings',
    keywords: ['security', 'privacy', 'redaction', 'ssrf', 'loopback', 'path traversal', 'worm', 'sandbox'],
    prerequisites: ['Review before deploying beyond localhost'],
    sections: [
      {
        id: 'implemented-vs-recommended',
        heading: 'Implemented Controls vs Operational Boundaries',
        paragraphs: [
          'Releascope reports its exact security posture transparently via GET /api/settings/security. Evaluators should distinguish implemented code-level safeguards from infrastructure controls that require external deployment hardening.'
        ],
        table: {
          title: 'Verified Security Control Matrix',
          columns: ['Control', 'Status', 'Actual Implementation / Limitation'],
          rows: [
            ['CI Log & Prompt Secret Redaction', 'IMPLEMENTED', 'Strips GitHub PATs, AWS keys, Bearer tokens, and private keys prior to SQLite or Ollama prompts.'],
            ['Encrypted GitHub Token Vault', 'IMPLEMENTED', 'Encrypts UI-saved PATs with AES-256-GCM in SQLite; never returns raw tokens to clients.'],
            ['Ollama Loopback Guard', 'IMPLEMENTED', 'Restricts Ollama management calls to loopback / configured local base URL to prevent SSRF.'],
            ['Schema & Path Validation', 'IMPLEMENTED', 'Zod request schemas + Code Studio path-traversal rejection; NOT an OS container sandbox.'],
            ['Production Error Masking', 'IMPLEMENTED', 'Centralized errorHandler omits raw stack traces when NODE_ENV=production.'],
            ['Multi-User Auth & RBAC', 'NOT IMPLEMENTED', 'No login/OAuth layer; place behind VPN, reverse-proxy auth, or localhost only.'],
            ['S3 Object Lock / WORM', 'NOT IMPLEMENTED', 'Uses SHA-256 digest + AES256 SSE-S3; configure S3 Object Lock in AWS for true WORM.']
          ]
        }
      },
      {
        id: 'network-boundaries',
        heading: 'Local Inference vs External Network Traffic',
        paragraphs: [
          'While AI inference stays local on 127.0.0.1:11434, Releascope is NOT a fully air-gapped offline tool when GitHub integration or optional AWS S3 Evidence Vault archival is enabled.'
        ],
        callout: {
          type: 'security',
          title: 'Public Deployment Warning',
          text: 'Do not expose port 3001 directly to the public internet without adding an authenticating reverse proxy (OAuth2 Proxy, Tailscale, or VPC ingress restrictions), because Releascope does not ship built-in multi-user authentication.'
        }
      }
    ],
    relatedSlugs: ['github-integration', 'deployment', 'release-assurance']
  },
  {
    slug: 'deployment',
    order: '19',
    category: 'Developer Documentation',
    audience: ['Developers & DevOps', 'Technical Evaluators'],
    title: 'Deployment, Operations & Environment Variables',
    summary:
      'Complete .env reference, production build startup, SQLite persistence, backup considerations, and local-vs-remote Ollama boundaries.',
    statusLabel: 'Verified Against .env.example',
    version: '1.0.0',
    lastReviewed: '2026-12-20',
    readingMinutes: 6,
    keywords: ['deployment', 'env', 'production', 'sqlite', 'backup', 's3', 'ollama_base_url', 'docker'],
    prerequisites: ['Node.js >= 20 LTS'],
    sections: [
      {
        id: 'env-reference',
        heading: 'Verified Environment Variables (.env.example)',
        paragraphs: [
          'All environment variables below are read by packages/backend/src/config.ts and documented in .env.example.'
        ],
        table: {
          title: 'Environment Configuration Reference',
          columns: ['Variable', 'Default / Example', 'Purpose'],
          rows: [
            ['NODE_ENV', 'production', 'Controls error stack masking and runtime mode'],
            ['PORT', '3001', 'HTTP listen port for Express API and built SPA'],
            ['DATABASE_PATH', './data/deploypulse.sqlite', 'SQLite WAL database file location'],
            ['GITHUB_TOKEN', '(empty)', 'Optional fallback GitHub PAT (read-only Metadata, Actions, Contents)'],
            ['GITHUB_POLL_INTERVAL_SECONDS', '30', 'Background conditional ETag polling cadence'],
            ['MAX_LOG_SIZE_BYTES', '10485760', '10MB cap on streamed GitHub Actions job logs'],
            ['OLLAMA_BASE_URL', 'http://127.0.0.1:11434', 'Local Ollama daemon endpoint'],
            ['OLLAMA_MODEL', 'qwen3.5:9b', 'Default local model for AI intelligence'],
            ['OLLAMA_TIMEOUT_MS', '120000', 'Inference request timeout in milliseconds'],
            ['AWS_S3_BUCKET', '(empty)', 'Optional S3 bucket for tamper-evident JSON evidence bundles'],
            ['AWS_S3_ENDPOINT', '(empty)', 'Optional S3-compatible endpoint (e.g., LocalStack http://127.0.0.1:4566)']
          ]
        }
      },
      {
        id: 'local-vs-remote',
        heading: 'Local-First Ollama vs Remote Server Hosting',
        paragraphs: [
          'When running Releascope locally, the backend talks directly to Ollama on your machine. If you host Releascope on a remote VM or cloud instance, model downloads and inference occur on that remote host—not on a browser visitor’s laptop.'
        ],
        callout: {
          type: 'note',
          title: 'SQLite Backup & Docker Note',
          text: 'Because SQLite runs in WAL mode, back up the database using SQLite online backup (or packages/backend/src/database/backup.cli.ts) rather than copying only the main .sqlite file while -wal is active. Docker builds require an active Docker daemon.'
        }
      }
    ],
    relatedSlugs: ['getting-started', 'security', 'troubleshooting']
  }
];
