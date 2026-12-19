import React, { useState } from 'react';
import { 
  CheckCircle2, 
  Clock
} from 'lucide-react';

interface MilestoneItem {
  phase: string;
  title: string;
  timeline: string;
  status: 'frozen' | 'planned';
  statusBadge: string;
  summary: string;
  highlights: string[];
}

const MILESTONES: MilestoneItem[] = [
  {
    phase: 'Phase 12.6',
    title: 'Ground-Truth Presentation & Controlled Defect Verification',
    timeline: 'Completed & Frozen',
    status: 'frozen',
    statusBadge: 'Active Baseline • Frozen',
    summary:
      'Rigorous deterministic CI failure correlation grounded in real GitHub Actions telemetry. Verified against controlled CRC32 defect on PR #1.',
    highlights: [
      'Deterministic 47-rule pattern recognition for unit tests, timeouts, and linters',
      'Directional diff grounding (- deleted vs + added) preventing inverted model reasoning',
      '6-check deterministic patch validator (syntax, non-empty, file alignment, scope)',
      'Hard deterministic policy gate overrides AI recommendations if CI is failing',
      'Verified zero cloud LLM egress using local Qwen2.5-Coder via Ollama'
    ]
  },
  {
    phase: 'Phase 13.0',
    title: 'High-Impact Landing Page & Architecture Tour',
    timeline: 'Completed & Frozen',
    status: 'frozen',
    statusBadge: 'Active Baseline • Frozen',
    summary:
      'Executive-ready presentation layer showcasing DeployPulse capabilities, trust boundaries, architectural diagrams, and interactive console tours.',
    highlights: [
      'Client-side URL routing (/ and /app/*) with smooth browser history transitions',
      'Simulated CRC32 failure console demonstrating real-time policy gate activation',
      'Tripartite trust formula: 1. Qwen Proposes, 2. Deterministic Validates, 3. Human Approves',
      'Interactive console preview gallery across AI intelligence, monitoring, and audit views',
      '100% accessible navigation, editorial precision light theme, and responsive mobile design'
    ]
  },
  {
    phase: 'Phase 13.1',
    title: 'Multi-Branch Monitoring & Discovery Controls',
    timeline: 'Completed & Frozen',
    status: 'frozen',
    statusBadge: 'Active Baseline • Frozen',
    summary:
      'Comprehensive multi-branch pipeline monitoring, branch lifecycle tracking, conditional requests, Deletion Guard, and per-branch AI analysis policies.',
    highlights: [
      'Autonomous branch discovery using HTTP 304 ETag caching and 500-branch cap',
      'DeployPulse Deletion Guard: network drops or pagination limits never mark branches deleted',
      'Zero-ingestion baseline initializes head checkpoints without historical AI queue backfill',
      'Branch lifecycle states (ACTIVE / DELETED) preserving historical observations permanently',
      'AI analysis policies: DEFAULT_BRANCH_ONLY (default), ALL_NEW, and MANUAL_ONLY',
      'In-flight disable safety via atomic SQLite transaction abort (BRANCH_DISABLED)',
      '10/10 end-to-end integration scenarios verified across 448 passing tests'
    ]
  },
  {
    phase: 'Phase 13.2',
    title: 'Pull Request Intelligence & Review Corroboration',
    timeline: 'Planned • Not Implemented (Awaiting Authorization)',
    status: 'planned',
    statusBadge: 'Planned • Awaiting Authorization',
    summary:
      'Deep pull request telemetry correlation, draft-state monitoring, reviewer corroboration, and merge-gate readiness analysis.',
    highlights: [
      'Real-time PR lifecycle tracking (open, draft, ready for review, closed, merged)',
      'Multi-run workflow history aggregation across consecutive commits in a pull request',
      'Deterministic mergeability checks and required status check correlation',
      'Advisory pull request comment generation requiring human review before submission',
      'Strictly scoped: will only begin after explicit user proposal review and authorization'
    ]
  },
  {
    phase: 'Phase 13.3',
    title: 'Semantic Commit Comparison & Cross-Tag Diffing',
    timeline: 'Planned • Not Implemented (Awaiting Authorization)',
    status: 'planned',
    statusBadge: 'Planned • Awaiting Authorization',
    summary:
      'Side-by-side AST and semantic diffing between arbitrary commits, Git tags, and releases to identify regression introductions before deployment.',
    highlights: [
      'Arbitrary two-point commit range comparisons across branches and release tags',
      'Regression isolation algorithm pinpointing the exact commit causing test failures',
      'Visual breakdown of changed API contracts, schema alterations, and deprecations',
      'Exportable deployment risk report for release engineering teams'
    ]
  },
  {
    phase: 'Phase 13.4',
    title: 'Dependency Change Analysis & CVE Auditing',
    timeline: 'Planned • Not Implemented (Awaiting Authorization)',
    status: 'planned',
    statusBadge: 'Planned • Awaiting Authorization',
    summary:
      'Detection and security auditing of dependency manifest changes across package.json, lockfiles, and container layers.',
    highlights: [
      'Automated diff parsing for dependency additions, updates, and removals',
      'Vulnerability scanning and CVE correlation against established advisories',
      'License compliance verification against organizational whitelist policies',
      'Correlation of build/test failures with newly introduced dependency versions'
    ]
  }
];

