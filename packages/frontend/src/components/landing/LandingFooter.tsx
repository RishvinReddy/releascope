import React from 'react';
import { useRouter } from '../../router/Router';

export const LandingFooter: React.FC = () => {
  const { navigate } = useRouter();

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <footer className="lp-footer" role="contentinfo">
      <div className="lp-container">
        <div className="lp-footer-grid">
          {/* Brand Column */}
          <div className="lp-footer-col">
            <div
              className="lp-brand-logo"
              onClick={() => navigate('/')}
              role="button"
              tabIndex={0}
              style={{ marginBottom: 14 }}
              title="Releascope Home"
            >
              <div className="lp-logo-icon">
                <img src="/logo-icon.png" alt="Releascope" className="lp-logo-img" />
              </div>
              <span className="lp-brand-text">Releascope</span>
              <span className="lp-brand-pill">v13.1</span>
            </div>
            <p style={{ maxWidth: 320, lineHeight: 1.6, color: 'var(--lp-text-muted)', fontSize: 13, margin: '0 0 16px 0' }}>
              Deterministic CI failure correlation and directional code intelligence. Repository code analysis runs through a locally hosted Qwen model. GitHub connectivity is required for repository, commit and workflow data. No external cloud LLM provider is used for inference.
            </p>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#15803d', background: '#f0fdf4', padding: '4px 10px', borderRadius: 6, border: '1px solid #bbf7d0' }}>
              <span>●</span> Local Telemetry Daemon Online
            </div>
          </div>

          {/* Product Links */}
          <div className="lp-footer-col">
            <h5>Application</h5>
            <ul className="lp-footer-links">
              <li>
                <span className="lp-footer-link" onClick={() => navigate('/app/overview')}>
                  Deployment Overview
                </span>
              </li>
              <li>
                <span className="lp-footer-link" onClick={() => navigate('/app/monitoring')}>
                  CI Telemetry Stream
                </span>
              </li>
              <li>
                <span className="lp-footer-link" onClick={() => navigate('/app/ai-intelligence')}>
                  AI Intelligence & Gate
                </span>
              </li>
              <li>
                <span className="lp-footer-link" onClick={() => navigate('/app/explorer')}>
                  Audit Explorer
                </span>
              </li>
              <li>
                <span className="lp-footer-link" onClick={() => navigate('/app/settings')}>
                  Platform Settings
                </span>
              </li>
            </ul>
          </div>

          {/* Architecture Links */}
          <div className="lp-footer-col">
            <h5>Intelligence</h5>
            <ul className="lp-footer-links">
              <li>
                <span className="lp-footer-link" onClick={() => navigate('/app/methodology')}>
                  Review Methodology
                </span>
              </li>
              <li>
                <span className="lp-footer-link" onClick={() => scrollToSection('trust-safety')}>
                  Deterministic Policy Gate
                </span>
              </li>
              <li>
                <span className="lp-footer-link" onClick={() => scrollToSection('how-it-works')}>
                  Directional Diff Grounding
                </span>
              </li>
              <li>
                <span className="lp-footer-link" onClick={() => scrollToSection('ai-intelligence')}>
                  Local Qwen Privacy
                </span>
              </li>
              <li>
                <span className="lp-footer-link" onClick={() => scrollToSection('architecture')}>
                  Technical Architecture
                </span>
              </li>
              <li>
                <span className="lp-footer-link" onClick={() => scrollToSection('technical-specifications')}>
                  Technical Specifications
                </span>
              </li>
              <li>
                <span className="lp-footer-link" onClick={() => scrollToSection('roadmap')}>
                  Roadmap & Ledger
                </span>
              </li>
            </ul>
          </div>

          {/* External / Baseline Reference Links */}
          <div className="lp-footer-col">
            <h5>Ground Truth</h5>
            <ul className="lp-footer-links">
              <li>
                <a
                  className="lp-footer-link"
                  href="https://github.com/YashwanthNavari/testingfile"
                  target="_blank"
                  rel="noreferrer"
                >
                  GitHub Repository ↗
                </a>
              </li>
              <li>
                <a
                  className="lp-footer-link"
                  href="https://github.com/YashwanthNavari/testingfile/pull/1"
                  target="_blank"
                  rel="noreferrer"
                >
                  Controlled Draft PR #1 ↗
                </a>
              </li>
              <li>
                <a
                  className="lp-footer-link"
                  href="http://127.0.0.1:11434"
                  target="_blank"
                  rel="noreferrer"
                >
                  Local Ollama Daemon ↗
                </a>
              </li>
              <li>
                <span className="lp-footer-link" onClick={() => navigate('/404')}>
                  404 Error Page
                </span>
              </li>
            </ul>
          </div>
        </div>

        {/* Footer Bottom */}
        <div className="lp-footer-bottom">
          <div style={{ fontSize: 12, color: 'var(--lp-text-muted)' }}>
            © 2026 Releascope. All rights reserved. Deterministic safety invariants enforced.
          </div>
          <div style={{ fontSize: 12, color: '#94a3b8', display: 'flex', gap: 16 }}>
            <span>Ollama: 127.0.0.1:11434</span>
            <span>Rules: 47 Active</span>
            <span>Local Qwen (No Cloud LLMs)</span>
          </div>
        </div>
      </div>
    </footer>
  );
};

