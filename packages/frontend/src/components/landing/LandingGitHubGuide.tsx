import React, { useState } from 'react';
import {
  ShieldCheck,
  ExternalLink,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  Lock,
  AlertTriangle
} from 'lucide-react';
import { useRouter } from '../../router/Router';
import './github-guide.css';

const ENV_TEMPLATE = `GITHUB_TOKEN=your_github_fine_grained_pat_here
GITHUB_USERNAME=your-github-username
GITHUB_MONITORED_REPOS=owner/repository`;

const TROUBLESHOOTING_ITEMS = [
  {
    code: 'NOT_CONFIGURED',
    title: 'NOT_CONFIGURED — Token missing in backend environment',
    detail:
      'Ensure GITHUB_TOKEN is set in your backend .env file (or deployment environment) and restart the backend server so the new configuration is loaded.'
  },
  {
    code: 'AUTHENTICATION_FAILED',
    title: 'AUTHENTICATION_FAILED — Invalid or expired PAT',
    detail:
      'Verify that the token was copied cleanly without extra whitespace, has not expired, and has not been revoked in GitHub Developer Settings.'
  },
  {
    code: 'INSUFFICIENT_PERMISSIONS',
    title: 'INSUFFICIENT_PERMISSIONS — Missing Actions or Metadata scope',
    detail:
      'Repository metadata access alone cannot fetch workflow runs or job logs. Grant Read-only Actions permission (and Read-only Contents if code inspection is enabled). Organization policies may also restrict fine-grained PAT access.'
  },
  {
    code: 'RATE_LIMITED',
    title: 'RATE_LIMITED — GitHub API hourly quota exhausted',
    detail:
      'Authenticated requests allow up to 5,000 requests/hour. Releascope uses ETag conditional requests (304 Not Modified) to conserve quota; wait for the reset window shown in Settings.'
  }
];

const STEPS = [
  { num: '01', label: 'Generate token' },
  { num: '02', label: 'Select repository' },
  { num: '03', label: 'Grant permissions' },
  { num: '04', label: 'Configure backend' },
  { num: '05', label: 'Verify connection' }
];

