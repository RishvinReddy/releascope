import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';

const ARCH_NODES = [
  {
    id: 'github',
    badge: 'EXTERNAL BOUNDARY',
    badgeClass: 'lp-badge-neutral',
    title: 'GitHub REST API',
    summary: 'Repositories, branches, commits, diffs and Actions workflow logs via ETag-cached polling.',
    boundary: 'External HTTPS · Read-only token boundary when configured; supports public repo inspection.'
  },
  {
    id: 'backend',
    badge: 'BACKEND CORE',
    badgeClass: 'lp-badge-blue',
    title: 'Node.js + Express',
    summary: 'Log normalizer, secret redactor, 47-rule deterministic analyzer, Code Studio API and policy gates.',
    boundary: 'SQLite WAL Persistence · Single-team / controlled network scope (multi-user auth not implemented).'
  },
  {
    id: 'ollama',
    badge: 'LOCAL AI BOUNDARY',
    badgeClass: 'lp-badge-teal',
    title: 'Ollama + Qwen2.5-Coder',
    summary: 'Bounded queue sends sanitized diffs to local 127.0.0.1:11434 for advisory analysis.',
    boundary: 'Zero cloud LLM egress · Degrades gracefully to deterministic diagnostics when Ollama is offline.'
  },
  {
    id: 'aws',
    badge: 'UI & OPTIONAL AWS',
    badgeClass: 'lp-badge-amber',
    title: 'React 18 + Optional S3',
    summary: 'React 18 + TypeScript console. Optional Amazon S3 archival stores SHA-256-hashed JSON evidence with AES256 encryption.',
    boundary: 'Mock-tested (7 unit/API tests) · Live AWS upload not verified; S3 Object Lock/WORM not configured.'
  }
];

export const LandingArchitecture: React.FC = () => {
  const [selectedId, setSelectedId] = useState<string>('backend');
  const selected = ARCH_NODES.find((n) => n.id === selectedId) || ARCH_NODES[1];

  return (
    <section id="architecture" className="lp-section lp-section-ivory" aria-label="Technical Architecture">
      <div className="lp-container">
        <div className="lp-section-header">
          <div className="lp-eyebrow">06 // SYSTEM ARCHITECTURE</div>
          <h2 className="lp-section-title">Engineered for Isolation, Determinism, and Clarity</h2>
          <p className="lp-section-subtitle">
            Select any architectural layer below to inspect its system boundary, persistence model, and external communication guarantees.
          </p>
        </div>

        <div className="lp-arch-diagram">
          <div className="lp-arch-flow">
            {ARCH_NODES.map((node) => {
              const isActive = node.id === selectedId;
              return (
                <button
                  key={node.id}
                  type="button"
                  className={`lp-arch-node lp-arch-node-btn${isActive ? ' active' : ''}`}
                  aria-pressed={isActive}
                  onClick={() => setSelectedId(node.id)}
                >
                  <span className={`lp-badge ${node.badgeClass}`} style={{ marginBottom: 10 }}>
                    {node.badge}
                  </span>
                  <h3 className="lp-card-title">{node.title}</h3>
                  <p className="lp-card-text" style={{ fontSize: 15 }}>{node.summary}</p>
                </button>
              );
            })}
          </div>

          <div className="lp-arch-inspector" role="status" aria-live="polite">
            <div>
              <span className="lp-mono" style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--lp-accent)' }}>
                BOUNDARY INSPECTOR // {selected.title.toUpperCase()}
              </span>
              <div className="lp-type-body" style={{ fontSize: 15.5, marginTop: 4 }}>
                {selected.boundary}
              </div>
            </div>
            <div className="lp-mono" style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--lp-text-secondary)' }}>
              <span>GitHub</span>
              <ArrowRight size={12} aria-hidden="true" />
              <span>47-Rule Engine</span>
              <ArrowRight size={12} aria-hidden="true" />
              <span>Local Ollama</span>
              <ArrowRight size={12} aria-hidden="true" />
              <span>SQLite / S3</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
