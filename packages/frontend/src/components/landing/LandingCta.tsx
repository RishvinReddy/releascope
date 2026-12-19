import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, ExternalLink } from 'lucide-react';
import { useRouter } from '../../router/Router';

export const LandingCta: React.FC = () => {
  const { navigate } = useRouter();

  return (
    <section className="lp-section lp-section-ivory" aria-label="Call to Action">
      <div className="lp-container">
        <motion.div
          className="lp-card"
          style={{ textAlign: 'center', padding: '56px 32px', maxWidth: 880, margin: '0 auto' }}
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.32, ease: 'easeOut' }}
        >
          <div className="lp-eyebrow">RELEASE ASSURANCE WORKSPACE</div>
          <h2 className="lp-section-title">Better release decisions begin with better evidence.</h2>
          <p className="lp-section-subtitle" style={{ maxWidth: 620, margin: '0 auto 30px' }}>
            Bring your CI/CD diagnostics, code-change context and release assurance workflow into one engineering-focused workspace.
          </p>
          <div className="lp-hero-ctas">
            <button
              type="button"
              className="lp-btn-primary"
              onClick={() => navigate('/app')}
              aria-label="Launch Releascope"
            >
              <span>Launch Releascope</span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
            <a
              href="https://github.com/RishvinReddy/releascope"
              target="_blank"
              rel="noopener noreferrer"
              className="lp-btn-secondary"
            >
              <span>View Source on GitHub</span>
              <ExternalLink size={14} aria-hidden="true" />
            </a>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
