import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, ExternalLink } from 'lucide-react';
import { useRouter } from '../../router/Router';
import { SnowyMountainRange, SnowmanFamily } from './winter/WinterWonderlandKit';
import { WinterPineClusterSvg } from './winter/WinterSceneElements';

export const LandingCta: React.FC = () => {
  const { navigate } = useRouter();

  return (
    <section className="lp-section lp-section-ivory lp-cta-wonderland" aria-label="Call to Action">
      <SnowyMountainRange className="lp-cta-mountains" />
      <div className="lp-container" style={{ position: 'relative', zIndex: 2 }}>
        <motion.div
          className="lp-card lp-cta-arctic lp-magnetic-frost"
          onPointerMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
            e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
          }}
          style={{ textAlign: 'center', padding: '56px 32px', maxWidth: 880, margin: '0 auto' }}
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.32, ease: 'easeOut' }}
        >
          <div className="lp-eyebrow">WINTER HACKS 2026 · ARCTIC EDITION</div>
          <h2 className="lp-section-title">Better release decisions begin with better evidence.</h2>
          <p className="lp-section-subtitle" style={{ maxWidth: 620, margin: '0 auto 30px' }}>
            Bring your CI/CD diagnostics, code-change context and release assurance workflow into one engineering-focused workspace.
          </p>
          <div className="lp-hero-ctas">
            <button
              type="button"
              className="lp-btn-primary lp-ice-shimmer"
              onClick={() => navigate('/app')}
              aria-label="Launch Releascope"
            >
              <span>Launch Releascope</span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="lp-btn-secondary"
              onClick={() => navigate('/guide')}
            >
              <span>Read User Guide</span>
              <ArrowRight size={14} aria-hidden="true" />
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
        <div className="lp-cta-finale-row" aria-hidden="true">
          <WinterPineClusterSvg className="lp-cta-pines" />
          <SnowmanFamily />
          <WinterPineClusterSvg className="lp-cta-pines" />
        </div>
      </div>
    </section>
  );
};
