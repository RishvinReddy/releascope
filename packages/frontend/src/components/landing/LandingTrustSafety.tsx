import React from 'react';
import { ShieldCheck, UserCheck, CheckCircle2, ArrowRight } from 'lucide-react';

export const LandingTrustSafety: React.FC = () => {
  return (
    <section className="lp-section" id="trust-safety" aria-label="Trust and Safety Architecture">
      <div className="lp-container">
        <div className="lp-section-header">
          <div className="lp-section-pretitle">Safety Invariants & Governance</div>
          <h2 className="lp-section-title">
            The Trust Boundary: AI Never Bypasses Deterministic Reality
          </h2>
          <p className="lp-section-desc">
            Autonomous AI PR bots that merge or modify code without human guardrails represent severe operational risk. 
            DeployPulse enforces an uncompromising tripartite trust framework.
          </p>
        </div>

        {/* Central Tripartite Formula Banner */}
        <div className="lp-glass-card lp-trust-banner-card">
          <div className="lp-trust-formula">
            <span className="lp-formula-pill pill-qwen">1. Qwen Proposes</span>
            <ArrowRight size={20} style={{ color: 'var(--lp-text-muted)' }} />
            <span className="lp-formula-pill pill-validate">2. Deterministic Systems Validate</span>
            <ArrowRight size={20} style={{ color: 'var(--lp-text-muted)' }} />
            <span className="lp-formula-pill pill-human">3. Human Approves</span>
          </div>
          <p style={{ maxWidth: 700, margin: '0 auto', fontSize: 14, color: 'var(--lp-text-secondary)', lineHeight: 1.6 }}>
            No code patch is ever applied automatically. The AI acts strictly as an advisory analyst. 
            Deterministic tests and human engineers retain 100% authority over the deployment lifecycle.
          </p>
        </div>

        {/* 3 Pillars Grid */}
        <div className="lp-trust-layers-grid">
          {/* Pillar 1: Deterministic Policy Gate */}
          <div className="lp-glass-card" style={{ padding: 28 }}>
            <div
              className="lp-card-icon"
              style={{ background: 'rgba(239, 68, 68, 0.1)', color: '#dc2626' }}
              aria-hidden="true"
            >
              <ShieldCheck size={22} />
            </div>
            <h3 className="lp-card-title">Deterministic Policy Gate</h3>
            <p className="lp-card-desc">
              If GitHub Actions CI fails or the 47-rule engine detects a high-severity regression, the system triggers a hard override. Even if the AI model assesses a commit as READY_TO_SHIP, the Policy Gate deterministically overrides the status to <code>CHANGES_REQUESTED</code> with triggering evidence.
            </p>
            <div style={{ marginTop: 14, fontSize: 12, color: '#64748b' }}>
              ✓ Auditable override metadata preserved in database
            </div>
          </div>

          {/* Pillar 2: 6-Check Remediation Validator */}
          <div className="lp-glass-card" style={{ padding: 28 }}>
            <div
              className="lp-card-icon"
              style={{ background: 'rgba(22, 163, 74, 0.1)', color: '#15803d' }}
              aria-hidden="true"
            >
              <CheckCircle2 size={22} />
            </div>
            <h3 className="lp-card-title">6-Check Remediation Validator</h3>
            <p className="lp-card-desc">
              Suggested diffs must pass 6 deterministic checks: unified-diff syntax validation, modified file cross-checking, directional polarity alignment, non-empty hunks, non-generic advice, and bounded line scope before being rendered.
            </p>
            <div style={{ marginTop: 14, fontSize: 12, color: '#64748b' }}>
              ✓ Rejects hallucinated or syntactically invalid patches
            </div>
          </div>

          {/* Pillar 3: Human Authority Invariant */}
          <div className="lp-glass-card" style={{ padding: 28 }}>
            <div
              className="lp-card-icon"
              style={{ background: 'rgba(217, 119, 6, 0.1)', color: '#b45309' }}
              aria-hidden="true"
            >
              <UserCheck size={22} />
            </div>
            <h3 className="lp-card-title">Mandatory Human Authority</h3>
            <p className="lp-card-desc">
              Zero autonomous push or merge permissions. The platform generates auditable unified diffs and clear reasoning, but code changes require manual human developer review, verification, and commit execution.
            </p>
            <div style={{ marginTop: 14, fontSize: 12, color: '#64748b' }}>
              ✓ Immutable production invariants prevent rogue mutations
            </div>
          </div>
        </div>

        {/* Secondary Resilience & Boundary Layer */}
        <div style={{ marginTop: 24, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 18 }}>
          <div className="lp-glass-card" style={{ padding: 22 }}>
            <h4 style={{ fontSize: 14, fontWeight: 700, color: '#2563eb', margin: '0 0 8px 0', display: 'flex', alignItems: 'center', gap: 6 }}>
              <span>Deterministic Abstention Semantics</span>
            </h4>
            <p style={{ fontSize: 13, color: 'var(--lp-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              When CI logs are ambiguous or model confidence falls below strict thresholds, DeployPulse explicitly abstains from generating speculative patches, flagging the run for manual engineer inspection.
            </p>
          </div>

          <div className="lp-glass-card" style={{ padding: 22 }}>
            <h4 style={{ fontSize: 14, fontWeight: 700, color: '#b45309', margin: '0 0 8px 0', display: 'flex', alignItems: 'center', gap: 6 }}>
              <span>Queue Backpressure & Saturation Guard</span>
            </h4>
            <p style={{ fontSize: 13, color: 'var(--lp-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              The AI review worker enforces bounded queue capacity. During traffic bursts, excess tasks transition safely to <code>SKIPPED_QUEUE_FULL</code> rather than degrading local hardware or creating runaway retry storms.
            </p>
          </div>

          <div className="lp-glass-card" style={{ padding: 22 }}>
            <h4 style={{ fontSize: 14, fontWeight: 700, color: '#15803d', margin: '0 0 8px 0', display: 'flex', alignItems: 'center', gap: 6 }}>
              <span>Rate-Limit Resilience & ETag Caching</span>
            </h4>
            <p style={{ fontSize: 13, color: 'var(--lp-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Poller automatically caches HTTP ETags to receive 304 Not Modified responses from GitHub, backing off exponentially on 403/429 rate limit errors while respecting API reset headers.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};

