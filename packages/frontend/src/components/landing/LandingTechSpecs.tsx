import React, { useState } from 'react';

const SPEC_CATEGORIES = [
  {
    id: 'frontend',
    label: 'Frontend',
    items: [
      { key: 'Framework', value: 'React 18.3 + TypeScript 5.7' },
      { key: 'Build Tool', value: 'Vite 6.1 with client-side history router' },
      { key: 'Code Editor', value: '@monaco-editor/react + lucide-react + framer-motion' }
    ]
  },
  {
    id: 'backend',
    label: 'Backend',
    items: [
      { key: 'Runtime & Server', value: 'Node.js + Express 4.21 (TypeScript)' },
      { key: 'Validation & Security', value: 'Zod 4.6 schema validation + Helmet CSP + CORS' },
      { key: 'Health Endpoint', value: 'GET /api/health (verifies SQLite readiness)' }
    ]
  },
  {
    id: 'analysis',
    label: 'Analysis Engine',
    items: [
      { key: 'Diagnostic Rules', value: '47 deterministic rules across 10 failure categories' },
      { key: 'Log Processing', value: '10MB stream limit, ANSI stripping, multi-pattern secret redaction' },
      { key: 'Remediation Validator', value: '6 deterministic unified-diff checks' }
    ]
  },
  {
    id: 'ai',
    label: 'AI Runtime',
    items: [
      { key: 'Provider & Model', value: 'Local Ollama daemon (127.0.0.1:11434) · qwen2.5-coder:3b' },
      { key: 'Queue & Bounds', value: 'SQLite-persisted queue (cap 50, max 100KB diff / 30 files)' },
      { key: 'Fallback Behavior', value: 'Graceful degradation when Ollama is unavailable' }
    ]
  },
  {
    id: 'persistence',
    label: 'Persistence',
    items: [
      { key: 'Database', value: 'Better-SQLite3 with Write-Ahead Logging (WAL)' },
      { key: 'Migrations', value: 'Automated versioned schema migrations on startup' },
      { key: 'Backup Utility', value: 'Online SQLite backup CLI (npm run backup)' }
    ]
  },
  {
    id: 'integrations',
    label: 'Integrations',
    items: [
      { key: 'Source & CI', value: 'GitHub REST API (ETag conditional requests, pagination bounds)' },
      { key: 'Cloud Archival (Optional)', value: 'Amazon S3 (@aws-sdk/client-s3) with AES256 & SHA-256 digests' },
      { key: 'AWS Verification Scope', value: 'Mock-tested (7 unit/API tests); live AWS upload not verified' }
    ]
  },
  {
    id: 'security',
    label: 'Security',
    items: [
      { key: 'Code Studio Controls', value: 'Path-traversal rejection, binary/size guards, AST/JSON/YAML checks' },
      { key: 'Auth & Isolation Scope', value: 'Single-team / controlled network (multi-user auth & OS sandboxing not implemented)' },
      { key: 'Dependency Audit', value: 'npm audit --omit=dev reports 0 production vulnerabilities' }
    ]
  },
  {
    id: 'deployment',
    label: 'Deployment',
    items: [
      { key: 'Single-Origin Mode', value: 'Express serves API (/api/*) and built React SPA' },
      { key: 'Container & PaaS Specs', value: 'Dockerfile, docker-compose.yml, fly.toml, render.yaml' },
      { key: 'Verification Status', value: 'Locally built and tested; Docker build blocked by missing host daemon' }
    ]
  }
];

export const LandingTechSpecs: React.FC = () => {
  const [activeCat, setActiveCat] = useState<string>('frontend');
  const [query, setQuery] = useState<string>('');
  const trimmed = query.trim().toLowerCase();

  const current = SPEC_CATEGORIES.find((c) => c.id === activeCat) || SPEC_CATEGORIES[0];
  const filteredItems = trimmed
    ? SPEC_CATEGORIES.flatMap((c) =>
        c.items
          .filter((i) => i.key.toLowerCase().includes(trimmed) || i.value.toLowerCase().includes(trimmed))
          .map((i) => ({ ...i, key: `${c.label} · ${i.key}` }))
      )
    : current.items;

  return (
    <section id="technical-specifications" className="lp-section lp-section-white" aria-label="Technical Specifications">
      <div className="lp-container">
        <div className="lp-section-header">
          <div className="lp-eyebrow">07 // TECHNICAL SPECIFICATIONS</div>
          <h2 className="lp-section-title">Comprehensive Technical Specifications</h2>
          <p className="lp-section-subtitle">
            Every technology and operational bound listed below corresponds directly to the verified repository implementation.
          </p>
        </div>

        <input
          type="search"
          className="lp-spec-search"
          placeholder="Filter specs (e.g. SQLite, S3, Ollama, React)..."
          aria-label="Filter technical specifications"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />

        {!trimmed && (
          <div className="lp-tabs-bar" role="tablist" aria-label="Specification categories">
            {SPEC_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={cat.id === activeCat}
                className={`lp-tab-btn${cat.id === activeCat ? ' active' : ''}`}
                onClick={() => setActiveCat(cat.id)}
              >
                {cat.label}
              </button>
            ))}
          </div>
        )}

        <div className="lp-card" role="tabpanel" aria-label={`${trimmed ? 'Filtered' : current.label} specifications`} style={{ maxWidth: 860, margin: '0 auto' }}>
          <h3 className="lp-card-title" style={{ marginBottom: 14 }}>
            {trimmed ? `Search Results (${filteredItems.length})` : current.label}
          </h3>
          <ul className="lp-spec-list">
            {filteredItems.map((item) => (
              <li key={item.key} className="lp-spec-item">
                <strong style={{ color: 'var(--lp-text-primary)' }}>{item.key}</strong>
                <span className="lp-mono" style={{ color: 'var(--lp-text-secondary)', fontSize: 12.5 }}>
                  {item.value}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
};
