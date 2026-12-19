import React, { useEffect } from 'react';
import './landing.css';
import { LandingNavbar } from './LandingNavbar';
import { LandingHero } from './LandingHero';
import { LandingProblem } from './LandingProblem';
import { LandingFeatures } from './LandingFeatures';
import { LandingHowItWorks } from './LandingHowItWorks';
import { LandingAiIntelligence } from './LandingAiIntelligence';
import { LandingTrustSafety } from './LandingTrustSafety';
import { LandingArchitecture } from './LandingArchitecture';
import { LandingTechSpecs } from './LandingTechSpecs';
import { LandingPreviewGallery } from './LandingPreviewGallery';
import { LandingRoadmap } from './LandingRoadmap';
import { LandingCta } from './LandingCta';
import { LandingFooter } from './LandingFooter';

export const LandingPageView: React.FC = () => {
  useEffect(() => {
    // Scroll to top upon landing view mount
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="landing-page-root">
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

        {/* 9. Comprehensive Technical Specifications */}
        <LandingTechSpecs />

        {/* 10. Interactive Application Preview Gallery */}
        <LandingPreviewGallery />

        {/* 11. Product Roadmap & Baseline Ledger */}
        <LandingRoadmap />

        {/* 12. Call to Action */}
        <LandingCta />
      </main>

      {/* 11. Footer */}
      <LandingFooter />
    </div>
  );
};

