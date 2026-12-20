import type { GuideArticle } from './guideTypes';

export const GUIDE_ARTICLES_OPS: GuideArticle[] = [
  {
    slug: 'troubleshooting',
    order: '20',
    category: 'Operations & Reference',
    audience: ['New Users', 'Developers & DevOps'],
    title: 'Troubleshooting Knowledge Base',
    summary:
      'Diagnose and resolve verified GitHub, Ollama, Model Hub, diagnostic analyzer, and database error codes.',
    statusLabel: 'Verified Error Catalogue',
    version: '1.0.0',
    lastReviewed: '2026-12-20',
    readingMinutes: 6,
    appRoute: '/app/settings',
    appRouteLabel: 'Run Runtime Diagnostics',
    keywords: ['troubleshooting', 'errors', 'ollama_unavailable', 'rate_limited', 'invalid_output', 'embedding', 'disk space'],
    prerequisites: ['Access to Releascope UI or backend logs'],
    sections: [
      {
        id: 'diagnostic-workflow',
        heading: 'Quick Diagnostic Checklist',
        paragraphs: [
          'Before diving into specific error codes, verify the two core local services: Express/SQLite (/api/health) and Ollama (/api/local-ai/runtime).'
        ],
        code: {
          label: 'Verify Backend & Ollama Health',
          language: 'bash',
          code: `curl -s http://localhost:3001/api/health
curl -s http://localhost:3001/api/local-ai/runtime`
        }
      }
    ],
    commonErrors: [
      {
        code: 'OLLAMA_UNAVAILABLE',
        symptoms: 'AI Command Center or AI Intelligence returns "fetch failed" or runtime shows Offline.',
        cause: 'Ollama daemon is not listening on OLLAMA_BASE_URL (default http://127.0.0.1:11434).',
        fix: 'Click "Run Ollama" in the Releascope header or run "ollama serve" in Terminal, then verify model availability.',
        verification: 'GET /api/local-ai/runtime returns connected: true.'
      },
      {
        code: 'INVALID_OUTPUT',
        symptoms: 'AI response fails with "Model output failed structured schema validation" or empty response.',
        cause: 'The selected local model emitted malformed JSON or truncated output before completing the schema.',
        fix: 'Retry the request, ensure qwen3.5:9b (or another instruction-tuned model) is loaded, or raise OLLAMA_TIMEOUT_MS.',
        verification: 'Model responds cleanly in Local AI Model Hub -> Playground.'
      },
      {
        code: 'AUTHENTICATION_FAILED / 401',
        symptoms: 'GitHub Connection Test fails or repositories fail to load.',
        cause: 'GITHUB_TOKEN or the active Token Vault entry is expired, revoked, or malformed.',
        fix: 'Generate a new Fine-Grained PAT (Metadata, Actions, Contents read-only) and save it in the header Token Vault.',
        verification: 'GET /api/github/connection reports authenticated: true.'
      },
      {
        code: 'RATE_LIMITED / 403 / 429',
        symptoms: 'Quota chip drops to 0/5000 and workflow sync pauses.',
        cause: 'GitHub REST API hourly quota exhausted for the active token.',
        fix: 'Add a second token to the Multi-Token Pool for automatic failover, or rely on 30s conditional ETag 304 polling.',
        verification: 'Header quota chip recovers and /api/monitoring/status shows normal polling.'
      },
      {
        code: 'INCOMPATIBLE_MODEL_CAPABILITY',
        symptoms: 'Assigning qwen3.5:9b to Embedding reports capability mismatch.',
        cause: 'The selected model does not advertise the required capability (e.g., embedding or vision).',
        fix: 'Install an embedding model such as nomic-embed-text:latest in Local AI Model Hub -> Discover.',
        verification: 'PUT /api/local-ai/assignments succeeds with 200 OK.'
      },
      {
        code: 'JOB_NOT_FAILED',
        symptoms: 'POST /api/repos/:owner/:repo/runs/:runId/analyze returns 400.',
        cause: 'The selected GitHub Actions workflow run has no jobs with conclusion === "failure".',
        fix: 'Select a failed workflow run in Workflow Explorer or trigger POST /api/demo/winter-relief to test the analyzer.',
        verification: 'Analyzer returns persisted AnalysisResult entries.'
      }
    ],
    relatedSlugs: ['github-integration', 'local-ai', 'api-reference']
  },
  {
    slug: 'faq',
    order: '21',
    category: 'Operations & Reference',
    audience: ['New Users', 'Developers & DevOps', 'Technical Evaluators'],
    title: 'Frequently Asked Questions',
    summary:
      'Answers to common questions covering Releascope’s evidence model, GitHub PATs, local Ollama models, AWS S3, and deployment.',
    statusLabel: 'Verified Baseline',
    version: '1.0.0',
    lastReviewed: '2026-12-20',
    readingMinutes: 5,
    keywords: ['faq', 'questions', 'offline', 's3', 'ollama', 'winter relief', 'authentication'],
    prerequisites: [],
    sections: [
      {
        id: 'product-and-ai',
        heading: 'Product, Diagnostics & Local AI',
        paragraphs: [
          'Does AI decide whether a release is safe to ship? No. Releascope enforces deterministic precedence: failing CI runs and the 47-rule analyzer block release regardless of AI explanations.',
          'Does Releascope work without Ollama? Yes. Telemetry Overview, Continuous Monitor, Workflow Explorer, the 47-rule Diagnostics Engine, Analysis Archive, and Winter Relief Demo all operate deterministically without Ollama.'
        ]
      },
      {
        id: 'security-and-aws',
        heading: 'Security, GitHub & AWS S3',
        paragraphs: [
          'Where are GitHub tokens stored? Either in backend .env (GITHUB_TOKEN) or encrypted with AES-256-GCM inside SQLite via the Token Vault. Raw tokens are never sent to the browser.',
          'Is AWS S3 archival required? No. Leaving AWS_S3_BUCKET empty disables cloud archival cleanly while keeping all local SQLite persistence intact. When configured, bundles include SHA-256 digests and AES256 SSE-S3 encryption (S3 integration is unit/router mock-tested; live S3 requires your AWS credentials).'
        ]
      }
    ],
    relatedSlugs: ['introduction', 'security', 'troubleshooting']
  },
  {
    slug: 'changelog',
    order: '22',
    category: 'Operations & Reference',
    audience: ['Developers & DevOps', 'Technical Evaluators'],
    title: 'Changelog & Known Limitations',
    summary:
      'Initial verified documentation baseline for Releascope (Winter Hacks 2026) and an explicit register of known technical limitations.',
    statusLabel: 'Initial Documentation Baseline',
    version: '1.0.0',
    lastReviewed: '2026-12-20',
    readingMinutes: 4,
    keywords: ['changelog', 'release', 'limitations', 'winter hacks', 'baseline'],
    prerequisites: [],
    sections: [
      {
        id: 'baseline-release',
        heading: 'Version 1.0.0 — Winter Hacks 2026 Documentation Baseline',
        paragraphs: [
          'Rather than fabricating historical release tags, this changelog records the verified capabilities present in the current Releascope monorepo baseline:'
        ],
        bullets: [
          '47-rule deterministic CI failure analyzer across 10 categories with 10MB log streaming and secret redaction.',
          'Winter Relief 0°C boundary regression simulation (temperature <= 0 vs temperature < 0) integrated with Workflow Explorer and Settings.',
          'Local AI Model Hub (/app/local-ai) with Ollama runtime checks, 120+ catalog discovery, native /api/pull downloads, hardware advisor, playground, and capability assignments.',
          'AI Command Center (/app/ai-chat) supporting 5 GitHub scopes and 5 structured intelligence pipelines.',
          'Encrypted Multi-Token GitHub PAT Vault (AES-256-GCM in SQLite) with automatic rate-limit failover.',
          'Optional AWS S3 Evidence Vault with SHA-256 digests and AES256 SSE-S3 (mock-tested; live AWS archival unverified offline).'
        ]
      },
      {
        id: 'known-limitations',
        heading: 'Documented Limitations',
        paragraphs: [
          'The following boundaries are intentional or currently unimplemented in v1.0.0:'
        ],
        bullets: [
          'No multi-user OAuth, RBAC, or session login layer — deploy only on localhost or behind an authenticated network boundary.',
          'Code Studio performs application-level path validation and syntax checks, not OS container/VM sandboxing.',
          'S3 Evidence Vault does not configure S3 Object Lock WORM retention or retrieval-side hash re-verification.',
          'Docker container builds are not verified when the local Docker daemon is unavailable.'
        ]
      }
    ],
    relatedSlugs: ['introduction', 'security', 'api-reference']
  }
];
