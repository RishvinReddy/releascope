import React from 'react';
import { motion } from 'framer-motion';
import { FileWarning, Clock, ShieldOff } from 'lucide-react';

const PROBLEMS = [
  {
    id: 'A',
    title: 'Fragmented Delivery Evidence',
    icon: <FileWarning size={20} aria-hidden="true" />,
    summary:
      'CI runner logs, commit diffs, branch histories and remediation notes live in disconnected tabs without a single auditable trail.',
    consequence: 'Engineers lose context switching between GitHub Actions logs, diffs and local editors.'
  },
  {
    id: 'B',
    title: 'Slow CI/CD Failure Investigation',
    icon: <Clock size={20} aria-hidden="true" />,
    summary:
      'Thousands of lines of noisy runner output obscure the exact assertion, compiler error or configuration fault that broke the build.',
    consequence: 'Mean time to diagnosis climbs while teams manually grep raw logs and guess root causes.'
  },
  {
    id: 'C',
    title: 'Unreliable Release Decisions',
    icon: <ShieldOff size={20} aria-hidden="true" />,
    summary:
      'Unbounded LLM bots hallucinate diff polarity or approve changes without checking deterministic test and policy ground truth.',
    consequence: 'Broken or unverified code reaches release branches without a clear human-controlled gate.'
  }
];

export const LandingProblem: React.FC = () => {
  return (
    <section id="problem" className="lp-section lp-section-white" aria-label="The Problem">
      <div className="lp-container">
        <div className="lp-section-header">
          <div className="lp-eyebrow">01 // THE PROBLEM</div>
          <h2 className="lp-section-title">Why CI/CD Failures Still Stall Releases</h2>
          <p className="lp-section-subtitle">
            Modern pipelines emit massive telemetry, yet teams still lack deterministic clarity before shipping.
          </p>
        </div>

        <div className="lp-grid-3">
          {PROBLEMS.map((item, idx) => (
            <motion.article
              key={item.id}
              className="lp-card lp-card-problem"
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.3, delay: idx * 0.08, ease: 'easeOut' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <div className="lp-icon-box" style={{ marginBottom: 0 }}>{item.icon}</div>
                <span className="lp-badge lp-badge-neutral">PROBLEM {item.id}</span>
              </div>
              <h3 className="lp-card-title">{item.title}</h3>
              <p className="lp-card-text">{item.summary}</p>
              <div className="lp-consequence-box">
                <strong>Technical Consequence:</strong> {item.consequence}
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
};
