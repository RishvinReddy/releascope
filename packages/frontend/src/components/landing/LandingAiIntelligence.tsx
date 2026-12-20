import React from 'react';
import { Cpu, Shield, ArrowRight } from 'lucide-react';
import { AuroraSky } from './winter/WinterWonderlandKit';

export const LandingAiIntelligence: React.FC = () => {
  return (
    <section
      id="ai-intelligence"
      className="lp-section lp-section-ivory"
      aria-label="AI Intelligence Architecture"
      style={{ position: 'relative', overflow: 'hidden' }}
    >
      <AuroraSky />
      <div className="lp-container" style={{ position: 'relative', zIndex: 2 }}>
        <div className="lp-section-header">
          <div className="lp-eyebrow">Local AI Investigation</div>
          <h2 className="lp-section-title">AI Assists Investigation. Deterministic Analysis Establishes Evidence.</h2>
          <p className="lp-section-subtitle">
            Repository code, multimodal screenshots, and diff analysis run through locally hosted Ollama models (such as Qwen 3.5 9B)—no external cloud LLM provider is used for inference.
          </p>
        </div>

        <div className="lp-grid-2">
          <div className="lp-card">
            <div className="lp-icon-box">
              <Shield size={20} aria-hidden="true" />
            </div>
            <h3 className="lp-card-title">Prompt Sanitization &amp; Directional Diff Grounding</h3>
            <p className="lp-card-text" style={{ marginBottom: 14 }}>
              Before any commit context reaches the model, the backend strips credentials, bounds diff size (100KB / 30 files), and tags deleted lines (<span className="lp-mono">-</span>) separately from added lines (<span className="lp-mono">+</span>) so the model cannot invert cause and effect.
            </p>
            <ul className="lp-spec-list">
              <li className="lp-spec-item">
                <span>1. Releascope Backend</span>
                <span className="lp-mono" style={{ color: 'var(--lp-text-muted)' }}>Sanitizes logs &amp; diffs</span>
              </li>
              <li className="lp-spec-item">
                <span>2. Bounded AI Queue</span>
                <span className="lp-mono" style={{ color: 'var(--lp-text-muted)' }}>SQLite-backed, cap 50</span>
              </li>
              <li className="lp-spec-item">
                <span>3. Local Ollama Daemon</span>
                <span className="lp-mono" style={{ color: 'var(--lp-accent)' }}>127.0.0.1:11434</span>
              </li>
              <li className="lp-spec-item">
                <span>4. Local Model Hub &amp; Qwen 3.5</span>
                <span className="lp-mono" style={{ color: 'var(--lp-success)' }}>Validated JSON &amp; capability routing</span>
              </li>
            </ul>
          </div>

          <div className="lp-card">
            <div className="lp-icon-box">
              <Cpu size={20} aria-hidden="true" />
            </div>
            <h3 className="lp-card-title">Honest Network &amp; Fallback Boundaries</h3>
            <p className="lp-card-text" style={{ marginBottom: 14 }}>
              While LLM inference is strictly local to your Ollama daemon, Releascope is a connected delivery tool: GitHub repository/workflow polling and optional Amazon S3 archival communicate externally over HTTPS.
            </p>
            <div className="lp-consequence-box" style={{ marginBottom: 12 }}>
              <strong>Graceful Degradation:</strong> If Ollama is offline or a model is unavailable, deterministic 47-rule diagnostics, log redaction, and Code Studio remain fully operational.
            </div>
            <div className="lp-consequence-box">
              <strong>No Unchecked Authority:</strong> AI output is validated against Zod schemas and deterministic CI status; <span className="lp-mono">CHANGES_REQUESTED</span> overrides any optimistic AI summary.
              <div style={{ marginTop: 8, display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--lp-accent)', fontWeight: 600 }}>
                <span>Deterministic ground truth always takes precedence</span>
                <ArrowRight size={13} aria-hidden="true" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
