import React from 'react';
import { motion } from 'framer-motion';
import {
  GitBranch,
  TerminalSquare,
  ShieldCheck,
  Cpu,
  Code2,
  CheckCircle2,
  Scale,
  Database
} from 'lucide-react';

const FEATURED_CAPABILITIES = [
  {
    category: 'DETERMINISTIC ENGINE',
    title: 'CI/CD Diagnostics & 47-Rule Classification',
    icon: <TerminalSquare size={18} aria-hidden="true" />,
    status: 'Implemented',
    description:
      'Classifies test failures, compiler errors, lint issues, timeouts and config faults with exact file:line evidence—without relying on LLM guesswork.',
    snippet: 'RULE: TEST_ASSERTION_ERROR · SEVERITY: HIGH · SPECIFICITY: 95/100'
  },
  {
    category: 'LOCAL INFERENCE',
    title: 'Local Qwen2.5-Coder Investigation via Ollama',
    icon: <Cpu size={18} aria-hidden="true" />,
    status: 'Implemented',
    description:
      'Routes sanitized commit diffs and deterministic findings to locally hosted Qwen2.5-Coder:3B using directional (-) deleted vs (+) added diff grounding.',
    snippet: 'OLLAMA_ENDPOINT: 127.0.0.1:11434 · QUEUE_BOUND: 50 · CLOUD_LLM_EGRESS: NONE'
  }
];

const CAPABILITIES = [
  {
    category: 'MONITORING',
    title: 'Repository Intelligence',
    icon: <GitBranch size={18} aria-hidden="true" />,
    status: 'Implemented',
    description:
      'Monitors GitHub repositories, branches, commits and Actions workflow runs with ETag conditional caching and Deletion Guard protection.'
  },
  {
    category: 'HYGIENE',
    title: 'Evidence Normalization',
    icon: <ShieldCheck size={18} aria-hidden="true" />,
    status: 'Implemented',
    description:
      'Streams bounded job logs, strips ANSI escape codes and redacts tokens, AWS keys, private keys and credentials before storage or AI prompts.'
  },
  {
    category: 'WORKSPACE',
    title: 'Code Studio',
    icon: <Code2 size={18} aria-hidden="true" />,
    status: 'Implemented',
    description:
      'Path-validated workspace editor with TypeScript AST, JSON and YAML syntax checks plus human-reviewed patch proposals (not OS-sandboxed).'
  },
  {
    category: 'VERIFICATION',
    title: 'Remediation Validation',
    icon: <CheckCircle2 size={18} aria-hidden="true" />,
    status: 'Implemented',
    description:
      'Validates proposed unified diffs across 6 deterministic checks including hunk headers, target file alignment and operator polarity.'
  },
  {
    category: 'GOVERNANCE',
    title: 'Release Assurance',
    icon: <Scale size={18} aria-hidden="true" />,
    status: 'Implemented',
    description:
      'Enforces deterministic policy gates that override AI output when CI fails, keeping engineers in control of final release decisions.'
  },
  {
    category: 'PERSISTENCE',
    title: 'Evidence Archival',
    icon: <Database size={18} aria-hidden="true" />,
    status: 'Optional S3',
    description:
      'Persists analysis history in local SQLite WAL and optionally archives SHA-256-hashed JSON bundles to Amazon S3 with AES256 encryption (no WORM lock).'
  }
];

export const LandingFeatures: React.FC = () => {
  return (
    <section id="features" className="lp-section lp-section-ivory" aria-label="Features Grid">
      <div className="lp-container">
        <div className="lp-section-header">
          <div className="lp-eyebrow">02 // IMPLEMENTED CAPABILITIES</div>
          <h2 className="lp-section-title">Built for Evidence-Led Delivery Assurance</h2>
          <p className="lp-section-subtitle">
            Every capability listed below reflects implemented functionality in the Releascope monorepo, separate from planned roadmap items.
          </p>
        </div>

        {/* Featured 2-Column Editorial Bento */}
        <div className="lp-bento-featured">
          {FEATURED_CAPABILITIES.map((cap, idx) => (
            <motion.article
              key={cap.title}
              className="lp-card-featured"
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.3, delay: idx * 0.08, ease: 'easeOut' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                <span className="lp-mono" style={{ fontSize: 11, fontWeight: 700, color: 'var(--lp-accent)' }}>
                  {cap.category}
                </span>
                <span className="lp-badge lp-badge-teal">{cap.status}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
                <div className="lp-icon-box" style={{ marginBottom: 0 }}>{cap.icon}</div>
                <h3 className="lp-card-title" style={{ margin: 0 }}>{cap.title}</h3>
              </div>
              <p className="lp-card-text" style={{ marginBottom: 14 }}>{cap.description}</p>
              <div className="lp-ws-code-inset" style={{ padding: '10px 12px', fontSize: 11.5 }}>
                {cap.snippet}
              </div>
            </motion.article>
          ))}
        </div>

        {/* Secondary 3x2 Capability Grid */}
        <div className="lp-bento-grid">
          {CAPABILITIES.map((cap, idx) => (
            <motion.article
              key={cap.title}
              className="lp-card"
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.12 }}
              transition={{ duration: 0.28, delay: (idx % 3) * 0.06, ease: 'easeOut' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <span className="lp-mono" style={{ fontSize: 11, fontWeight: 700, color: 'var(--lp-text-muted)' }}>
                  {cap.category}
                </span>
                <span className="lp-badge lp-badge-teal">{cap.status}</span>
              </div>
              <div className="lp-icon-box">{cap.icon}</div>
              <h3 className="lp-card-title">{cap.title}</h3>
              <p className="lp-card-text">{cap.description}</p>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
};
