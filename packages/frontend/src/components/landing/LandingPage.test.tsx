import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { LandingPageView } from './LandingPageView';
import { Router } from '../../router/Router';

describe('LandingPageView Component', () => {
  beforeEach(() => {
    window.history.pushState(null, '', '/');
    window.scrollTo = vi.fn();
    vi.clearAllMocks();
  });

  it('renders all core enterprise sections with accurate Releascope positioning', () => {
    render(
      <Router>
        <LandingPageView />
      </Router>
    );

    // 1. Navigation Header
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getAllByText('Releascope').length).toBeGreaterThanOrEqual(1);

    // 2. Hero Section
    expect(screen.getByRole('region', { name: /hero section/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: /See the evidence\.\s*Ship with confidence\./i })).toBeInTheDocument();
    expect(screen.getByText(/CONTROLLED SIMULATION/i)).toBeInTheDocument();
    expect(screen.queryByText('36')).not.toBeInTheDocument();

    // 3. Problem Section
    expect(screen.getByRole('region', { name: /the problem/i })).toBeInTheDocument();
    expect(screen.getByText(/Fragmented Delivery Evidence/i)).toBeInTheDocument();
    expect(screen.getByText(/Slow CI\/CD Failure Investigation/i)).toBeInTheDocument();
    expect(screen.getByText(/Unreliable Release Decisions/i)).toBeInTheDocument();

    // 4. Features Section
    expect(screen.getByRole('region', { name: /features grid/i })).toBeInTheDocument();
    expect(screen.getByText(/Repository Intelligence/i)).toBeInTheDocument();
    expect(screen.getByText(/Evidence Archival/i)).toBeInTheDocument();

    // 5. How It Works Pipeline
    expect(screen.getByRole('region', { name: /how it works pipeline/i })).toBeInTheDocument();
    expect(screen.getByText(/From Raw Git Diff to Deterministically Validated Remediation/i)).toBeInTheDocument();

    // 6. AI Intelligence Highlight
    expect(screen.getByRole('region', { name: /ai intelligence architecture/i })).toBeInTheDocument();
    expect(screen.getByText(/AI Assists Investigation\. Deterministic Analysis Establishes Evidence\./i)).toBeInTheDocument();

    // 7. Trust & Safety Section
    expect(screen.getByRole('region', { name: /trust and safety architecture/i })).toBeInTheDocument();
    expect(screen.getByText(/Evidence → AI Analysis → Engineer Decision/i)).toBeInTheDocument();

    // 8. Technical Architecture
    expect(screen.getByRole('region', { name: /technical architecture/i })).toBeInTheDocument();
    expect(screen.getAllByText(/Node\.js \+ Express/i).length).toBeGreaterThanOrEqual(1);

    // 8b. Product Team
    const teamRegion = screen.getByRole('region', { name: /product team/i });
    expect(teamRegion).toBeInTheDocument();
    expect(screen.getByText(/Built together\. Shipped together\./i)).toBeInTheDocument();
    expect(screen.getAllByText('Rishvin Reddy')).toHaveLength(1);
    expect(screen.getAllByText('Navari Yashwanth Reddy')).toHaveLength(1);
    expect(screen.getAllByText('Pocharam Gayathri')).toHaveLength(1);
    expect(screen.getAllByText('Guggilla Yogamruth Reddy')).toHaveLength(1);
    expect(screen.getByText('TEAM CODE: CBFR26')).toBeInTheDocument();
    expect(teamRegion.textContent).not.toMatch(/\b(leader|captain|founder|lead developer)\b/i);

    // 9. Technical Specifications
    expect(screen.getByRole('region', { name: /technical specifications/i })).toBeInTheDocument();
    expect(screen.getByText(/Comprehensive Technical Specifications/i)).toBeInTheDocument();

    // 10. Interactive Gallery Preview
    expect(screen.getByRole('region', { name: /application preview gallery/i })).toBeInTheDocument();
    expect(screen.getByText(/Sub-Zero Threshold Regression Detection & Policy Block/i)).toBeInTheDocument();

    // 11. Product Roadmap
    expect(screen.getByRole('region', { name: /product roadmap/i })).toBeInTheDocument();
    expect(screen.getByText(/Product Roadmap & Implementation Status/i)).toBeInTheDocument();

    // 12. Call to Action & Footer
    expect(screen.getByRole('region', { name: /call to action/i })).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(screen.getByText(/Deterministic safety invariants enforced/i)).toBeInTheDocument();
  }, 15000);

  it('switches preview gallery tabs interactively and separates Winter Relief from CRC32', () => {
    render(
      <Router>
        <LandingPageView />
      </Router>
    );

    expect(screen.getByText(/Sub-Zero Threshold Regression Detection & Policy Block/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /CRC32 Regression/i }));
    expect(screen.getByText(/Historical CRC32 Defect Grounding & Directional Diff/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Multi-Branch Monitoring/i }));
    expect(screen.getByText(/Branch Discovery, ETag Caching & Deletion Guard/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Code Studio/i }));
    expect(screen.getByText(/In-Browser File Inspection, AST Validation & Patch Review/i)).toBeInTheDocument();
  });

  it('switches 7-stage pipeline and technical specification tabs interactively', () => {
    render(
      <Router>
        <LandingPageView />
      </Router>
    );

    fireEvent.click(screen.getByRole('tab', { name: /Release-Readiness Evaluation/i }));
    expect(screen.getByText(/Stage 7 of 7/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Integrations/i }));
    expect(screen.getByText(/Mock-tested \(7 unit\/API tests\)/i)).toBeInTheDocument();
  });

  it('filters roadmap milestones and toggles mobile navigation', () => {
    render(
      <Router>
        <LandingPageView />
      </Router>
    );

    const mobileToggle = screen.getByRole('button', { name: /Open navigation menu/i });
    fireEvent.click(mobileToggle);
    expect(mobileToggle).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Planned' }));
    expect(screen.getByText(/Multi-User Authentication & Workspace Isolation/i)).toBeInTheDocument();
    expect(screen.queryByText(/Deterministic 47-Rule Analyzer & Log Redaction/i)).not.toBeInTheDocument();
  });

  it('navigates to /app when Open Releascope CTA is clicked', () => {
    render(
      <Router>
        <LandingPageView />
      </Router>
    );

    const ctaButtons = screen.getAllByRole('button', { name: /Explore Releascope/i });
    expect(ctaButtons.length).toBeGreaterThanOrEqual(1);
    fireEvent.click(ctaButtons[0]);
    expect(window.location.pathname).toBe('/app');
  });

  it('renders layered Winter Atmosphere as aria-hidden and skips cursor trail under prefers-reduced-motion', () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion'),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn()
    }));

    const { container } = render(
      <Router>
        <LandingPageView />
      </Router>
    );

    expect(container.querySelector('.lp-aurora-layer')).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelectorAll('.lp-snow-layer').length).toBe(3);
    expect(container.querySelectorAll('.lp-winter-divider, .lp-winter-drift-divider').length).toBe(6);

    fireEvent.pointerMove(window, { clientX: 120, clientY: 120 });
    expect(container.querySelector('.lp-cursor-trail-layer')).toBeNull();
  });
});
