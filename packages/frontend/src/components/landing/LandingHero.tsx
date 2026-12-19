import React from 'react';
import { ArrowRight, ShieldCheck, Terminal, AlertTriangle, Cpu, CheckCircle2, XCircle } from 'lucide-react';
import { useRouter } from '../../router/Router';

export const LandingHero: React.FC = () => {
  const { navigate } = useRouter();

  const scrollToHowItWorks = () => {
    const el = document.getElementById('how-it-works');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <section className="lp-hero-section" aria-label="Hero Section">
      <div className="lp-container">
        {/* Hero Tag */}
        <div className="lp-hero-tag">
          <img src="/logo-icon.png" alt="Releascope" style={{ width: 16, height: 16, objectFit: 'contain' }} />
          <span>Releascope • See the evidence. Ship with confidence.</span>
        </div>

        {/* Headline */}
        <h1 className="lp-hero-headline">
          Deterministic Policy Gates Meet Local AI Code Intelligence
        </h1>

        {/* Subtitle */}
        <p className="lp-hero-subtitle">
          Real-time GitHub Actions failure correlation, directional diff grounding, and local Qwen2.5-Coder inference. 
          Repository code analysis runs through a locally hosted Qwen model. GitHub connectivity is required for repository, commit and workflow data. No external cloud LLM provider is used for inference.
        </p>

        {/* CTAs */}
        <div className="lp-hero-ctas">
          <button
            type="button"
            className="lp-btn-primary"
            onClick={() => navigate('/app')}
            aria-label="Launch Releascope Console"
          >
            <span>Launch Releascope Console</span>
            <ArrowRight size={16} />
          </button>
          <button
            type="button"
            className="lp-btn-secondary"
            onClick={scrollToHowItWorks}
            aria-label="Learn How Releascope Works"
          >
            <Terminal size={15} />
            <span>How Releascope Works</span>
          </button>
        </div>

        {/* Verified System Specifications Strip */}
        <div className="lp-hero-metrics" aria-label="Verified System Specifications">
          <div className="lp-hero-metric-item">
            <span className="lp-hero-metric-val">36</span>
            <span className="lp-hero-metric-label">Monitored<br />Repositories</span>
          </div>
          <div className="lp-hero-metric-divider" aria-hidden="true" />
          <div className="lp-hero-metric-item">
            <span className="lp-hero-metric-val">30s</span>
            <span className="lp-hero-metric-label">Polling Cadence<br />(ETag Cached)</span>
          </div>
          <div className="lp-hero-metric-divider" aria-hidden="true" />
          <div className="lp-hero-metric-item">
            <span className="lp-hero-metric-val">47</span>
            <span className="lp-hero-metric-label">Deterministic<br />Rules Active</span>
          </div>
          <div className="lp-hero-metric-divider" aria-hidden="true" />
          <div className="lp-hero-metric-item">
            <span className="lp-hero-metric-val">Local</span>
            <span className="lp-hero-metric-label">Qwen Inference<br />(No Cloud LLMs)</span>
          </div>
        </div>

        {/* Simulated Product Console (Illustrative CRC32 Defect Scenario) */}
        <div className="lp-hero-preview-wrapper">
          <div className="lp-hero-preview-glow" aria-hidden="true" />
          <div className="lp-hero-console">
            {/* Console Topbar */}
            <div className="lp-console-topbar">
              <div className="lp-traffic-lights" aria-hidden="true">
                <span className="lp-dot lp-dot-red" />
                <span className="lp-dot lp-dot-yellow" />
                <span className="lp-dot lp-dot-green" />
              </div>
              <span className="lp-console-title">releascope-terminal — review-engine:commit-9a224ed</span>
              <span className="lp-console-pill">
                <ShieldCheck size={12} style={{ display: 'inline', marginRight: 4 }} />
                GATE ACTIVE
              </span>
            </div>

            {/* Console Body */}
            <div className="lp-console-body">
              {/* Row 1: Target Repo & Commit Info */}
              <div className="lp-console-row">
                <div className="lp-console-repo-info">
                  <span className="lp-repo-badge">YashwanthNavari/testingfile</span>
                  <span className="lp-sha-pill">commit 9a224ed</span>
                  <span style={{ fontSize: 12, color: 'var(--lp-text-muted)' }}>branch: deploypulse/manual-ai-test</span>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span style={{ 
                    display: 'inline-flex', 
                    alignItems: 'center', 
                    gap: 4, 
                    fontSize: 11, 
                    fontWeight: 700, 
                    color: '#b91c1c', 
                    background: '#fef2f2', 
                    border: '1px solid #fecaca', 
                    padding: '3px 8px', 
                    borderRadius: 6 
                  }}>
                    <XCircle size={12} />
                    CI FAILURE DETECTED
                  </span>
                  <span style={{ 
                    display: 'inline-flex', 
                    alignItems: 'center', 
                    gap: 4, 
                    fontSize: 11, 
                    fontWeight: 700, 
                    color: '#b45309', 
                    background: '#fffbeb', 
                    border: '1px solid #fde68a', 
                    padding: '3px 8px', 
                    borderRadius: 6 
                  }}>
                    <AlertTriangle size={12} />
                    POLICY GATE: CHANGES_REQUESTED
                  </span>
                </div>
              </div>

              {/* Row 2: Two-column Evidence & Model Reasoning */}
              <div className="lp-console-grid">
                {/* Column 1: Deterministic CI Correlation */}
                <div className="lp-console-box">
                  <div className="lp-box-header">
                    <Terminal size={12} />
                    <span>Deterministic 47-Rule Ground Truth</span>
                  </div>
                  <div style={{ fontSize: 12, color: '#0f172a', marginBottom: 8, fontWeight: 600 }}>
                    Rule: TEST_FAILURE (Severity: HIGH, Specificity: 95/100)
                  </div>
                  <div className="lp-assertion-line">
                    <span style={{ color: 'var(--lp-text-muted)' }}>Assertion: </span>
                    <span>checksum.test.ts:18</span>
                  </div>
                  <div className="lp-assertion-line">
                    <span style={{ color: 'var(--lp-text-muted)' }}>Expected: </span>
                    <span className="lp-val-exp">0x4B3B3B3B</span>
                  </div>
                  <div className="lp-assertion-line">
                    <span style={{ color: 'var(--lp-text-muted)' }}>Received: </span>
                    <span className="lp-val-rec">0x12345678</span>
                  </div>
                  <div style={{ marginTop: 8, fontSize: 11, color: '#64748b' }}>
                    Failure correlated to modified file: <code style={{ color: '#2563eb' }}>src/checksum.ts:21</code>
                  </div>
                </div>

                {/* Column 2: Directional Diff & Remediation */}
                <div className="lp-console-box">
                  <div className="lp-box-header">
                    <Cpu size={12} />
                    <span>Qwen2.5-Coder Directional Diff Grounding</span>
                  </div>
                  <pre className="lp-diff-preview-pre">
                    <span style={{ color: '#64748b' }}>@@ -21,1 +21,1 @@ src/checksum.ts</span>
                    <span className="lp-diff-del">- crc = (crc &gt;&gt;&gt; 8) ^ crcTable[...]</span>
                    <span className="lp-diff-add">+ crc = (crc &gt;&gt;&gt; 8) + crcTable[...]</span>
                  </pre>
                  <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#15803d' }}>
                    <CheckCircle2 size={13} />
                    <span>Root Cause: Commit replaced XOR (^) with Addition (+)</span>
                  </div>
                  <div style={{ marginTop: 4, fontSize: 11, color: '#64748b' }}>
                    Remediation: Advisory patch generated and validated across 6 policy checks.
                  </div>
                </div>
              </div>

              {/* Console Footer Note */}
              <div className="lp-console-footer-note">
                ⚡ Real production scenario: Controlled CRC32 regression on PR #1 (YashwanthNavari/testingfile). Model: Local Qwen2.5-Coder-3B via Ollama.
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

