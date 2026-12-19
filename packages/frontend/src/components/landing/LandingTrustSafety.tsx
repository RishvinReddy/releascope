import React, { useState } from 'react';
import { FileSearch, Cpu, UserCheck } from 'lucide-react';

export const LandingTrustSafety: React.FC = () => {
  const [ciStatus, setCiStatus] = useState<'FAILED' | 'PASSED'>('FAILED');
  const gateDecision = ciStatus === 'FAILED' ? 'BLOCKED (CHANGES_REQUESTED)' : 'ELIGIBLE FOR ENGINEER REVIEW';

  return (
    <section id="trust-safety" className="lp-section lp-section-white" aria-label="Trust and Safety Architecture">
      <div className="lp-container">
        <div className="lp-section-header">
          <div className="lp-eyebrow">05 // TRIPARTITE TRUST MODEL</div>
          <h2 className="lp-section-title">Evidence → AI Analysis → Engineer Decision</h2>
          <p className="lp-section-subtitle">
            Releascope separates deterministic verification from AI recommendations and reserves all consequential release actions for human engineers.
          </p>
        </div>

        <div className="lp-grid-3">
          <article className="lp-card">
            <div className="lp-icon-box">
              <FileSearch size={20} aria-hidden="true" />
            </div>
            <span className="lp-badge lp-badge-teal" style={{ marginBottom: 10 }}>1. Evidence Validates</span>
            <h3 className="lp-card-title">Deterministic Diagnostics &amp; Redaction</h3>
            <p className="lp-card-text">
              47 pattern rules extract line-numbered log evidence after secret redaction. Deterministic CI failures automatically lock release readiness regardless of AI suggestions.
            </p>
          </article>

          <article className="lp-card">
            <div className="lp-icon-box">
              <Cpu size={20} aria-hidden="true" />
            </div>
            <span className="lp-badge lp-badge-blue" style={{ marginBottom: 10 }}>2. AI Assists</span>
            <h3 className="lp-card-title">Local Inference &amp; 6-Check Patch Review</h3>
            <p className="lp-card-text">
              Local Qwen2.5-Coder proposes explanations and diffs. Every proposed patch undergoes 6 deterministic checks (hunk syntax, file scope, polarity, safety patterns) before review.
            </p>
          </article>

          <article className="lp-card">
            <div className="lp-icon-box">
              <UserCheck size={20} aria-hidden="true" />
            </div>
            <span className="lp-badge lp-badge-neutral" style={{ marginBottom: 10 }}>3. Engineers Decide</span>
            <h3 className="lp-card-title">Human-Controlled Code Studio &amp; Gates</h3>
            <p className="lp-card-text">
              Releascope never auto-merges or auto-deploys. Code Studio is path-validated (not OS-sandboxed), S3 archival is optional/tamper-evident (not WORM immutable), and multi-user auth is not implemented.
            </p>
          </article>
        </div>

        {/* Interactive Policy Gate Override Explorer */}
        <div className="lp-gate-simulator" role="region" aria-label="Interactive Policy Gate Simulator">
          <div>
            <div className="lp-mono" style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--lp-accent)', marginBottom: 4 }}>
              INTERACTIVE POLICY GATE // DETERMINISTIC PRECEDENCE
            </div>
            <div className="lp-type-body" style={{ fontSize: 15.5 }}>
              Even when AI suggests <span className="lp-mono">READY_TO_SHIP</span>, CI ground truth governs the gate:
            </div>
          </div>

          <div className="lp-gate-controls">
            <div className="lp-scenario-switcher" role="group" aria-label="Simulated CI status">
              <button
                type="button"
                className={`lp-scenario-pill${ciStatus === 'FAILED' ? ' active' : ''}`}
                onClick={() => setCiStatus('FAILED')}
              >
                CI: FAILED
              </button>
              <button
                type="button"
                className={`lp-scenario-pill${ciStatus === 'PASSED' ? ' active' : ''}`}
                onClick={() => setCiStatus('PASSED')}
              >
                CI: PASSED
              </button>
            </div>
            <span className={`lp-badge ${ciStatus === 'FAILED' ? 'lp-badge-danger' : 'lp-badge-teal'}`}>
              GATE: {gateDecision}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