export const LandingRoadmap: React.FC = () => {
  const [filter, setFilter] = useState<'all' | 'frozen' | 'planned'>('all');

  const filteredMilestones = MILESTONES.filter((m) => {
    if (filter === 'frozen') return m.status === 'frozen';
    if (filter === 'planned') return m.status === 'planned';
    return true;
  });

  return (
    <section className="lp-section" id="roadmap" aria-label="Product Roadmap">
      <div className="lp-container">
        <div className="lp-section-header">
          <div className="lp-section-pretitle">Transparency & Direction</div>
          <h2 className="lp-section-title">
            Product Roadmap & Baseline Ledger
          </h2>
          <p className="lp-section-desc">
            We maintain an uncompromising boundary between active, frozen capabilities and future roadmap items. 
            Review what is running in production today versus what is scheduled for upcoming phases.
          </p>
        </div>

        {/* Filter Buttons */}
        <div className="lp-roadmap-filter-bar">
          <button
            type="button"
            className={`lp-roadmap-filter-btn ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            All Milestones (6)
          </button>
          <button
            type="button"
            className={`lp-roadmap-filter-btn ${filter === 'frozen' ? 'active' : ''}`}
            onClick={() => setFilter('frozen')}
          >
            <CheckCircle2 size={13} style={{ color: '#34d399' }} />
            <span>Active & Frozen Baselines (3)</span>
          </button>
          <button
            type="button"
            className={`lp-roadmap-filter-btn ${filter === 'planned' ? 'active' : ''}`}
            onClick={() => setFilter('planned')}
          >
            <Clock size={13} style={{ color: '#38bdf8' }} />
            <span>Planned Capabilities (3)</span>
          </button>
        </div>

        {/* Milestones Grid */}
        <div className="lp-roadmap-grid">
          {filteredMilestones.map((m) => {
            const isFrozen = m.status === 'frozen';

            return (
              <div
                key={m.phase}
                className={`lp-glass-card lp-roadmap-card ${isFrozen ? 'card-frozen' : 'card-planned'}`}
              >
                <div className="lp-roadmap-card-header">
                  <div>
                    <span className="lp-roadmap-phase-tag mono-text">{m.phase}</span>
                    <h3 className="lp-roadmap-card-title">{m.title}</h3>
                  </div>
                  <span className={`lp-roadmap-badge ${isFrozen ? 'badge-frozen' : 'badge-planned'}`}>
                    {isFrozen ? <CheckCircle2 size={12} /> : <Clock size={12} />}
                    <span>{m.statusBadge}</span>
                  </span>
                </div>

                <p className="lp-roadmap-desc">{m.summary}</p>

                <div className="lp-roadmap-highlights-header">
                  <span>{isFrozen ? 'VERIFIED CAPABILITIES' : 'PLANNED SCOPE'}</span>
                </div>

                <ul className="lp-roadmap-highlights-list">
                  {m.highlights.map((h, i) => (
                    <li key={i} className="lp-roadmap-highlight-item">
                      <span className={`lp-roadmap-bullet ${isFrozen ? 'bullet-frozen' : 'bullet-planned'}`}>
                        {isFrozen ? '✓' : '○'}
                      </span>
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>

                <div className="lp-roadmap-card-footer">
                  <span className="mono-text" style={{ fontSize: 11, color: isFrozen ? '#34d399' : 'var(--lp-text-muted)' }}>
                    {isFrozen ? '● Implemented, tested & permanently locked' : '◌ Explicit authorization required to begin'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
