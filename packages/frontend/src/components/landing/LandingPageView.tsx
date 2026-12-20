import React, { useEffect, useState } from 'react';
import { motion, useScroll, useSpring } from 'framer-motion';
import { ArrowUp } from 'lucide-react';
import './landing.css';
import { LandingNavbar } from './LandingNavbar';
import { LandingHero } from './LandingHero';
import { LandingProblem } from './LandingProblem';
import { LandingFeatures } from './LandingFeatures';
import { LandingHowItWorks } from './LandingHowItWorks';
import { LandingAiIntelligence } from './LandingAiIntelligence';
import { LandingTrustSafety } from './LandingTrustSafety';
import { LandingArchitecture } from './LandingArchitecture';
import { LandingTeam } from './LandingTeam';
import { LandingTechSpecs } from './LandingTechSpecs';
import { LandingPreviewGallery } from './LandingPreviewGallery';
import { LandingRoadmap } from './LandingRoadmap';
import { LandingGitHubGuide } from './LandingGitHubGuide';
import { LandingCta } from './LandingCta';
import { LandingFooter } from './LandingFooter';

export const LandingPageView: React.FC = () => {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 180, damping: 28, restDelta: 0.001 });
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    // Scroll to top upon landing view mount
    window.scrollTo(0, 0);
    const onScroll = () => setShowTop(window.scrollY > 480);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="landing-page-root">
      <motion.div className="lp-scroll-progress" style={{ scaleX }} aria-hidden="true" />
      {/* 1. Sticky Navigation Header */}
      <LandingNavbar />

      <main id="main-content">
        {/* 2. Hero Section with Simulated Terminal Console */}
        <LandingHero />

        {/* 3. The Problem Section */}
        <LandingProblem />

        {/* 4. Features Grid (Active vs Upcoming) */}
        <LandingFeatures />

        {/* 5. How It Works (7-Step Pipeline) */}
        <LandingHowItWorks />

        {/* 6. AI Intelligence Highlight (Local Qwen2.5-Coder Privacy) */}
        <LandingAiIntelligence />

        {/* 7. Trust & Safety (Tripartite Formula & Hard Gate) */}
        <LandingTrustSafety />

        {/* 8. Full Stack Technical Architecture */}
        <LandingArchitecture />

        {/* 8b. Product Team */}
        <LandingTeam />

        {/* 9. Comprehensive Technical Specifications */}
        <LandingTechSpecs />

        {/* 10. Interactive Application Preview Gallery */}
        <LandingPreviewGallery />

        {/* 11. Product Roadmap & Baseline Ledger */}
        <LandingRoadmap />

        {/* 11b. GitHub Integration Onboarding Guide */}
        <LandingGitHubGuide />

        {/* 12. Call to Action */}
        <LandingCta />
      </main>

      {/* 11. Footer */}
      <LandingFooter />

      {showTop && (
        <button
          type="button"
          className="lp-back-to-top"
          aria-label="Back to top"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        >
          <ArrowUp size={13} aria-hidden="true" />
          <span>TOP</span>
        </button>
      )}
    </div>
  );
};

