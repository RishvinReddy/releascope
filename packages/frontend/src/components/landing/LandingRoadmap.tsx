import React, { useState } from 'react';

type MilestoneStatus = 'Implemented' | 'In Progress' | 'Planned';

interface RoadmapItem {
  id: string;
  phase: string;
  title: string;
  status: MilestoneStatus;
  summary: string;
}

const ROADMAP_ITEMS: RoadmapItem[] = [
  {
    id: 'core',
    phase: 'Baseline',
    title: 'Deterministic 47-Rule Analyzer & Log Redaction',
    status: 'Implemented',
    summary: 'Log streaming, ANSI normalization, secret redaction, and reproducible failure categorization.'
  },
  {
    id: 'ai',
    phase: 'Baseline',
    title: 'Local Ollama AI Investigation & 6-Check Validator',
    status: 'Implemented',
    summary: 'Directional diff grounding with Qwen2.5-Coder:3B, bounded SQLite queue, and deterministic policy override.'
  },
  {
    id: 'multibranch',
    phase: 'Phase 13.1',
    title: 'Multi-Branch Monitoring & Deletion Guard',
    status: 'Implemented',
    summary: 'Paginated branch discovery, per-branch AI policies, and soft-delete history preservation.'
  },
  {
    id: 'aws-s3',
    phase: 'Winter Hacks',
    title: 'Optional Amazon S3 Evidence Vault & Winter Demo',
    status: 'Implemented',
    summary: 'SHA-256-hashed JSON archival with AES256 encryption (mock-tested) and simulated Winter Relief scenario.'
  },
  {
    id: 'ai-hub-vault',
    phase: 'Release 2.0',
    title: 'AI Command Center 2.0, Local Model Hub & Token Vault',
    status: 'Implemented',
    summary: '5-scope GitHub workspace, multimodal PNG/file attachments, native Ollama model pull & hardware advisor, and AES-256-GCM multi-token vault.'
  },
  {
    id: 's3-worm',
    phase: 'Next',
    title: 'S3 Retrieval Verification, Object Lock & Live AWS Verification',
    status: 'In Progress',
    summary: 'End-to-end retrieval-side SHA-256 verification and S3 Object Lock / WORM retention configuration.'
  },
  {
    id: 'auth',
    phase: 'Planned',
    title: 'Multi-User Authentication & Workspace Isolation',
    status: 'Planned',
    summary: 'Session authentication, role-based authorization, and OS-level execution sandboxing for Code Studio.'
  },
  {
    id: 'pr-cve',
    phase: 'Planned',
    title: 'Pull Request Corroboration & Dependency CVE Auditing',
    status: 'Planned',
    summary: 'Automated PR-level telemetry correlation and dependency vulnerability diffing.'
  }
];

export const LandingRoadmap: React.FC = () => {
  const [filter, setFilter] = useState<'ALL' | MilestoneStatus>('ALL');
  const visible = filter === 'ALL' ? ROADMAP_ITEMS : ROADMAP_ITEMS.filter((i) => i.status === filter);

  return (
    <section id="roadmap" className="lp-section lp-section-white" aria-label="Product Roadmap">
      <div className="lp-container">
        <div className="lp-section-header">
          <div className="lp-eyebrow">Roadmap</div>
          <h2 className="lp-section-title">Product Roadmap &amp; Implementation Status</h2>
          <p className="lp-section-subtitle">
            Clear separation between implemented capabilities, active hardening work, and future planned milestones.
          </p>
        </div>

        <div className="lp-tabs-bar">
          {(['ALL', 'Implemented', 'In Progress', 'Planned'] as const).map((status) => (
            <button
              key={status}
              type="button"
              className={`lp-tab-btn${filter === status ? ' active' : ''}`}
              onClick={() => setFilter(status)}
            >
              {status === 'ALL' ? 'All Milestones' : status}
            </button>
          ))}
        </div>

        <div className="lp-grid-3">
          {visible.map((item) => {
            const badgeClass =
              item.status === 'Implemented'
                ? 'lp-badge-teal'
                : item.status === 'In Progress'
                ? 'lp-badge-amber'
                : 'lp-badge-neutral';
            return (
              <article key={item.id} className="lp-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                  <span className="lp-mono" style={{ fontSize: 11.5, color: 'var(--lp-text-muted)' }}>
                    {item.phase}
                  </span>
                  <span className={`lp-badge ${badgeClass}`}>{item.status}</span>
                </div>
                <h3 className="lp-card-title">{item.title}</h3>
                <p className="lp-card-text">{item.summary}</p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
