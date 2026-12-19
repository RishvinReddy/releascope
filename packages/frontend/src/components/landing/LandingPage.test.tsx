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

  it('renders all 11 core sections of the product landing page', () => {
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
    expect(screen.getByText(/Deterministic Policy Gates Meet Local AI Code Intelligence/i)).toBeInTheDocument();
    expect(screen.getByText(/Controlled CRC32 regression on PR #1/i)).toBeInTheDocument();

    // 3. Problem Section
    expect(screen.getByRole('region', { name: /the problem/i })).toBeInTheDocument();
    expect(screen.getByText(/Silent Regressions Buried in CI Logs/i)).toBeInTheDocument();
    expect(screen.getByText(/Proprietary Code Leaked to Cloud AI/i)).toBeInTheDocument();

    // 4. Features Section
    expect(screen.getByRole('region', { name: /features grid/i })).toBeInTheDocument();
    expect(screen.getAllByText(/Local Qwen2.5-Coder Inference/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Hard Deterministic Policy Gate/i).length).toBeGreaterThanOrEqual(1);
    // Verify Phase 13.1 active baseline and Phase 13.2 roadmap items
    expect(screen.getByText(/Active Baseline • Phase 13.1/i)).toBeInTheDocument();
    expect(screen.getByText(/Coming Soon • Phase 13.2/i)).toBeInTheDocument();

    // 5. How It Works Pipeline
    expect(screen.getByRole('region', { name: /how it works pipeline/i })).toBeInTheDocument();
    expect(screen.getByText(/From Raw Git Diff to Deterministically Validated Remediation/i)).toBeInTheDocument();
    expect(screen.getByText(/Commit & Diff Ingestion/i)).toBeInTheDocument();
    expect(screen.getByText(/Deterministic 47-Rule Pattern Engine/i)).toBeInTheDocument();

    // 6. AI Intelligence Highlight
    expect(screen.getByRole('region', { name: /ai intelligence architecture/i })).toBeInTheDocument();
    expect(screen.getByText(/Local Qwen2.5-Coder: Fast, Grounded & Private Local Inference/i)).toBeInTheDocument();
    expect(screen.getAllByText(/PRIVATE LOCAL AI INFERENCE/i).length).toBeGreaterThanOrEqual(1);

    // 7. Trust & Safety Section
    expect(screen.getByRole('region', { name: /trust and safety architecture/i })).toBeInTheDocument();
    expect(screen.getAllByText(/1. Qwen Proposes/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/2. Deterministic/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/3. Human Approves/i).length).toBeGreaterThanOrEqual(1);

    // 8. Technical Architecture
    expect(screen.getByRole('region', { name: /technical architecture/i })).toBeInTheDocument();
    expect(screen.getByText(/Engineered for Isolation, Determinism, and Speed/i)).toBeInTheDocument();
    expect(screen.getByText('Qwen2.5-Coder:3B')).toBeInTheDocument();

    // 9. Technical Specifications
    expect(screen.getByRole('region', { name: /technical specifications/i })).toBeInTheDocument();
    expect(screen.getByText(/Comprehensive Technical Specifications/i)).toBeInTheDocument();

    // 10. Interactive Gallery Preview
    expect(screen.getByRole('region', { name: /application preview gallery/i })).toBeInTheDocument();
    expect(screen.getByText(/Controlled CRC32 Defect Grounding & Policy Gate/i)).toBeInTheDocument();

    // 11. Product Roadmap & Ledger
    expect(screen.getByRole('region', { name: /product roadmap/i })).toBeInTheDocument();
    expect(screen.getByText(/Product Roadmap & Baseline Ledger/i)).toBeInTheDocument();

    // 12. Call to Action
    expect(screen.getByRole('region', { name: /call to action/i })).toBeInTheDocument();
    expect(screen.getByText(/Ready to Eliminate Deployment Blind Spots\?/i)).toBeInTheDocument();

    // 13. Footer
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(screen.getByText(/Deterministic safety invariants enforced/i)).toBeInTheDocument();
  }, 15000);

  it('switches preview gallery tabs interactively', () => {
    render(
      <Router>
        <LandingPageView />
      </Router>
    );

    // Initial AI tab is active
    expect(screen.getByText(/Controlled CRC32 Defect Grounding & Policy Gate/i)).toBeInTheDocument();

    // Switch to Monitoring tab
    const monitoringTab = screen.getByRole('tab', { name: /Live CI\/CD Monitoring/i });
    fireEvent.click(monitoringTab);
    expect(screen.getByText(/Real-Time Pipeline Telemetry & Branch Tracking/i)).toBeInTheDocument();
    expect(screen.getByText(/Telemetry WebSocket Active/i)).toBeInTheDocument();

    // Switch to Overview tab
    const overviewTab = screen.getByRole('tab', { name: /Deployment Readiness Overview/i });
    fireEvent.click(overviewTab);
    expect(screen.getByText(/Health Scoring & Deployment Velocity Metrics/i)).toBeInTheDocument();
    expect(screen.getByText(/OVERALL HEALTH SCORE/i)).toBeInTheDocument();

    // Switch to Explorer tab
    const explorerTab = screen.getByRole('tab', { name: /Audit Explorer & History/i });
    fireEvent.click(explorerTab);
    expect(screen.getByText(/Historical Audit Trail & Telemetry Explorer/i)).toBeInTheDocument();

    // Switch to Multi-Branch Controls tab
    const branchesTab = screen.getByRole('tab', { name: /Multi-Branch Controls/i });
    fireEvent.click(branchesTab);
    expect(screen.getByText(/4 branches discovered \(500 cap\)/i)).toBeInTheDocument();
    expect(screen.getByText(/1 deleted \(preserved\)/i)).toBeInTheDocument();
  });

  it('navigates to /app when primary CTA is clicked', () => {
    render(
      <Router>
        <LandingPageView />
      </Router>
    );

    const ctaButtons = screen.getAllByRole('button', { name: /Launch Releascope Console/i });
    expect(ctaButtons.length).toBeGreaterThanOrEqual(1);
    fireEvent.click(ctaButtons[0]);
    expect(window.location.pathname).toBe('/app');
  });

  it('renders verified platform specifications in hero section', () => {
    render(
      <Router>
        <LandingPageView />
      </Router>
    );

    const metricsRegion = screen.getByLabelText(/verified system specifications/i);
    expect(metricsRegion).toBeInTheDocument();
    expect(screen.getByText('36')).toBeInTheDocument();
    expect(screen.getByText('30s')).toBeInTheDocument();
    expect(screen.getByText('47')).toBeInTheDocument();
    expect(screen.getByText('Local')).toBeInTheDocument();
  });

  it('switches technical specification tabs interactively', () => {
    render(
      <Router>
        <LandingPageView />
      </Router>
    );

    // Initial tab is AI Inference Engine
    expect(screen.getByText(/Qwen2.5-Coder:3B-Instruct/i)).toBeInTheDocument();

    // Switch to Database & Persistence
    const dbTab = screen.getByRole('tab', { name: /Database & Persistence/i });
    fireEvent.click(dbTab);
    expect(screen.getByText(/Better-SQLite3 with Write-Ahead Logging/i)).toBeInTheDocument();
    expect(screen.getByText(/branch_observations table preserves historical/i)).toBeInTheDocument();

    // Switch to Safety, Policy & Queue
    const safetyTab = screen.getByRole('tab', { name: /Safety, Policy & Queue/i });
    fireEvent.click(safetyTab);
    expect(screen.getAllByText(/SKIPPED_QUEUE_FULL/i).length).toBeGreaterThanOrEqual(1);

    // Switch to System Requirements
    const sysTab = screen.getByRole('tab', { name: /System Requirements/i });
    fireEvent.click(sysTab);
    expect(screen.getByText(/Node\.js runtime: use a currently supported LTS release/i)).toBeInTheDocument();
  });

  it('filters roadmap milestones interactively', () => {
    render(
      <Router>
        <LandingPageView />
      </Router>
    );

    // Initially all milestones rendered
    expect(screen.getByText(/Ground-Truth Presentation & Controlled Defect Verification/i)).toBeInTheDocument();
    expect(screen.getByText(/Multi-Branch Monitoring & Discovery Controls/i)).toBeInTheDocument();
    expect(screen.getByText(/Pull Request Intelligence & Review Corroboration/i)).toBeInTheDocument();
    expect(screen.getByText(/Dependency Change Analysis & CVE Auditing/i)).toBeInTheDocument();

    // Filter to Active & Frozen Baselines
    const frozenBtn = screen.getByRole('button', { name: /Active & Frozen Baselines/i });
    fireEvent.click(frozenBtn);
    expect(screen.getByText(/Multi-Branch Monitoring & Discovery Controls/i)).toBeInTheDocument();
    expect(screen.queryByText(/Pull Request Intelligence & Review Corroboration/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Dependency Change Analysis & CVE Auditing/i)).not.toBeInTheDocument();

    // Filter to Planned Capabilities
    const plannedBtn = screen.getByRole('button', { name: /Planned Capabilities/i });
    fireEvent.click(plannedBtn);
    expect(screen.getByText(/Pull Request Intelligence & Review Corroboration/i)).toBeInTheDocument();
    expect(screen.getByText(/Dependency Change Analysis & CVE Auditing/i)).toBeInTheDocument();
    expect(screen.queryByText(/Multi-Branch Monitoring & Discovery Controls/i)).not.toBeInTheDocument();
  });
});
