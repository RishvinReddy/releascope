import type { GuideArticle } from './guideTypes';

export const GUIDE_ARTICLES_PART_2: GuideArticle[] = [
  {
    slug: 'workflow-explorer',
    order: '07',
    category: 'User Guide',
    audience: ['New Users', 'Developers & DevOps'],
    title: 'Workflow Explorer & Winter Relief Demo',
    summary:
      'Browse GitHub Actions runs and jobs, trigger deterministic log analysis, or run the reproducible 0°C Winter Relief regression.',
    statusLabel: 'Implemented & Verified',
    version: '1.0.0',
    lastReviewed: '2026-12-20',
    readingMinutes: 5,
    appRoute: '/app/explorer',
    appRouteLabel: 'Open Workflow Explorer',
    keywords: ['workflow', 'explorer', 'runs', 'jobs', 'logs', 'winter relief', '0c', 'demo'],
    prerequisites: ['Repository selected or Winter Relief Demo triggered'],
    sections: [
      {
        id: 'run-investigation',
        heading: 'Inspecting Runs, Jobs & Redacted Logs',
        paragraphs: [
          'Workflow Explorer (/app/explorer) lists recent GitHub Actions runs with branch and conclusion filters. Clicking a failed run fetches its jobs and lets you trigger POST /api/repos/:owner/:repo/runs/:runId/analyze.',
          'Logs are streamed with a 10MB cap (MAX_LOG_SIZE_BYTES), normalized, and scrubbed of credentials before deterministic rule matching runs.'
        ]
      },
      {
        id: 'winter-relief-demo',
        heading: 'Winter Relief 0°C Boundary Regression',
        paragraphs: [
          'The Winter Relief demonstration reproduces an operational cold-weather alert regression: a condition changed from temperature <= 0 to temperature < 0, causing alerts at exactly 0°C to be missed.',
          'Triggering the simulation via POST /api/demo/winter-relief runs the real 47-rule analyzer against the failing assertion log, persists an evidence-backed report, and blocks release.'
        ],
        code: {
          label: 'Run Winter Relief Simulation via API',
          language: 'bash',
          code: `curl -X POST http://localhost:3001/api/demo/winter-relief`
        }
      }
    ],
    relatedSlugs: ['diagnostics', 'release-assurance', 'troubleshooting']
  },
  {
    slug: 'diagnostics',
    order: '08',
    category: 'User Guide',
    audience: ['Developers & DevOps', 'Technical Evaluators'],
    title: 'Diagnostics Engine (47 Deterministic Rules)',
    summary:
      'How the 10-category deterministic rule registry classifies CI logs, assigns severity, and extracts line-level evidence.',
    statusLabel: 'Implemented & Verified',
    version: '1.0.0',
    lastReviewed: '2026-12-20',
    readingMinutes: 5,
    appRoute: '/app/rules',
    appRouteLabel: 'Open Diagnostic Rules',
    keywords: ['diagnostics', '47 rules', 'severity', 'regex', 'categories', 'evidence', 'false positives'],
    prerequisites: ['Failed workflow log or Analysis Archive entry'],
    sections: [
      {
        id: 'rule-registry',
        heading: '10 Rule Categories & Severity Scoring',
        paragraphs: [
          'Releascope registers 47 deterministic rules in packages/backend/src/services/analyzer/rules/ across 10 categories: dependency, test, build, lint, docker, configuration, permission, network, resource, and unknown.',
          'Each matched rule captures exact line numbers, matched log excerpts, confidence/specificity weighting, and actionable remediation steps. Rules are read-only at runtime (mutable: false) to guarantee reproducible scoring.'
        ],
        bullets: [
          'Deterministic matching executes in milliseconds without calling any LLM.',
          'Limitation: Regex-based log classification can miss non-standard custom test runner formats or emit low-confidence matches on noisy stack traces.'
        ]
      }
    ],
    relatedSlugs: ['workflow-explorer', 'release-assurance', 'core-concepts']
  },
  {
    slug: 'code-studio',
    order: '09',
    category: 'User Guide',
    audience: ['Developers & DevOps', 'Technical Evaluators'],
    title: 'Code Studio Workspace',
    summary:
      'Inspect repository files, request local AI explanations, review proposed patches, revert edits, and understand path-validation boundaries.',
    statusLabel: 'Implemented & Verified',
    version: '1.0.0',
    lastReviewed: '2026-12-20',
    readingMinutes: 5,
    appRoute: '/app/studio',
    appRouteLabel: 'Open Code Studio',
    keywords: ['code studio', 'workspace', 'monaco', 'diff', 'patch', 'revert', 'path validation', 'sandbox'],
    prerequisites: ['GitHub repository accessible via configured PAT'],
    sections: [
      {
        id: 'workspace-operations',
        heading: 'File Tree, Editing & Patch Review',
        paragraphs: [
          'Code Studio (/app/studio) creates isolated workspace snapshots in SQLite so engineers can browse repository trees, edit files in Monaco, run static JSON/YAML/TS syntax validation, and review AI-generated patches.',
          'Every file modification supports one-click revert to the original repository snapshot before any external commit is ever considered.'
        ],
        callout: {
          type: 'warning',
          title: 'Application Path Validation vs OS Sandboxing',
          text: 'Code Studio enforces strict path-traversal rejection and syntax checks at the Express/service layer. It is NOT an OS-level container or VM execution sandbox and does not run untrusted user binaries.'
        }
      }
    ],
    relatedSlugs: ['ai-intelligence', 'security', 'api-reference']
  },
  {
    slug: 'ai-intelligence',
    order: '10',
    category: 'User Guide',
    audience: ['New Users', 'Developers & DevOps'],
    title: 'AI Intelligence & AI Command Center',
    summary:
      'Use the 5 structured intelligence modes and multi-scope GitHub workspace chat backed by local Ollama inference.',
    statusLabel: 'Implemented & Verified',
    version: '1.0.0',
    lastReviewed: '2026-12-20',
    readingMinutes: 6,
    appRoute: '/app/ai-chat',
    appRouteLabel: 'Open AI Command Center',
    keywords: ['ai intelligence', 'ai command center', 'incident', 'change risk', 'release readiness', 'release notes', 'q&a'],
    prerequisites: ['Local Ollama daemon running (e.g., qwen3.5:9b)'],
    sections: [
      {
        id: 'five-capabilities',
        heading: 'Five Grounded AI Capabilities',
        paragraphs: [
          'Releascope AI exposes five specialized intelligence pipelines (/api/ai/intelligence/*) plus the conversational AI Command Center (/app/ai-chat) supporting Single Repo, Multi-Repo, Entire GitHub, Workflow Investigation, and PR/Change Review scopes.',
          'All prompts pass through secret redaction and prompt-injection delimiters, and responses are validated against Zod schemas before rendering.'
        ],
        bullets: [
          'Incident Intelligence: Correlates failed runs, normalized logs, and diagnostic rules.',
          'Change Risk Assessment: Reviews commit diffs and changed files for regressions.',
          'Release Readiness Advisor: Summarizes CI health, findings, and blockers.',
          'Release Notes & Changelogs: Drafts markdown release notes from verified commits.',
          'Repository Q&A: Answers questions grounded strictly in retrieved GitHub and SQLite evidence.'
        ]
      }
    ],
    relatedSlugs: ['local-ai', 'code-studio', 'release-assurance']
  },
  {
    slug: 'local-ai',
    order: '11',
    category: 'User Guide',
    audience: ['New Users', 'Developers & DevOps', 'Technical Evaluators'],
    title: 'Local AI Model Hub & Ollama Fundamentals',
    summary:
      'How Releascope connects to 127.0.0.1:11434, detects host hardware, discovers Ollama models, and enforces loopback safety.',
    statusLabel: 'Implemented & Verified',
    version: '1.0.0',
    lastReviewed: '2026-12-20',
    readingMinutes: 6,
    appRoute: '/app/local-ai',
    appRouteLabel: 'Open Local AI Model Hub',
    keywords: ['ollama', 'local ai', 'model hub', 'loopback', 'hardware', 'ram', 'vram', '11434'],
    prerequisites: ['Ollama installed locally on the host running Releascope backend'],
    sections: [
      {
        id: 'ollama-architecture',
        heading: 'Local-First Runtime Boundary',
        paragraphs: [
          'The Local AI Model Hub (/app/local-ai) communicates with the Ollama HTTP API running on the same machine as the Releascope backend (default http://127.0.0.1:11434).',
          'Note on remote hosting: If Releascope is deployed on a remote server, its backend manages that server’s Ollama instance—a web browser cannot install models onto a visitor’s personal laptop.'
        ],
        diagram: {
          title: 'Local AI Model Hub Architecture',
          nodes: [
            { title: 'Releascope UI (/app/local-ai)', detail: 'Discover, Install, Running, Playground, Assignments', tone: 'blue' },
            { title: 'Backend Management API', detail: 'Loopback-only validation + SQLite job persistence', tone: 'teal' },
            { title: 'Local Ollama (127.0.0.1:11434)', detail: '/api/tags, /api/ps, /api/pull, /api/show, /api/delete', tone: 'dark' }
          ],
          mermaidSource: `flowchart LR
  UI["Releascope UI (/app/local-ai)"] --> API["Backend Management API (Loopback Guard)"]
  API --> Ollama["Local Ollama (127.0.0.1:11434)"]`
        }
      }
    ],
    relatedSlugs: ['model-installation', 'playground-compare', 'deployment']
  },
  {
    slug: 'model-installation',
    order: '12',
    category: 'User Guide',
    audience: ['New Users', 'Developers & DevOps'],
    title: 'Installing, Managing & Assigning Local Models',
    summary:
      'Discover variants, check hardware/disk compatibility, pull models via Ollama API, unload memory, and assign capability workloads.',
    statusLabel: 'Implemented & Verified',
    version: '1.0.0',
    lastReviewed: '2026-12-20',
    readingMinutes: 6,
    appRoute: '/app/local-ai',
    appRouteLabel: 'Manage Models in Hub',
    keywords: ['install model', 'pull', 'nomic-embed-text', 'qwen3.5:9b', 'assignments', 'unload', 'disk space'],
    prerequisites: ['Ollama daemon running', 'Sufficient free disk space and RAM/VRAM'],
    sections: [
      {
        id: 'install-flow',
        heading: 'Native Ollama Pull & Capability Validation',
        paragraphs: [
          'Releascope downloads models directly through Ollama’s native /api/pull streaming endpoint (never arbitrary shell commands), tracks progress in SQLite, and verifies disk space before starting.',
          'Installed models on disk are distinct from models currently loaded into memory (/api/ps). You can load, test, unload, or delete models directly from the Installed and Running tabs.'
        ],
        steps: [
          'Open Local AI Model Hub -> Discover tab and search by family or capability (e.g., coding, reasoning, vision, embedding).',
          'Inspect hardware compatibility and free disk space in the Hardware Advisor.',
          'Click Install to queue a background pull and monitor streaming download progress.',
          'Assign installed models to specific workloads (AI Command Center, Incident Intelligence, Change Risk, Release Readiness, Release Notes, Repository Q&A, Vision, or Embedding).'
        ],
        callout: {
          type: 'warning',
          title: 'Capability Compatibility Validation',
          text: 'Assigning a chat model such as qwen3.5:9b to the Embedding workload is rejected with an incompatible capability error because it does not advertise embedding support. Install an embedding model such as nomic-embed-text instead.'
        }
      }
    ],
    relatedSlugs: ['local-ai', 'playground-compare', 'troubleshooting']
  },
  {
    slug: 'playground-compare',
    order: '13',
    category: 'User Guide',
    audience: ['Developers & DevOps', 'Technical Evaluators'],
    title: 'Playground & Model Comparison',
    summary:
      'Test prompts, inspect latency and tokens-per-second throughput, and compare two local models side by side.',
    statusLabel: 'Implemented & Verified',
    version: '1.0.0',
    lastReviewed: '2026-12-20',
    readingMinutes: 4,
    appRoute: '/app/local-ai',
    appRouteLabel: 'Open Model Playground',
    keywords: ['playground', 'compare', 'benchmark', 'tokens per second', 'latency'],
    prerequisites: ['At least one installed Ollama model'],
    sections: [
      {
        id: 'side-by-side',
        heading: 'Throughput Measurement & Caveats',
        paragraphs: [
          'The Playground & Compare tab executes prompts via POST /api/local-ai/models/:name/test and POST /api/local-ai/compare, reporting wall-clock latency, eval_count tokens, and derived tokens/sec.',
          'Benchmark caveat: First-run latency includes cold model-loading time into RAM/VRAM; run a warm-up prompt before comparing two models.'
        ]
      }
    ],
    relatedSlugs: ['local-ai', 'model-installation']
  },
  {
    slug: 'release-assurance',
    order: '14',
    category: 'User Guide',
    audience: ['Developers & DevOps', 'Technical Evaluators'],
    title: 'Release Assurance, Policy Gates & S3 Vault',
    summary:
      'Understand release decision precedence, 6-check remediation validation, and optional AWS S3 Evidence Vault archival.',
    statusLabel: 'Implemented (S3 Mock-Tested)',
    version: '1.0.0',
    lastReviewed: '2026-12-20',
    readingMinutes: 6,
    appRoute: '/app/archive',
    appRouteLabel: 'Open Analysis Archive',
    keywords: ['release assurance', 'policy gate', 's3', 'aws', 'sha-256', 'remediation', 'worm'],
    prerequisites: ['Optional: AWS_S3_BUCKET and AWS credentials for S3 archival'],
    sections: [
      {
        id: 'decision-precedence',
        heading: 'Release Decision Precedence',
        paragraphs: [
          'Releascope blocks release whenever CI workflow runs fail or deterministic critical findings remain unresolved. The 6-check remediation validator verifies unified diff hunk headers, target file existence, and polarity before surfacing patch proposals.'
        ],
        diagram: {
          title: 'Release Decision Precedence',
          nodes: [
            { title: '1. CI & 47-Rule Evidence', detail: 'Authoritative ground truth', tone: 'teal' },
            { title: '2. 6-Check Diff Validator', detail: 'Verifies hunk headers, file targets & polarity', tone: 'blue' },
            { title: '3. AI Advisory Summary', detail: 'Explains context; cannot override failures', tone: 'neutral' },
            { title: '4. Engineer Sign-Off', detail: 'Final human release decision', tone: 'dark' }
          ],
          mermaidSource: `flowchart LR
  CI["1. CI & 47-Rule Evidence"] --> Diff["2. 6-Check Diff Validator"]
  Diff --> AI["3. AI Advisory Summary"]
  AI --> SignOff["4. Engineer Sign-Off"]`
        }
      },
      {
        id: 's3-vault-accuracy',
        heading: 'AWS S3 Evidence Vault Scope',
        paragraphs: [
          'When AWS_S3_BUCKET is configured, Releascope archives canonical JSON bundles with SHA-256 integrity digests and AES256 SSE-S3 server-side encryption (verified via 7 mocked unit/router tests; live AWS S3 upload requires configured credentials and is not live-verified in local offline mode).'
        ],
        callout: {
          type: 'security',
          title: 'Tamper-Evident vs WORM Immutability',
          text: 'SHA-256 hashing and AES256 SSE-S3 do not alone establish WORM immutability. True WORM requires enabling S3 Object Lock, bucket versioning, and retention policies in AWS.'
        }
      }
    ],
    relatedSlugs: ['core-concepts', 'diagnostics', 'security']
  },
  {
    slug: 'settings',
    order: '15',
    category: 'User Guide',
    audience: ['New Users', 'Developers & DevOps'],
    title: 'Settings & Runtime Administration',
    summary:
      'Inspect system health, configure polling intervals, manage encrypted GitHub PATs, and export diagnostics or SQLite archives.',
    statusLabel: 'Implemented & Verified',
    version: '1.0.0',
    lastReviewed: '2026-12-20',
    readingMinutes: 4,
    appRoute: '/app/settings',
    appRouteLabel: 'Open Settings & Runtime',
    keywords: ['settings', 'runtime', 'export', 'monitoring config', 'security controls'],
    prerequisites: ['Backend running on port 3001'],
    sections: [
      {
        id: 'settings-capabilities',
        heading: 'Verified Configuration & Diagnostics',
        paragraphs: [
          'Settings & Runtime (/app/settings) surfaces live runtime health (/api/settings/overview), persistent monitoring preferences (PUT /api/settings/monitoring), the read-only 47-rule registry, honest security control statuses, encrypted GitHub Token Vault CRUD, and JSON archive export.'
        ]
      }
    ],
    relatedSlugs: ['github-integration', 'api-reference', 'security']
  }
];
