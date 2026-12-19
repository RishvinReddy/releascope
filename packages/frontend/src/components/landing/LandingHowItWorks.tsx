import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { UserCheck, Cpu, Terminal, ChevronLeft, ChevronRight } from 'lucide-react';

const STAGES = [
  {
    num: 1,
    title: 'Repository Connection',
    mode: 'Engineer Configured',
    summary:
      'Connect public or token-authenticated GitHub repositories via REST API with configurable polling and per-branch AI policies.',
    detail: 'External communication: GitHub REST API.'
  },
  {
    num: 2,
    title: 'Workflow & Commit Retrieval',
    mode: 'Automated Polling',
    summary:
      'Retrieves branch heads, commits, diffs and GitHub Actions workflow runs using ETag conditional requests (304 Not Modified).',
    detail: 'Deletion Guard prevents transient pagination or network drops from falsely marking branches deleted.'
  },
  {
    num: 3,
    title: 'Log Normalization & Redaction',
    mode: 'Deterministic Pipeline',
    summary:
      'Streams job logs within a 10MB bound, normalizes line endings and strips ANSI codes, then redacts tokens, AWS keys and private keys.',
    detail: 'Runs before persistence or any AI prompt construction.'
  },
  {
    num: 4,
    title: 'Deterministic Failure Analysis',
    mode: '47-Rule Engine',
    summary:
      'Evaluates sanitized logs against 47 deterministic pattern rules to establish root failure category, severity and exact line evidence.',
    detail: 'Reproducible results without LLM involvement.'
  },
  {
    num: 5,
    title: 'Evidence-Grounded AI Investigation',
    mode: 'Optional Local Ollama',
    summary:
      'Enqueues commit diffs and deterministic findings to locally hosted Qwen2.5-Coder:3B with directional (-) deleted vs (+) added diff grounding.',
    detail: 'If Ollama is unavailable, deterministic diagnostics and Code Studio remain fully usable.'
  },
  {
    num: 6,
    title: 'Remediation Review',
    mode: 'Human Approval Required',
    summary:
      'Proposed patches are checked against 6 deterministic validation rules and inspected in Code Studio with AST, JSON and YAML checks.',
    detail: 'No patch is ever applied or pushed automatically.'
  },
  {
    num: 7,
    title: 'Release-Readiness Evaluation',
    mode: 'Policy Gate + Engineer Decision',
    summary:
      'Hard deterministic policy gates block release readiness when CI fails, and optional Amazon S3 archival stores SHA-256-hashed JSON evidence.',
    detail: 'Engineers retain final authority over every release decision.'
  }
];

export const LandingHowItWorks: React.FC = () => {
  const [activeStage, setActiveStage] = useState<number>(1);
  const current = STAGES.find((s) => s.num === activeStage) || STAGES[0];
  const progressPct = Math.round((activeStage / STAGES.length) * 100);

  return (
    <section id="how-it-works" className="lp-section lp-section-white" aria-label="How It Works Pipeline">
      <div className="lp-container">
        <div className="lp-section-header">
          <div className="lp-eyebrow">03 // SEVEN-STAGE PIPELINE</div>
          <h2 className="lp-section-title">From Raw Git Diff to Deterministically Validated Remediation</h2>
          <p className="lp-section-subtitle">
            Explore how evidence flows through Releascope—and where deterministic checks and human approvals govern each transition.
          </p>
        </div>

        <div className="lp-pipeline-grid">
          <div className="lp-stage-list" role="tablist" aria-label="Pipeline stages">
            {STAGES.map((stage) => {
              const isActive = stage.num === activeStage;
              return (
                <button
                  key={stage.num}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`lp-stage-btn${isActive ? ' active' : ''}`}
                  onClick={() => setActiveStage(stage.num)}
                >
                  <span className="lp-stage-num">{String(stage.num).padStart(2, '0')}</span>
                  <div>
                    <div className="lp-type-display" style={{ fontSize: 15.5, color: 'var(--lp-text-primary)' }}>
                      {stage.title}
                    </div>
                    <div className="lp-mono" style={{ fontSize: 11, color: 'var(--lp-text-muted)' }}>{stage.mode}</div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="lp-card" role="tabpanel" aria-label={`Stage ${current.num}: ${current.title}`}>
            <div className="lp-pipeline-progress" aria-hidden="true">
              <div className="lp-pipeline-progress-bar" style={{ width: `${progressPct}%` }} />
            </div>

            <motion.div
              key={current.num}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
                <span className="lp-badge lp-badge-blue">Stage {current.num} of 7</span>
                <span className="lp-badge lp-badge-teal">
                  {current.mode.includes('Human') || current.mode.includes('Engineer') ? (
                    <UserCheck size={12} aria-hidden="true" />
                  ) : current.mode.includes('AI') || current.mode.includes('Ollama') ? (
                    <Cpu size={12} aria-hidden="true" />
                  ) : (
                    <Terminal size={12} aria-hidden="true" />
                  )}
                  {current.mode}
                </span>
              </div>

              <h3 className="lp-type-display" style={{ fontSize: 26, margin: '0 0 12px', color: 'var(--lp-text-primary)' }}>
                {String(current.num).padStart(2, '0')} — {current.title}
              </h3>
              <p className="lp-type-body" style={{ margin: '0 0 18px' }}>
                {current.summary}
              </p>
              <div className="lp-consequence-box">
                <strong>Operational Boundary:</strong> {current.detail}
              </div>
            </motion.div>

            <div className="lp-pipeline-controls">
              <button
                type="button"
                className="lp-btn-secondary"
                disabled={activeStage === 1}
                onClick={() => setActiveStage((prev) => Math.max(1, prev - 1))}
              >
                <ChevronLeft size={14} aria-hidden="true" />
                <span>Previous</span>
              </button>
              <span className="lp-mono" style={{ fontSize: 12, color: 'var(--lp-text-muted)' }}>
                {String(activeStage).padStart(2, '0')} / 07
              </span>
              <button
                type="button"
                className="lp-btn-secondary"
                disabled={activeStage === STAGES.length}
                onClick={() => setActiveStage((prev) => Math.min(STAGES.length, prev + 1))}
              >
                <span>Next</span>
                <ChevronRight size={14} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
