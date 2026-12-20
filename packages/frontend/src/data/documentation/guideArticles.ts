import type { GuideArticle } from './guideTypes';

export const GUIDE_ARTICLES_PART_1: GuideArticle[] = [
  {
    slug: 'introduction',
    order: '01',
    category: 'Overview & Foundations',
    audience: ['New Users', 'Developers & DevOps', 'Technical Evaluators'],
    title: 'Introduction & Product Overview',
    summary:
      'What Releascope is, the delivery problems it solves, its evidence-first philosophy, supported deployment model, and explicit product boundaries.',
    statusLabel: 'Implemented & Verified',
    version: '1.0.0',
    lastReviewed: '2026-12-20',
    readingMinutes: 5,
    appRoute: '/app',
    appRouteLabel: 'Open Telemetry Overview',
    keywords: ['releascope', 'overview', 'architecture', 'evidence', 'ci/cd', 'winter hacks', 'limitations'],
    prerequisites: ['Node.js >= 20 LTS', 'Optional: GitHub Fine-Grained PAT', 'Optional: Local Ollama runtime'],
    sections: [
      {
        id: 'what-is-releascope',
        heading: 'What Releascope Does',
        paragraphs: [
          'Releascope (built on the DeployPulse TypeScript monorepo) is a Software Delivery Intelligence & Release Assurance platform. It monitors GitHub Actions workflows, downloads and redacts CI logs, diagnoses failures using 47 deterministic rules, inspects code changes in Code Studio, and runs local Ollama AI investigations.',
          'Its operating principle is strict: AI assists. Evidence validates. Engineers decide. Deterministic CI outcomes, test results, and policy checks always outrank optimistic AI summaries.'
        ],
        bullets: [
          'Primary use cases: CI/CD failure triage, pre-release risk review, Winter Relief boundary-gate verification, and local-first AI code investigation.',
          'Supported deployment model: Single-team or controlled-network local/self-hosted Node.js + Express + SQLite WAL server serving the React 18.3 frontend.',
          'Product limitations: Does not implement multi-user OAuth/RBAC authentication, OS-level container sandboxing for Code Studio, or S3 Object Lock WORM retention.'
        ],
        diagram: {
          title: 'Releascope End-to-End Evidence Pipeline',
          caption: 'Verified data flow from GitHub Actions ingestion through deterministic diagnostics and local AI advisory.',
          nodes: [
            { id: 'gh', title: 'GitHub REST API', detail: 'Repos, branches, runs, jobs, diffs (ETag 304 cached)', tone: 'neutral' },
            { id: 'rules', title: '47-Rule Analyzer', detail: 'Deterministic log classification + secret redaction', tone: 'teal' },
            { id: 'ollama', title: 'Local Ollama Runtime', detail: '127.0.0.1:11434 · Advisory JSON investigation', tone: 'blue' },
            { id: 'gate', title: 'Policy Gate & Engineer', detail: 'CI failure overrides optimistic AI summaries', tone: 'dark' }
          ],
          mermaidSource: `flowchart LR
  GH["GitHub REST API (ETag 304)"] --> Rules["47-Rule Deterministic Analyzer"]
  Rules --> Ollama["Local Ollama (127.0.0.1:11434)"]
  Ollama --> Gate["Policy Gate & Engineer Sign-Off"]`
        }
      },
      {
        id: 'terminology',
        heading: 'Key Terminology',
        paragraphs: [
          'Releascope separates deterministic ground truth from advisory AI output across every screen.'
        ],
        table: {
          title: 'Core Platform Terms',
          columns: ['Term', 'Definition', 'Authoritative?'],
          rows: [
            ['Deterministic Diagnostics', '47 regex and pattern rules across 10 categories that classify CI logs with line-level evidence.', 'Yes (Evidence-backed)'],
            ['AI Advisory', 'Local Ollama/Qwen summaries grounded in retrieved logs and diffs via Zod schemas.', 'No (Advisory only)'],
            ['Release Gate', 'Policy evaluation combining CI status, deterministic findings, and 6-check diff validation.', 'Yes (Blocks on failure)'],
            ['Evidence Vault', 'Optional AWS S3 archival of canonical JSON bundles with SHA-256 hash and AES256 SSE-S3.', 'Tamper-evident (not WORM)']
          ]
        }
      }
    ],
    relatedSlugs: ['getting-started', 'core-concepts', 'architecture']
  },
  {
    slug: 'getting-started',
    order: '02',
    category: 'Overview & Foundations',
    audience: ['New Users', 'Developers & DevOps'],
    title: 'Getting Started & Installation',
    summary:
      'Verified commands to install dependencies, configure .env, initialize SQLite WAL, build the monorepo, and verify startup health.',
    statusLabel: 'Implemented & Verified',
    version: '1.0.0',
    lastReviewed: '2026-12-20',
    readingMinutes: 6,
    appRoute: '/app/settings',
    appRouteLabel: 'Verify Runtime in Settings',
    keywords: ['install', 'setup', 'env', 'npm run build', 'sqlite', 'start', 'typecheck', 'health'],
    prerequisites: ['Node.js >= 20 and npm', 'Git', 'Optional: Ollama binary installed locally'],
    sections: [
      {
        id: 'install-and-build',
        heading: 'Install, Typecheck & Build',
        paragraphs: [
          'Clone the repository and run the verified root workspace scripts. Building @deploypulse/shared is required before running backend or frontend builds.'
        ],
        steps: [
          'Install workspace dependencies with npm install.',
          'Copy .env.example to .env and configure PORT, DATABASE_PATH, and optional GITHUB_TOKEN or OLLAMA_MODEL.',
          'Run npm run typecheck to validate TypeScript across shared, backend, and frontend.',
          'Run npm run build to compile shared types, backend dist/server.js, and frontend Vite bundle.',
          'Start the production server with node packages/backend/dist/server.js (serves API + built frontend on port 3001).'
        ],
        code: {
          label: 'Monorepo Setup & Production Start',
          language: 'bash',
          code: `npm install
cp .env.example .env
npm run typecheck
npm run build
node packages/backend/dist/server.js`
        }
      },
      {
        id: 'dev-and-verify',
        heading: 'Development Mode & Health Verification',
        paragraphs: [
          'During active development, run backend and frontend dev servers in separate terminals, then verify database and API health via GET /api/health.'
        ],
        code: {
          label: 'Dev Servers & Health Check',
          language: 'bash',
          code: `# Terminal 1 — Backend (Express + SQLite WAL on port 3001)
npm run dev:backend

# Terminal 2 — Frontend (Vite dev server)
npm run dev:frontend

# Verify backend health
curl -s http://localhost:3001/api/health`
        },
        callout: {
          type: 'security',
          title: 'Never Commit .env Files',
          text: '.gitignore excludes .env, .env.*, *.pem, *.key, and SQLite databases. Only .env.example with placeholder values belongs in Git.'
        }
      }
    ],
    relatedSlugs: ['introduction', 'github-integration', 'deployment']
  },
  {
    slug: 'core-concepts',
    order: '03',
    category: 'Overview & Foundations',
    audience: ['New Users', 'Developers & DevOps', 'Technical Evaluators'],
    title: 'Core Concepts & Evidence Model',
    summary:
      'How repositories, workflow runs, deterministic rules, AI advisory outputs, and release decisions relate inside Releascope.',
    statusLabel: 'Implemented & Verified',
    version: '1.0.0',
    lastReviewed: '2026-12-20',
    readingMinutes: 5,
    appRoute: '/app',
    appRouteLabel: 'Explore Telemetry Overview',
    keywords: ['concepts', 'evidence', 'ground truth', 'deterministic', 'advisory', 'gate'],
    prerequisites: ['Basic familiarity with GitHub Actions'],
    sections: [
      {
        id: 'evidence-hierarchy',
        heading: 'Deterministic Truth vs AI Advisory',
        paragraphs: [
          'Releascope never lets a language model override a failing test or CI workflow. Instead, every investigation separates deterministic facts (exit codes, matched log lines, git diff hunks, and SQLite records) from AI-generated explanations.',
          'Every AI response passes through strict Zod schema validation and diff-grounding checks so invented file paths or fabricated line numbers are rejected before reaching the UI.'
        ],
        table: {
          title: 'Evidence Boundary Matrix',
          columns: ['Subsystem', 'Mechanism', 'Limitation / Boundary'],
          rows: [
            ['Diagnostics Engine', '47 deterministic regex/pattern rules', 'Pattern-based; does not execute code or AST taint analysis'],
            ['AI Intelligence', 'Local Ollama HTTP API + Zod schemas', 'Advisory only; subject to model context and JSON formatting'],
            ['Code Studio', 'Path-traversal validation + JSON/YAML/TS syntax check', 'Application-level validation; not an OS container sandbox'],
            ['S3 Evidence Vault', 'Canonical JSON + SHA-256 + AES256 SSE-S3', 'Hash generated at archive time; no S3 Object Lock WORM']
          ]
        }
      }
    ],
    relatedSlugs: ['introduction', 'diagnostics', 'release-assurance']
  },
  {
    slug: 'github-integration',
    order: '04',
    category: 'User Guide',
    audience: ['New Users', 'Developers & DevOps'],
    title: 'GitHub Integration & Encrypted Token Vault',
    summary:
      'Create a Fine-Grained PAT, configure minimum read-only permissions, and manage multiple tokens in the AES-256-GCM backend vault.',
    statusLabel: 'Implemented & Verified',
    version: '1.0.0',
    lastReviewed: '2026-12-20',
    readingMinutes: 6,
    appRoute: '/app/settings',
    appRouteLabel: 'Open GitHub Settings',
    keywords: ['github', 'pat', 'fine-grained', 'token', 'vault', 'aes-256-gcm', 'permissions', 'rate limit'],
    prerequisites: ['GitHub account with repository access'],
    sections: [
      {
        id: 'create-pat',
        heading: 'Minimum Fine-Grained PAT Permissions',
        paragraphs: [
          'Releascope only needs read-only permissions to discover repositories, inspect Actions workflow runs, stream job logs, and read files in Code Studio.'
        ],
        table: {
          title: 'Required Fine-Grained Token Scopes',
          columns: ['Permission', 'Access Level', 'Used By'],
          rows: [
            ['Metadata', 'Read-only', 'Repository discovery and branch listing'],
            ['Actions', 'Read-only', 'Workflow runs, jobs, and raw failure log downloads'],
            ['Contents', 'Read-only', 'Commit diffs and Code Studio workspace file inspection']
          ]
        }
      },
      {
        id: 'multi-token-vault',
        heading: 'Encrypted Multi-Token Vault & Pool Failover',
        paragraphs: [
          'You can configure GITHUB_TOKEN in .env or add one or more Fine-Grained/Classic PATs directly from the header Token Vault modal or Settings & Runtime. Tokens are encrypted with AES-256-GCM in SQLite and never returned to the browser.',
          'When multiple tokens are enabled in the pool, Releascope aggregates repositories across accounts and automatically fails over to another pooled token on 401, 403, or 429 rate-limit responses.'
        ],
        diagram: {
          title: 'Encrypted Multi-Token Vault Flow',
          nodes: [
            { title: 'Header / Settings UI', detail: 'Paste github_pat_... or ghp_... (never stored in localStorage)', tone: 'blue' },
            { title: 'Backend Token Vault', detail: 'Verifies /user + encrypts with AES-256-GCM in SQLite', tone: 'teal' },
            { title: 'Multi-Token Pool', detail: 'Auto-failover on 401/403/429 & multi-account repo aggregation', tone: 'dark' }
          ],
          mermaidSource: `flowchart LR
  UI["Header / Settings UI"] --> Vault["Backend Token Vault (AES-256-GCM)"]
  Vault --> Pool["Multi-Token Pool (401/403/429 Failover)"]`
        },
        callout: {
          type: 'security',
          title: 'Zero Browser Credential Exposure',
          text: 'Never place GitHub PATs in frontend code, Vite env vars (VITE_*), or localStorage. Only masked metadata (owner, label, masked prefix) is returned by GET /api/settings/github-tokens.'
        }
      }
    ],
    relatedSlugs: ['telemetry', 'security', 'troubleshooting']
  },
  {
    slug: 'telemetry',
    order: '05',
    category: 'User Guide',
    audience: ['New Users', 'Developers & DevOps'],
    title: 'Telemetry Overview',
    summary:
      'Inspect live GitHub API quota, active poller cadence, repository connection state, and delivery health metrics.',
    statusLabel: 'Implemented & Verified',
    version: '1.0.0',
    lastReviewed: '2026-12-20',
    readingMinutes: 4,
    appRoute: '/app',
    appRouteLabel: 'Open Telemetry Overview',
    keywords: ['telemetry', 'overview', 'quota', 'poller', 'dashboard', 'status'],
    prerequisites: ['Backend running on port 3001', 'Optional GitHub PAT for live repos'],
    sections: [
      {
        id: 'telemetry-signals',
        heading: 'Live System & Repository Signals',
        paragraphs: [
          'Telemetry Overview (/app) aggregates backend health, SQLite WAL status, active GitHub rate-limit quota, 30s background polling cadence, and repository workflow summaries.',
          'Select any repository from the top bar or run the built-in Winter Relief simulation to populate analyses without waiting for a live CI failure.'
        ],
        bullets: [
          'Header chips show active GitHub identity, Ollama runtime state, remaining GitHub API quota, and 30s poller status.',
          'Recent failure analyses link directly into detailed rule evidence and remediation steps.'
        ]
      }
    ],
    relatedSlugs: ['continuous-monitoring', 'workflow-explorer', 'settings']
  },
  {
    slug: 'continuous-monitoring',
    order: '06',
    category: 'User Guide',
    audience: ['Developers & DevOps'],
    title: 'Continuous Monitor & Deletion Guard',
    summary:
      'Conditional ETag 304 polling, per-branch commit tracking, auto-AI analysis toggles, and Deleted/Missing branch protection.',
    statusLabel: 'Implemented & Verified',
    version: '1.0.0',
    lastReviewed: '2026-12-20',
    readingMinutes: 5,
    appRoute: '/app/monitor',
    appRouteLabel: 'Open Continuous Monitor',
    keywords: ['monitoring', 'polling', 'etag', '304', 'branches', 'deletion guard'],
    prerequisites: ['GitHub Token configured in .env or Token Vault'],
    sections: [
      {
        id: 'conditional-polling',
        heading: 'ETag Conditional Polling & Branch Lifecycle',
        paragraphs: [
          'The RepositoryMonitorService polls GitHub repositories on a configurable interval (default 30 seconds via GITHUB_POLL_INTERVAL_SECONDS) using conditional If-None-Match ETag headers so unchanged repositories return 304 Not Modified without consuming rate-limit quota.',
          'When a branch disappears remotely, Releascope marks it DELETED rather than silently purging historical commit events or AI analyses.'
        ],
        bullets: [
          'Toggle monitoring active/paused per repository or globally from Settings & Runtime.',
          'Inspect per-branch AI analysis policies and commit push history.'
        ]
      }
    ],
    relatedSlugs: ['telemetry', 'workflow-explorer', 'settings']
  }
];
