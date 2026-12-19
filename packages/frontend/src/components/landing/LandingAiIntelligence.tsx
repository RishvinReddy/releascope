import React from 'react';
import { Cpu, CheckCircle2, ShieldAlert, Zap, Lock, Terminal } from 'lucide-react';

export const LandingAiIntelligence: React.FC = () => {
  return (
    <section className="lp-section" id="ai-intelligence" aria-label="AI Intelligence Architecture">
      <div className="lp-container">
        <div className="lp-glass-card lp-ai-highlight-card">
          {/* Left Column: Model Features & Capabilities */}
          <div>
            <div className="lp-section-pretitle">Local AI Architecture</div>
            <h2 className="lp-section-title" style={{ textAlign: 'left', fontSize: 32 }}>
              Local Qwen2.5-Coder: Fast, Grounded & Private Local Inference
            </h2>
            <p className="lp-section-desc" style={{ textAlign: 'left', marginBottom: 20 }}>
              Repository code analysis runs through a locally hosted Qwen model. GitHub connectivity is required for repository, commit and workflow data. No external cloud LLM provider is used for inference.
            </p>

            <div className="lp-ai-features-list">
              <div className="lp-ai-feature-row">
                <CheckCircle2 size={18} className="lp-ai-feature-check" />
                <span>
                  <strong>Directional Diff Grounding:</strong> Model accurately distinguishes between removed code and newly introduced code.
                </span>
              </div>
              <div className="lp-ai-feature-row">
                <CheckCircle2 size={18} className="lp-ai-feature-check" />
                <span>
                  <strong>CI Failure Evidence Injection:</strong> Real GitHub Actions failure logs are structured into the prompt as verified ground truth.
                </span>
              </div>
              <div className="lp-ai-feature-row">
                <CheckCircle2 size={18} className="lp-ai-feature-check" />
                <span>
                  <strong>Strict JSON Schema Enforcement:</strong> Responses adhere to an exact typing contract for deterministic UI and policy processing.
                </span>
              </div>
              <div className="lp-ai-feature-row">
                <CheckCircle2 size={18} className="lp-ai-feature-check" />
                <span>
                  <strong>No Cloud LLM Providers:</strong> Repository code analysis runs locally on your machine via Ollama. No external cloud LLM provider is used for inference.
                </span>
              </div>
            </div>
          </div>

          {/* Right Column: Privacy & Safety Card */}
          <div className="lp-ai-privacy-box">
            <span className="lp-privacy-badge">
              <Lock size={12} style={{ display: 'inline', marginRight: 4 }} />
              PRIVATE LOCAL AI INFERENCE
            </span>
            <h3 style={{ fontSize: 20, fontWeight: 700, color: '#0f172a', margin: '0 0 12px 0' }}>
              Why Cloud AI PR Bots Fail in Enterprise
            </h3>
            <p style={{ fontSize: 13, lineHeight: 1.6, color: 'var(--lp-text-secondary)', margin: '0 0 18px 0' }}>
              Repository code analysis runs through a locally hosted Qwen model. GitHub connectivity is required for repository, commit and workflow data. No external cloud LLM provider is used for inference.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: '#334155' }}>
                <Zap size={16} style={{ color: '#0284c7' }} />
                <span>Host: <code>http://127.0.0.1:11434</code> (Ollama)</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: '#334155' }}>
                <Cpu size={16} style={{ color: '#4f46e5' }} />
                <span>Model: <code>qwen2.5-coder:3b</code> (local runtime)</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: '#334155' }}>
                <Terminal size={16} style={{ color: '#15803d' }} />
                <span>Inference: <strong>Local Ollama (No external cloud LLM provider used)</strong></span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: '#334155' }}>
                <ShieldAlert size={16} style={{ color: '#b45309' }} />
                <span>Autonomy: <strong>Strictly Advisory (Human required to ship)</strong></span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

