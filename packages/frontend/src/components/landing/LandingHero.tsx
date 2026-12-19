import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, ShieldCheck, Layers } from 'lucide-react';
import { useRouter } from '../../router/Router';
import { InvestigationConsole } from './investigation/InvestigationConsole';

export const LandingHero: React.FC = () => {
  const { navigate } = useRouter();

  const scrollToWorkflow = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const el = document.getElementById('how-it-works');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section className="lp-hero-section" aria-label="Hero Section">
      <div className="lp-container">
        <motion.div
          className="lp-hero-header"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
        >
          <div className="lp-eyebrow">
            <ShieldCheck size={13} aria-hidden="true" />
            <span>SOFTWARE DELIVERY INTELLIGENCE / RELEASE ASSURANCE</span>
          </div>

          <h1 className="lp-hero-headline">
            See the evidence.<br />
            <em>Ship with confidence.</em>
          </h1>

          <p className="lp-hero-subtitle">
            Releascope connects CI/CD diagnostics, deterministic failure analysis and local AI-assisted code intelligence to help engineering teams understand release risks before they ship.
          </p>

          <div className="lp-hero-ctas">
            <button
              type="button"
              className="lp-btn-primary"
              onClick={() => navigate('/app')}
              aria-label="Explore Releascope"
            >
              <span>Explore Releascope</span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
            <a
              href="#how-it-works"
              className="lp-btn-secondary"
              onClick={scrollToWorkflow}
            >
              <Layers size={15} aria-hidden="true" />
              <span>Explore the workflow</span>
            </a>
          </div>
        </motion.div>

        <InvestigationConsole />
      </div>
    </section>
  );
};
