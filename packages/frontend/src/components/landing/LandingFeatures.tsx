import React from 'react';
import { 
  GitCommit, 
  Cpu, 
  ShieldCheck, 
  CheckCircle, 
  Sliders, 
  Terminal, 
  GitBranch, 
  GitPullRequest, 
  Layers, 
  PackageCheck, 
  TrendingUp, 
  Workflow 
} from 'lucide-react';

interface FeatureItem {
  icon: React.ReactNode;
  title: string;
  description: string;
  status: 'active' | 'upcoming';
  statusLabel: string;
}

const FEATURES: FeatureItem[] = [
  // Active Core Features (Phase 1-12.6 Baseline)
  {
    icon: <GitCommit size={20} />,
    title: 'Real-Time Commit & CI Telemetry',
    description:
      'Continuous ingestion of Git commits, authors, diffs, GitHub Actions workflows, jobs, and execution statuses with full audit logs.',
    status: 'active',
    statusLabel: 'Active Baseline'
  },
  {
    icon: <Terminal size={20} />,
    title: 'Deterministic 47-Rule Engine',
    description:
      'Rigorous pattern recognition parsing failed assertions, stack traces, compiler errors, timeouts, and linters with high precision.',
    status: 'active',
    statusLabel: 'Active Baseline'
  },
  {
    icon: <Cpu size={20} />,
    title: 'Local Qwen2.5-Coder Inference',
    description:
      'Repository code analysis runs through a locally hosted Qwen model via Ollama. GitHub connectivity is required for repository, commit and workflow data. No external cloud LLM provider is used for inference.',
    status: 'active',
    statusLabel: 'Active Baseline'
  },
  {
    icon: <Sliders size={20} />,
    title: 'Directional Diff Grounding',
    description:
      'Explicit polarity grounding between removed and introduced lines. Eliminates inverted model reasoning on refactors and bugs.',
    status: 'active',
    statusLabel: 'Active Baseline'
  },
  {
    icon: <ShieldCheck size={20} />,
    title: 'Hard Deterministic Policy Gate',
    description:
      'Safety invariant: the AI can never override failing CI or high-severity findings. Blocks ship status deterministically with full audit history.',
    status: 'active',
    statusLabel: 'Active Baseline'
  },
  {
    icon: <CheckCircle size={20} />,
    title: '6-Check Remediation Validator',
    description:
      'Advisory patches are verified across 6 deterministic checks: unified-diff syntax, modified file alignment, non-empty diff, and directional logic.',
    status: 'active',
    statusLabel: 'Active Baseline'
  },
  {
    icon: <GitBranch size={20} />,
    title: 'Multi-Branch Monitoring & Policy Controls',
    description:
      'Automated branch discovery up to 500 branches per repo, ETag caching, soft-deletion protection, and per-branch AI analysis policies (DEFAULT_BRANCH_ONLY, ALL_NEW, MANUAL_ONLY).',
    status: 'active',
    statusLabel: 'Active Baseline • Phase 13.1'
  },

  // Future Roadmap Features (Phase 13 Roadmap)
  {
    icon: <GitPullRequest size={20} />,
    title: 'Pull Request Intelligence',
    description:
      'Deep PR analysis correlating draft status, CI run history, reviewers, risk assessment, and merge gate readiness.',
    status: 'upcoming',
    statusLabel: 'Coming Soon • Phase 13.2'
  },
  {
    icon: <Layers size={20} />,
    title: 'Commit Comparison & Diffing',
    description:
      'Semantic side-by-side comparison between arbitrary commits, tags, and releases to identify latent regression introductions.',
    status: 'upcoming',
    statusLabel: 'Coming Soon • Phase 13.3'
  },
  {
    icon: <PackageCheck size={20} />,
    title: 'Dependency Change Analysis',
    description:
      'Detection of manifest changes (package.json, lockfiles), vulnerability scanning, and license compliance auditing.',
    status: 'upcoming',
    statusLabel: 'Coming Soon • Phase 13.4'
  },
  {
    icon: <TrendingUp size={20} />,
    title: 'Flaky Test & Trend Analytics',
    description:
      'Historical variance tracking, flakiness indexing, and MTTR trend analytics across CI runs and test suites.',
    status: 'upcoming',
    statusLabel: 'Coming Soon • Phase 13.5'
  },
  {
    icon: <Workflow size={20} />,
    title: 'Automated Remediation Workflows',
    description:
      'One-click safe bot branch creation and verified advisory PR drafts with full human review checkpoints.',
    status: 'upcoming',
    statusLabel: 'Coming Soon • Phase 13.6'
  }
];

export const LandingFeatures: React.FC = () => {
  return (
    <section className="lp-section" id="features" aria-label="Features Grid">
      <div className="lp-container">
        <div className="lp-section-header">
          <div className="lp-section-pretitle">Comprehensive Platform Capabilities</div>
          <h2 className="lp-section-title">
            Built for High-Stakes Production Engineering Teams
          </h2>
          <p className="lp-section-desc">
            DeployPulse bridges deterministic ground truth with local generative reasoning. Explore the current active baseline and upcoming Phase 13 capabilities.
          </p>
        </div>

        <div className="lp-features-grid">
          {FEATURES.map((feat, idx) => (
            <div key={idx} className="lp-glass-card lp-feature-card">
              <span
                className={`lp-status-chip ${
                  feat.status === 'active' ? 'lp-chip-active' : 'lp-chip-upcoming'
                }`}
              >
                {feat.statusLabel}
              </span>
              <div
                className="lp-card-icon lp-card-icon-blue"
                style={{
                  background:
                    feat.status === 'active'
                      ? 'rgba(59, 130, 246, 0.15)'
                      : 'rgba(245, 158, 11, 0.12)',
                  color: feat.status === 'active' ? '#60a5fa' : '#fbbf24'
                }}
                aria-hidden="true"
              >
                {feat.icon}
              </div>
              <h3 className="lp-card-title">{feat.title}</h3>
              <p className="lp-card-desc">{feat.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

