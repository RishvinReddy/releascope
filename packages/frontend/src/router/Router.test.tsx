import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { Router, useRouter } from './Router';
import { RouteSwitch } from '../AppRoot';

const RouterProbe: React.FC = () => {
  const { path, navigate } = useRouter();

  return (
    <div>
      <div data-testid="current-path">{path}</div>
      <button type="button" onClick={() => navigate('/app/monitoring')}>
        Go Monitoring
      </button>
      <button type="button" onClick={() => navigate('/unknown-route-123')}>
        Go 404
      </button>
      <button type="button" onClick={() => navigate('/')}>
        Go Home
      </button>
    </div>
  );
};

describe('Router & RouteSwitch', () => {
  beforeEach(() => {
    window.history.pushState(null, '', '/');
    window.scrollTo = vi.fn();
  });

  it('updates path state and window.location when navigating', () => {
    render(
      <Router>
        <RouterProbe />
      </Router>
    );

    expect(screen.getByTestId('current-path')).toHaveTextContent('/');

    fireEvent.click(screen.getByRole('button', { name: /Go Monitoring/i }));
    expect(screen.getByTestId('current-path')).toHaveTextContent('/app/monitoring');
    expect(window.location.pathname).toBe('/app/monitoring');

    fireEvent.click(screen.getByRole('button', { name: /Go Home/i }));
    expect(screen.getByTestId('current-path')).toHaveTextContent('/');
    expect(window.location.pathname).toBe('/');
  });

  it('handles popstate browser back events', () => {
    render(
      <Router>
        <RouterProbe />
      </Router>
    );

    fireEvent.click(screen.getByRole('button', { name: /Go Monitoring/i }));
    expect(screen.getByTestId('current-path')).toHaveTextContent('/app/monitoring');

    act(() => {
      window.history.pushState(null, '', '/app/overview');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });

    expect(screen.getByTestId('current-path')).toHaveTextContent('/app/overview');
  });

  it('renders LandingPageView for root / and /index.html', () => {
    window.history.pushState(null, '', '/');
    const { unmount } = render(
      <Router>
        <RouteSwitch />
      </Router>
    );
    expect(screen.getByRole('region', { name: /hero section/i })).toBeInTheDocument();
    unmount();

    window.history.pushState(null, '', '/index.html');
    render(
      <Router>
        <RouteSwitch />
      </Router>
    );
    expect(screen.getByRole('region', { name: /hero section/i })).toBeInTheDocument();
  });

  it('renders NotFoundView for unknown routes', () => {
    window.history.pushState(null, '', '/random/non-existent-path');
    render(
      <Router>
        <RouteSwitch />
      </Router>
    );
    expect(screen.getByTestId('not-found-view')).toBeInTheDocument();
    expect(screen.getByText('Page Not Found')).toBeInTheDocument();

    // Clicking "Return to Home" navigates to /
    const homeBtn = screen.getByRole('button', { name: /Return to Home/i });
    fireEvent.click(homeBtn);
    expect(window.location.pathname).toBe('/');
  });
});
