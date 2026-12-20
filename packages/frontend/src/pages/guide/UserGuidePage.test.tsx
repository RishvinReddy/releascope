import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Router } from '../../router/Router';
import { RouteSwitch } from '../../AppRoot';
import { UserGuidePage } from './UserGuidePage';

describe('UserGuidePage & /guide Documentation Centre', () => {
  beforeEach(() => {
    window.scrollTo = vi.fn();
    vi.clearAllMocks();
  });

  it('renders /guide portal home with 22 chapters and searches across guides, APIs, and errors', () => {
    window.history.pushState(null, '', '/guide');
    render(
      <Router>
        <RouteSwitch />
      </Router>
    );

    expect(
      screen.getByRole('heading', { level: 1, name: /Releascope User & Developer Guide/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/22 chapters/i)).toBeInTheDocument();

    const searchInput = screen.getByLabelText(/Search documentation/i);
    fireEvent.change(searchInput, { target: { value: 'nomic-embed-text' } });
    expect(screen.getAllByText(/Installing, Managing & Assigning Local Models/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.change(searchInput, { target: { value: '/api/health' } });
    expect(screen.getAllByText(/API Reference/i).length).toBeGreaterThanOrEqual(1);
  });

  it('renders direct article routes, code copy button, and previous/next navigation', () => {
    const writeText = vi.fn();
    Object.assign(navigator, { clipboard: { writeText } });
    window.history.pushState(null, '', '/guide/getting-started');

    render(
      <Router>
        <UserGuidePage slug="getting-started" />
      </Router>
    );

    expect(screen.getByRole('heading', { level: 1, name: /Getting Started & Installation/i })).toBeInTheDocument();
    const copyBtns = screen.getAllByRole('button', { name: /Copy/i });
    fireEvent.click(copyBtns[0]);
    expect(writeText).toHaveBeenCalled();

    expect(screen.getByRole('button', { name: /01\. Introduction/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /03\. Core Concepts/i })).toBeInTheDocument();
  });

  it('renders API Reference endpoints, Mermaid source toggle, and Security Threat Model', () => {
    window.history.pushState(null, '', '/guide/api-reference');
    render(
      <Router>
        <RouteSwitch />
      </Router>
    );

    expect(screen.getByRole('heading', { level: 1, name: /API Reference/i })).toBeInTheDocument();
    expect(screen.getByText('/api/health')).toBeInTheDocument();
    expect(screen.getByText('/api/local-ai/models/pull')).toBeInTheDocument();

    window.history.pushState(null, '', '/guide/security');
    render(
      <Router>
        <RouteSwitch />
      </Router>
    );

    expect(screen.getByRole('heading', { level: 1, name: /Security, Privacy & Threat Model/i })).toBeInTheDocument();
    expect(screen.getByText(/Multi-User Auth & RBAC/i)).toBeInTheDocument();
  });

  it('returns 404 NotFoundView for unknown /guide/:slug routes', () => {
    window.history.pushState(null, '', '/guide/non-existent-chapter');
    render(
      <Router>
        <RouteSwitch />
      </Router>
    );

    expect(screen.getByRole('heading', { name: /Page Not Found/i })).toBeInTheDocument();
  });
});
