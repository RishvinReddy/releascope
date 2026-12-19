import React, { useState } from 'react';
import { 
  Cpu, 
  Database, 
  Server, 
  ShieldCheck, 
  Terminal, 
  Clock, 
  CheckCircle2, 
  Lock
} from 'lucide-react';

interface SpecGroup {
  id: string;
  label: string;
  icon: React.ReactNode;
  specs: {
    property: string;
    specification: string;
    notes: string;
  }[];
}

const SPEC_GROUPS: SpecGroup[] = [
  {
    id: 'ai-engine',
    label: 'AI Inference Engine',
    icon: <Cpu size={16} />,
    specs: [
      {
        property: 'Model Architecture',
        specification: 'Qwen2.5-Coder:3B-Instruct (qwen2.5-coder:3b via Ollama)',
        notes: 'Locally running model for code comprehension and advisory patch generation'
      },
      {
        property: 'Inference Host & Protocol',
        specification: 'Ollama Daemon at http://127.0.0.1:11434 (REST API /api/generate)',
        notes: 'Repository code analysis runs through local Qwen; no external cloud LLM provider is used'
      },
      {
        property: 'Inference Parameters',
        specification: 'Temperature: 0.1 | Context Bounds: 100KB / 25-file diff sanitizer bound',
        notes: 'Deterministic low-temperature decoding; diffs sanitized and truncated before prompting'
      },
      {
        property: 'Output Contract',
        specification: 'Strict JSON Schema (root_cause, severity, unified_diff, confidence)',
        notes: 'Parsed and validated against TypeScript/Zod schemas; malformed JSON rejected'
      },
      {
        property: 'Diff Grounding Mode',
        specification: 'Directional Polarity Grounding (- deleted lines vs + introduced lines)',
        notes: 'Grounds operator deltas to prevent model reasoning inversion on refactors and bugs'
      },
      {
        property: 'Abstention Threshold',
        specification: 'Explicit Abstention on Low Confidence or Ambiguous Logs',
        notes: 'System flags analysis as INCONCLUSIVE / REVIEW_REQUIRED rather than producing speculative advice'
      }
    ]
  },
  {
    id: 'monitoring-engine',
    label: 'Ingestion & Monitoring Engine',
    icon: <Clock size={16} />,
    specs: [
      {
        property: 'Commit Polling Frequency',
        specification: '30 seconds continuous background cadence per monitored repository',
        notes: 'Configurable via GITHUB_POLL_INTERVAL_SECONDS environment variable'
      },
      {
        property: 'Branch Discovery Cadence',
        specification: '5-minute discovery cache (DISCOVERY_CACHE_TTL_MS = 300,000ms)',
        notes: 'Independent timer allows commit polling to continue without waiting for discovery cycles'
      },
      {
        property: 'Conditional Requests (ETags)',
        specification: 'HTTP 304 Not Modified support on commits and branch endpoints',
        notes: 'Consumes 0 rate-limit quota when no new commits or branches exist'
      },
      {
        property: 'Branch Pagination Cap',
        specification: 'Bounded at 5 pages (100 per page = 500 branches maximum)',
        notes: 'Protects rate limits against massive monorepos; flags is_truncated in UI'
      },
      {
        property: 'Deletion Guard Invariant',
        specification: 'Branches marked DELETED only upon verified, complete enumeration',
        notes: 'Network drops, pagination caps, or 4xx/5xx errors never mark branches deleted'
      },
      {
        property: 'Rate-Limit Backoff Protocol',
        specification: 'HTTP 429/403 Retry-After parsing with persistent SQLite pause state',
        notes: 'Pause window persists across service restarts; zero requests made while paused'
      }
    ]
  },
  {
    id: 'storage-database',
    label: 'Database & Persistence',
    icon: <Database size={16} />,
    specs: [
      {
        property: 'Database Engine',
        specification: 'SQLite 3 via Better-SQLite3 with Write-Ahead Logging (WAL mode)',
        notes: 'High-throughput local file database supporting concurrent reads and serial writes'
      },
      {
        property: 'Schema Migrations',
        specification: 'Sequential migrations 001 through 006 (tracked in schema_migrations table)',
        notes: 'Idempotent application on startup; handles schema evolution deterministically'
      },
      {
        property: 'Commit Identity Semantics',
        specification: 'One canonical record in monitoring_events (UNIQUE on repo_id, commit_sha)',
        notes: 'Multi-branch observations link to single canonical record; eliminates duplication'
      },
      {
        property: 'Observation Immutability',
        specification: 'branch_observations table preserves historical observed_at permanently',
        notes: 'Advancing branch head sets is_head=1 on new commit and is_head=0 on previous'
      },
      {
        property: 'Exact Branch Querying',
        specification: 'SQLite json_each(all_observed_branches_json) exact equality testing',
        notes: 'Completely eliminates substring false positives between similar branch names'
      },
      {
        property: 'Concurrency & Locking',
        specification: 'In-process queue concurrency = 1; transactional SQLite operations',
        notes: 'Prevents race conditions between poller ingestion and background AI worker'
      }
    ]
  },
  {
    id: 'safety-gates',
    label: 'Safety, Policy & Queue',
    icon: <ShieldCheck size={16} />,
    specs: [
      {
        property: 'Hard Policy Gate',
        specification: 'Failing CI deterministically overrides AI assessment to CHANGES_REQUESTED',
        notes: 'AI cannot approve commits as READY_TO_SHIP when CI or high-severity tests have failed'
      },
      {
        property: '6-Check Patch Validator',
        specification: 'hasRecommendation, isSpecific, hasValidFilePath, isSafeAdvisory, hasDiffSyntax, hasDirectionalCorrectness',
        notes: 'Advisory diffs failing any check are marked INVALID and suppressed from user presentation'
      },
      {
        property: 'Bounded Queue Backpressure',
        specification: 'Capacity: 50 jobs maximum. Saturation status: SKIPPED_QUEUE_FULL',
        notes: 'Prevents memory blowups during commit bursts; requires manual recovery to retry'
      },
      {
        property: 'Retry Storm Prevention',
        specification: 'SKIPPED_QUEUE_FULL commits are permanently flagged and not re-enqueued',
        notes: 'Subsequent polling passes ignore saturated commits until user clicks retry'
      },
      {
        property: 'Human Review Invariant',
        specification: 'Zero autonomous git push, merge, or patch application capabilities',
        notes: 'DeployPulse is strictly advisory; human developers retain final deployment authority'
      },
      {
        property: 'Token Security',
        specification: 'GitHub Personal Access Token masked in all logs, errors, and responses',
        notes: 'Sanitized HTTP error handler guarantees credentials never appear in telemetry'
      }
    ]
  },
  {
    id: 'system-requirements',
    label: 'System Requirements',
    icon: <Server size={16} />,
    specs: [
      {
        property: 'Node.js Runtime',
        specification: 'Node.js runtime: use a currently supported LTS release compatible with project dependencies',
        notes: 'Supports modern ES Modules, Worker Threads, and Native Crypto'
      },
      {
        property: 'Operating System',
        specification: 'Cross-platform (Windows 10/11, macOS, Linux)',
        notes: 'Tested across Windows and POSIX-compliant environments'
      },
      {
        property: 'Local AI Runtime',
        specification: 'Ollama daemon installed and running locally with qwen2.5-coder:3b',
        notes: 'Model weights hosted locally in Ollama library; no external cloud LLM accounts needed'
      },
      {
        property: 'Persistence Storage',
        specification: 'Local filesystem storage for SQLite database (WAL mode)',
        notes: 'Data directory at data/deploypulse.sqlite with automatic WAL checkpointing'
      },
      {
        property: 'Network Connectivity',
        specification: 'Outbound HTTPS to GitHub API (api.github.com); No cloud LLM connectivity',
        notes: 'Required for repository, commit and workflow data. No external cloud LLM provider is used.'
      }
    ]
  }
];

