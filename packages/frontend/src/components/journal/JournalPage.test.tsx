import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Router } from '../../router/Router';
import { AppRoot } from '../../AppRoot';
import { JournalPage } from './JournalPage';
import { LinkedInEmbed } from './LinkedInEmbed';
import { Sidebar } from '../layout/Sidebar';
import { FEATURED_LINKEDIN_EMBED_URL } from './journal.data';

describe('JournalPage & LinkedInEmbed', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.history.pushState({}, '', '/');
  });

  it('renders JournalPage directly at /journal route via AppRoot', () => {
    window.history.pushState({}, '', '/journal');
    render(<AppRoot />);

    expect(screen.getByRole('heading', { name: /Ideas, engineering & progress\./i })).toBeInTheDocument();
    const iframe = screen.getByTitle('Featured Releascope LinkedIn publication');
    expect(iframe).toHaveAttribute('src', FEATURED_LINKEDIN_EMBED_URL);
    expect(iframe).toHaveAttribute('loading', 'lazy');
  });

  it('filters publications by category, renders empty state, and resets filter', () => {
    render(
      <Router>
        <JournalPage />
      </Router>
    );

    expect(screen.getAllByText('Featured LinkedIn publication').length).toBeGreaterThanOrEqual(2);

    fireEvent.click(screen.getByRole('button', { name: /^Engineering$/i }));
    expect(screen.getByText(/No publications in Engineering yet/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Show All Publications/i }));
    expect(screen.queryByText(/No publications in Engineering yet/i)).not.toBeInTheDocument();
  });

  it('displays graceful fallback when LinkedIn embed fails or URL is not an allowed LinkedIn embed', () => {
    render(
      <LinkedInEmbed
        embedUrl={FEATURED_LINKEDIN_EMBED_URL}
        sourceUrl={FEATURED_LINKEDIN_EMBED_URL}
      />
    );

    expect(screen.getByTitle('Featured Releascope LinkedIn publication')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Having trouble viewing\? Open fallback/i }));

    expect(screen.getByText(/LinkedIn could not load this publication in the embedded viewer\./i)).toBeInTheDocument();
    const link = screen.getByRole('link', { name: /View original post on LinkedIn/i });
    expect(link).toHaveAttribute('href', FEATURED_LINKEDIN_EMBED_URL);
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('rejects non-LinkedIn embed URLs and renders fallback immediately', () => {
    render(
      <LinkedInEmbed
        embedUrl="https://evil.example.com/embed"
        sourceUrl={FEATURED_LINKEDIN_EMBED_URL}
      />
    );

    expect(screen.queryByTitle('Featured Releascope LinkedIn publication')).not.toBeInTheDocument();
    expect(screen.getByText(/LinkedIn could not load this publication in the embedded viewer\./i)).toBeInTheDocument();
  });

  it('navigates to /journal from Sidebar Journal & Publications button', () => {
    render(
      <Router>
        <Sidebar activeTab="overview" onSelectTab={() => {}} />
      </Router>
    );

    fireEvent.click(screen.getByRole('button', { name: /Journal & Publications/i }));
    expect(window.location.pathname).toBe('/journal');
  });
});
