import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, ShieldCheck, Layers, BookOpen, Cpu, Database, Lock } from 'lucide-react';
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
        {/* Editorial Masthead Bar */}
        <motion.div
          className="lp-hero-masthead"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: 'easeOut' }}
        >
          <span>RELEASCOPE · RELEASE ASSURANCE</span>
          <span className="lp-hero-masthead-center">AI ASSISTS · EVIDENCE VALIDATES · ENGINEERS DECIDE</span>
          <span>SQLITE WAL · LOCAL OLLAMA · GITHUB ACTIONS</span>
        </motion.div>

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
            <button
              type="button"
              className="lp-btn-secondary"
              onClick={() => navigate('/journal')}
            >
              <BookOpen size={15} aria-hidden="true" />
              <span>Journal</span>
            </button>
          </div>
        </motion.div>

        {/* Verified Architecture Pillars Strip */}
        <motion.div
          className="lp-hero-pillars"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, delay: 0.08, ease: 'easeOut' }}
        >
          <div className="lp-hero-pillar">
            <div className="lp-hero-pillar-top">
              <ShieldCheck size={14} color="#0F9F8A" aria-hidden="true" />
              <span>47 DETERMINISTIC RULES</span>
            </div>
            <p>Line-numbered CI log correlation with secret redaction</p>
          </div>
          <div className="lp-hero-pillar">
            <div className="lp-hero-pillar-top">
              <Cpu size={14} color="#2563EB" aria-hidden="true" />
              <span>LOCAL QWEN2.5-CODER</span>
            </div>
            <p>Directional diff grounding via Ollama with zero cloud LLM egress</p>
          </div>
          <div className="lp-hero-pillar">
            <div className="lp-hero-pillar-top">
              <Database size={14} color="#172033" aria-hidden="true" />
              <span>SQLITE WAL + OPTIONAL S3</span>
            </div>
            <p>Local persistence with optional SHA-256 + SSE-S3 archival</p>
          </div>
          <div className="lp-hero-pillar">
            <div className="lp-hero-pillar-top">
              <Lock size={14} color="#0F9F8A" aria-hidden="true" />
              <span>DETERMINISTIC POLICY GATE</span>
            </div>
            <p>Verified CI failures override optimistic LLM assessments</p>
          </div>
        </motion.div>

        <InvestigationConsole />
      </div>
    </section>
  );
};
