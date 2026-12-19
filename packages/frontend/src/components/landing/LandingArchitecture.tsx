import React from 'react';
import { GitPullRequest, Server, Cpu, Terminal, ShieldCheck, Monitor, ArrowDown, ArrowRight } from 'lucide-react';

const TECH_STACK = [
  'React 19',
  'TypeScript 5.8',
  'Vite',
  'Node.js (Supported LTS)',
  'Express.js',
  'Better-SQLite3',
  'Ollama Engine',
  'Qwen2.5-Coder:3B',
  'Vitest 3.0',
  'Tailwind & CSS Tokens'
];

export const LandingArchitecture: React.FC = () => {
  return (
    <section className="lp-section" id="architecture" aria-label="Technical Architecture">
      <div className="lp-container">
        <div className="lp-section-header">
          <div className="lp-section-pretitle">Full Stack Design</div>
          <h2 className="lp-section-title">
            Engineered for Isolation, Determinism, and Speed
          </h2>
          <p className="lp-section-desc">
            Explore how data moves from GitHub events through deterministic analyzers, local LLM inference, safety gates, and the reactive user interface.
          </p>
        </div>

        {/* Visual Architecture Flow Diagram */}
        <div className="lp-arch-diagram-wrapper">
          <div className="lp-arch-flow">
            {/* Step 1: Telemetry Ingestion */}
            <div className="lp-arch-node node-github">
              <GitPullRequest size={16} />
              <span>GitHub Actions & Multi-Branch Ingestion (Commits, Diffs, 500-Branch Discovery, Workflow Logs)</span>
            </div>

            <div className="lp-arch-arrow">
              <ArrowDown size={18} />
            </div>

            {/* Step 2: Backend Core */}
            <div className="lp-arch-node node-backend">
              <Server size={16} />
              <span>Releascope Backend (Express, TypeScript, SQLite WAL with json_each Exact Querying)</span>
            </div>

            <div className="lp-arch-arrow">
              <ArrowDown size={18} />
            </div>

            {/* Step 3: Split Analysis Engines */}
            <div className="lp-arch-split">
              {/* Branch A: Deterministic Engine */}
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
                <div className="lp-arch-node" style={{ width: '100%', justifyContent: 'center' }}>
                  <Terminal size={15} style={{ color: '#2563eb' }} />
                  <span>47-Rule Deterministic Pattern Engine</span>
                </div>
                <span style={{ fontSize: 11, color: 'var(--lp-text-muted)' }}>
                  Regex & AST Test Failure Extraction
                </span>
              </div>

              {/* Branch B: Local AI Engine */}
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
                <div className="lp-arch-node" style={{ width: '100%', justifyContent: 'center' }}>
                  <Cpu size={15} style={{ color: '#7c3aed' }} />
                  <span>Local Qwen2.5-Coder via Ollama</span>
                </div>
                <span style={{ fontSize: 11, color: 'var(--lp-text-muted)' }}>
                  Directional Diff Grounding & JSON Inference
                </span>
              </div>
            </div>

            <div className="lp-arch-arrow">
              <ArrowDown size={18} />
            </div>

            {/* Step 4: Safety & Policy Gate */}
            <div className="lp-arch-node node-gate">
              <ShieldCheck size={16} />
              <span>Deterministic Policy Gate & 6-Check Remediation Validator</span>
            </div>

            <div className="lp-arch-arrow">
              <ArrowDown size={18} />
            </div>

            {/* Step 5: Dashboard & Human Approver */}
            <div className="lp-arch-split">
              <div className="lp-arch-node" style={{ flex: 1, justifyContent: 'center' }}>
                <Monitor size={15} style={{ color: '#2563eb' }} />
                <span>Releascope React 18 Frontend Console</span>
              </div>
              <div className="lp-arch-node node-human" style={{ flex: 1, justifyContent: 'center' }}>
                <ArrowRight size={15} />
                <span>Human Engineer (Final Authority)</span>
              </div>
            </div>
          </div>

          {/* Tech Stack Pills */}
          <div className="lp-tech-stack-row">
            {TECH_STACK.map((tech, idx) => (
              <span key={idx} className="lp-tech-pill">
                {tech}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

