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
import { WinterCursorTrail } from './winter/WinterCursorTrail';
import { WinterPageSnow } from './winter/WinterAtmosphere';
import { WinterSectionDivider } from './winter/WinterSectionDivider';
import { FrostReveal } from './winter/FrostReveal';
import { WinterShowcaseBand } from './winter/WinterSceneElements';
import { SnowfallIntensityController } from './winter/WinterWeatherControl';
import { useWinterMotion } from './winter/hooks/useWinterMotion';
import type { SnowfallIntensity } from './winter/config/winterTokens';
import { applyRouteSeo } from '../../seo/seoUtils';
import { getKeywordsForCluster } from '../../seo/keywords';
import { buildLandingStructuredData, getCanonicalUrl } from '../../seo/structuredData';
import { buildTeamDirectoryStructuredData } from '../../seo/identities';
import { useRouter } from '../../router/Router';

export const LandingPageView: React.FC = () => {
  const { path } = useRouter();
  const cleanPath = path.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 180, damping: 28, restDelta: 0.001 });
  const [showTop, setShowTop] = useState(false);
  const [snowIntensity, setSnowIntensity] = useState<SnowfallIntensity>('gentle');
  const { reducedMotion } = useWinterMotion();

  useEffect(() => {
    if (cleanPath === '/team') {
      document.getElementById('team')?.scrollIntoView({ behavior: 'smooth' });
      applyRouteSeo({
        title: 'Build Bros — Releascope Engineering Team | Winter Hacks 2026',
        description:
          'Meet Build Bros (CBFR26): Rishvin Reddy, Navari Yashwanth Reddy, Pocharam Gayathri, and Guggilla Yogamruth Reddy building Releascope for Winter Hacks 2026.',
        path: '/team',
        keywords: [
          'Build Bros',
          'Build Bros Releascope',
          'Releascope engineering team',
          'Winter Hacks 2026 team',
          'Bharat Builds Tour'
        ],
        jsonLd: buildTeamDirectoryStructuredData(getCanonicalUrl('/team'))
      });
    } else {
      window.scrollTo(0, 0);
      applyRouteSeo({
        title: 'Releascope — See the evidence. Ship with confidence.',
        description:
          'Explainable CI/CD deployment failure diagnostics, directional code intelligence, GitHub Actions monitoring, and local Ollama AI investigation.',
        path: '/',
        googleSiteVerification: 'gqSeJRumXVEo6URkxbldpICOXZ9OBRZ3gs-B-9Wu-4k',
        keywords: getKeywordsForCluster([
          'brand-and-core',
          'github-cicd',
          'deterministic-diagnostics',
          'local-ai-devops'
        ]),
        jsonLd: buildLandingStructuredData(getCanonicalUrl('/'))
      });
    }
    const onScroll = () => setShowTop(window.scrollY > 480);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [cleanPath]);

  return (
    <div className={`landing-page-root lp-snow-${snowIntensity}`}>
      <WinterPageSnow />
      <WinterCursorTrail />
      <div className="lp-weather-float">
        <SnowfallIntensityController
          intensity={snowIntensity}
          onChange={setSnowIntensity}
          disabled={reducedMotion}
        />
      </div>
      <motion.div className="lp-scroll-progress" style={{ scaleX }} aria-hidden="true" />
      {/* 1. Sticky Navigation Header */}
      <LandingNavbar />

      <main id="main-content">
        {/* 2. Hero Section with Simulated Terminal Console */}
        <LandingHero />

        {/* 3. The Problem Section */}
        <FrostReveal>
          <LandingProblem />
        </FrostReveal>

        <WinterSectionDivider variant="drift" />

        {/* 4. Features Grid (Active vs Upcoming) */}
        <FrostReveal>
          <LandingFeatures />
        </FrostReveal>

        <WinterSectionDivider variant="crystal" />

        {/* 5. How It Works (7-Step Pipeline) */}
        <FrostReveal>
          <LandingHowItWorks />
        </FrostReveal>

        {/* 6. AI Intelligence Highlight (Local Qwen2.5-Coder Privacy) */}
        <FrostReveal>
          <LandingAiIntelligence />
        </FrostReveal>

        <WinterSectionDivider variant="drift" />

        {/* 7. Trust & Safety Section */}
        <FrostReveal>
          <LandingTrustSafety />
        </FrostReveal>

        {/* 8. Full Stack Technical Architecture */}
        <FrostReveal>
          <LandingArchitecture />
        </FrostReveal>

        <WinterSectionDivider variant="crystal" />

        {/* 8b. Product Team */}
        <FrostReveal>
          <LandingTeam />
        </FrostReveal>

        {/* 9. Comprehensive Technical Specifications */}
        <FrostReveal>
          <LandingTechSpecs />
        </FrostReveal>

        <WinterSectionDivider variant="drift" />

        {/* 10. Interactive Application Preview Gallery */}
        <FrostReveal>
          <LandingPreviewGallery />
        </FrostReveal>

        {/* 11. Product Roadmap & Baseline Ledger */}
        <FrostReveal>
          <LandingRoadmap />
        </FrostReveal>

        <WinterSectionDivider variant="crystal" />

        {/* 11b. GitHub Integration Onboarding Guide */}
        <FrostReveal>
          <LandingGitHubGuide />
        </FrostReveal>

        <WinterShowcaseBand />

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