export const LandingGitHubGuide: React.FC = () => {
  const { navigate } = useRouter();
  const [activeStep, setActiveStep] = useState<string>('01');
  const [copiedEnv, setCopiedEnv] = useState(false);
  const [openTrouble, setOpenTrouble] = useState<string | null>('NOT_CONFIGURED');

  const handleCopyEnv = async () => {
    try {
      await navigator.clipboard.writeText(ENV_TEMPLATE);
      setCopiedEnv(true);
      setTimeout(() => setCopiedEnv(false), 1800);
    } catch {
      setCopiedEnv(false);
    }
  };

  return (
    <section
      id="github-integration-guide"
      className="ghg-section"
      aria-labelledby="ghg-heading"
    >
      <div className="lp-container">
        <div className="ghg-header">
          <div className="lp-eyebrow">
            <ShieldCheck size={13} aria-hidden="true" />
            <span>GITHUB INTEGRATION GUIDE</span>
          </div>
          <h2 id="ghg-heading" className="ghg-title">
            Connect your GitHub. Take control of your releases.
          </h2>
          <p className="ghg-subtitle">
            Securely connect your repository to Releascope and start monitoring workflows, diagnosing failures and reviewing release readiness.
          </p>
        </div>

        {/* 5-Step Progress Indicator */}
        <div className="ghg-progress-bar" role="tablist" aria-label="GitHub integration steps">
          {STEPS.map((step) => {
            const isActive = activeStep === step.num;
            return (
              <button
                key={step.num}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`ghg-step-tab${isActive ? ' active' : ''}`}
                onClick={() => setActiveStep(step.num)}
              >
                <div className="ghg-step-num">STEP {step.num}</div>
                <div className="ghg-step-label">{step.label}</div>
              </button>
            );
          })}
        </div>

        <div className="ghg-grid">
          {/* Left Column: 5-Step Onboarding Guide */}
          <div className="ghg-card">
            <div className="ghg-steps-list">
              {/* Step 01 */}
              <div
                className={`ghg-step-block${activeStep === '01' ? ' active' : ''}`}
                onClick={() => setActiveStep('01')}
              >
                <div className="ghg-step-head">
                  <h3 className="ghg-step-title">01 — Generate a GitHub token</h3>
                </div>
                <p className="ghg-step-copy">
                  Open GitHub Developer Settings and create a Fine-grained Personal Access Token scoped strictly to the repository you want to monitor.
                </p>
                <div className="ghg-path-box">
                  GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens
                </div>
                <a
                  href="https://github.com/settings/personal-access-tokens"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="lp-btn-secondary"
                  style={{ display: 'inline-flex', fontSize: 13 }}
                >
                  <span>Open GitHub token settings</span>
                  <ExternalLink size={13} aria-hidden="true" />
                </a>
              </div>

              {/* Step 02 */}
              <div
                className={`ghg-step-block${activeStep === '02' ? ' active' : ''}`}
                onClick={() => setActiveStep('02')}
              >
                <div className="ghg-step-head">
                  <h3 className="ghg-step-title">02 — Select repository access</h3>
                </div>
                <p className="ghg-step-copy">
                  Under <strong>Only select repositories</strong>, choose the target repository in <code>owner/repository</code> format (for example, <code>YashwanthNavari/releascope</code>). Note that organization-owned repositories may require org admin approval for fine-grained tokens.
                </p>
              </div>

              {/* Step 03 */}
              <div
                className={`ghg-step-block${activeStep === '03' ? ' active' : ''}`}
                onClick={() => setActiveStep('03')}
              >
                <div className="ghg-step-head">
                  <h3 className="ghg-step-title">03 — Grant minimum permissions</h3>
                </div>
                <p className="ghg-step-copy">
                  Repository metadata access alone is not sufficient for CI diagnostics. Grant only the read-only permissions required by your workflow:
                </p>
                <table className="ghg-perm-table">
                  <thead>
                    <tr>
                      <th>Permission</th>
                      <th>Access</th>
                      <th>Why Required</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Metadata</td>
                      <td><span className="ghg-perm-badge">Read-only</span></td>
                      <td>Required baseline for repository &amp; branch discovery</td>
                    </tr>
                    <tr>
                      <td>Actions</td>
                      <td><span className="ghg-perm-badge">Read-only</span></td>
                      <td>Reads workflow runs, job statuses, and failure logs</td>
                    </tr>
                    <tr>
                      <td>Contents</td>
                      <td><span className="ghg-perm-badge">Read-only (Optional)</span></td>
                      <td>Only needed when Code Studio or commit diff analysis is enabled</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Step 04 */}
              <div
                className={`ghg-step-block${activeStep === '04' ? ' active' : ''}`}
                onClick={() => setActiveStep('04')}
              >
                <div className="ghg-step-head">
                  <h3 className="ghg-step-title">04 — Configure the backend</h3>
                </div>
                <p className="ghg-step-copy">
                  Add your token to the backend <code>.env</code> file on your server. Never place a PAT in frontend code, Vite <code>VITE_*</code> variables, or browser <code>localStorage</code>, and never commit <code>.env</code> to GitHub.
                </p>
                <div className="ghg-env-box">
                  <div className="ghg-env-topbar">
                    <span>.env (backend environment — placeholder values)</span>
                    <button
                      type="button"
                      className="ghg-copy-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleCopyEnv();
                      }}
                    >
                      {copiedEnv ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
                      <span>{copiedEnv ? 'Copied .env' : 'Copy .env'}</span>
                    </button>
                  </div>
                  <pre style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{ENV_TEMPLATE}</pre>
                </div>
              </div>

              {/* Step 05 */}
              <div
                className={`ghg-step-block${activeStep === '05' ? ' active' : ''}`}
                onClick={() => setActiveStep('05')}
              >
                <div className="ghg-step-head">
                  <h3 className="ghg-step-title">05 — Verify your connection</h3>
                </div>
                <p className="ghg-step-copy">
                  Restart the backend whenever environment variables change, then open Releascope&apos;s Settings &amp; Runtime GitHub Integration panel to test authentication, repository access, Actions permissions, and API rate limits.
                </p>
              </div>
            </div>

            <div className="ghg-cta-footer">
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--lp-text-muted)' }}>
                No token is ever requested or stored on this public page.
              </span>
              <button
                type="button"
                className="lp-btn-primary"
                onClick={() => navigate('/app/settings')}
              >
                <span>Connect GitHub</span>
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Right Column: Security Architecture, PAT Comparison & Troubleshooting */}
          <div className="ghg-side-stack">
            <div className="ghg-security-box">
              <h3 className="ghg-security-title">
                <Lock size={17} aria-hidden="true" />
                <span>Secure by design</span>
              </h3>
              <p className="ghg-security-text">
                Your token stays exclusively on the backend server. Releascope never exposes GitHub credentials to the browser and redacts tokens from ingested CI logs before analysis.
              </p>
            </div>

            <div className="ghg-card" style={{ padding: '20px 22px' }}>
              <h3 className="ghg-step-title" style={{ marginBottom: 8 }}>
                Fine-grained vs. Classic PAT
              </h3>
              <p className="ghg-step-copy" style={{ marginBottom: 10 }}>
                <strong>Fine-grained PATs (Recommended)</strong> restrict access to specific repositories and granular read-only permissions (Metadata + Actions). <strong>Classic PATs</strong> grant broad account-wide scopes and are harder to least-privilege.
              </p>
              <a
                href="https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens"
                target="_blank"
                rel="noopener noreferrer"
                className="jn-link-inline"
                style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--lp-accent)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 5 }}
              >
                <span>Official GitHub PAT documentation</span>
                <ExternalLink size={12} aria-hidden="true" />
              </a>
            </div>

            <div className="ghg-card" style={{ padding: '20px 22px' }}>
              <h3 className="ghg-step-title" style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 12 }}>
                <AlertTriangle size={16} color="#D97706" aria-hidden="true" />
                <span>Connection Troubleshooting</span>
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {TROUBLESHOOTING_ITEMS.map((item) => {
                  const isOpen = openTrouble === item.code;
                  return (
                    <div key={item.code} className="ghg-trouble-item">
                      <button
                        type="button"
                        className="ghg-trouble-btn"
                        aria-expanded={isOpen}
                        onClick={() => setOpenTrouble(isOpen ? null : item.code)}
                      >
                        <span>{item.title}</span>
                        {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>
                      {isOpen && (
                        <div className="ghg-trouble-body">
                          {item.detail}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
