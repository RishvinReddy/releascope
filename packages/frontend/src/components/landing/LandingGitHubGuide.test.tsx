import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Router } from '../../router/Router';
import { LandingGitHubGuide } from './LandingGitHubGuide';

describe('LandingGitHubGuide', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.history.pushState({}, '', '/');
  });

  it('renders 5-step GitHub onboarding guide with safe external links and no public token input', () => {
    render(
      <Router>
        <LandingGitHubGuide />
      </Router>
    );

    expect(
      screen.getByRole('heading', { name: /Connect your GitHub\. Take control of your releases\./i })
    ).toBeInTheDocument();
    expect(screen.getByText(/01 — Generate a GitHub token/i)).toBeInTheDocument();
    expect(screen.getByText(/05 — Verify your connection/i)).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();

    const tokenLink = screen.getByRole('link', { name: /Open GitHub token settings/i });
    expect(tokenLink).toHaveAttribute('href', 'https://github.com/settings/personal-access-tokens');
    expect(tokenLink).toHaveAttribute('rel', 'noopener noreferrer');

    const docsLink = screen.getByRole('link', { name: /Official GitHub PAT documentation/i });
    expect(docsLink).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('copies placeholder .env snippet, toggles troubleshooting items, and navigates to /app/settings', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    render(
      <Router>
        <LandingGitHubGuide />
      </Router>
    );

    // Step tab switching
    fireEvent.click(screen.getByRole('tab', { name: /STEP 03/i }));
    expect(screen.getByRole('tab', { name: /STEP 03/i })).toHaveAttribute('aria-selected', 'true');

    // Copy .env
    fireEvent.click(screen.getByRole('button', { name: /Copy \.env/i }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(1);
    });
    expect(writeText.mock.calls[0][0]).toContain('GITHUB_TOKEN=your_github_fine_grained_pat_here');

    // Troubleshooting accordion
    fireEvent.click(screen.getByRole('button', { name: /INSUFFICIENT_PERMISSIONS/i }));
    expect(screen.getByText(/Organization policies may also restrict fine-grained PAT access/i)).toBeInTheDocument();

    // Connect GitHub CTA -> /app/settings
    fireEvent.click(screen.getByRole('button', { name: /Connect GitHub/i }));
    expect(window.location.pathname).toBe('/app/settings');
  });
});