export const LandingTechSpecs: React.FC = () => {
  const [activeTab, setActiveTab] = useState<string>('ai-engine');

  const currentGroup = SPEC_GROUPS.find((g) => g.id === activeTab) || SPEC_GROUPS[0];

  return (
    <section className="lp-section" id="technical-specifications" aria-label="Technical Specifications">
      <div className="lp-container">
        <div className="lp-section-header">
          <div className="lp-section-pretitle">Engineering Transparency</div>
          <h2 className="lp-section-title">
            Comprehensive Technical Specifications
          </h2>
          <p className="lp-section-desc">
            Deterministic systems demand rigorous documentation. Review the concrete architectural bounds, polling frequencies, safety constraints, and hardware requirements powering DeployPulse.
          </p>
        </div>

        {/* Tab Controls */}
        <div className="lp-specs-tab-bar" role="tablist" aria-label="Technical Specification Categories">
          {SPEC_GROUPS.map((group) => (
            <button
              key={group.id}
              type="button"
              role="tab"
              aria-selected={activeTab === group.id}
              className={`lp-specs-tab-btn ${activeTab === group.id ? 'active' : ''}`}
              onClick={() => setActiveTab(group.id)}
            >
              {group.icon}
              <span>{group.label}</span>
            </button>
          ))}
        </div>

        {/* Specs Table Panel */}
        <div className="lp-glass-card lp-specs-card">
          <div className="lp-specs-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div className="lp-specs-icon-badge" aria-hidden="true">
                {currentGroup.icon}
              </div>
              <div>
                <h3 style={{ fontSize: 18, fontWeight: 700, color: '#fff', margin: 0 }}>
                  {currentGroup.label} Specifications
                </h3>
                <span style={{ fontSize: 12, color: 'var(--lp-text-muted)' }}>
                  Active Frozen Invariants • DeployPulse v13.1
                </span>
              </div>
            </div>
            <div className="lp-specs-pill">
              <CheckCircle2 size={13} style={{ color: '#34d399' }} />
              <span>100% Tested & Verified</span>
            </div>
          </div>

          <div className="lp-specs-table-wrapper">
            <table className="lp-specs-table">
              <thead>
                <tr>
                  <th style={{ width: '28%' }}>ARCHITECTURAL PROPERTY</th>
                  <th style={{ width: '40%' }}>IMPLEMENTED SPECIFICATION</th>
                  <th style={{ width: '32%' }}>OPERATIONAL GUARANTEE</th>
                </tr>
              </thead>
              <tbody>
                {currentGroup.specs.map((spec, idx) => (
                  <tr key={idx}>
                    <td>
                      <div className="lp-spec-prop-name">
                        <Terminal size={12} className="lp-spec-term-icon" />
                        <span>{spec.property}</span>
                      </div>
                    </td>
                    <td>
                      <div className="lp-spec-value mono-text">
                        {spec.specification}
                      </div>
                    </td>
                    <td>
                      <div className="lp-spec-notes">
                        {spec.notes}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Table Footer Note */}
          <div className="lp-specs-footer-note">
            <Lock size={12} style={{ color: 'var(--lp-accent-cyan)' }} />
            <span>
              All specifications correspond to frozen Phase 12.6, Phase 13.0, and Phase 13.1 deliverables. Verified by 448 regression tests.
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
