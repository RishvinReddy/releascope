import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { OverviewView } from './OverviewView';
import * as api from '../../config/api';

describe('OverviewView', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders real telemetry without hardcoded YashwanthNavari, 36 repos, or 99.8% cache claims', async () => {
    vi.spyOn(api, 'fetchGitHubConnection').mockResolvedValue({
      connected: true,
      authenticatedUser: 'RishvinReddy',
      tokenType: 'Fine-Grained PAT',
      rateLimit: { remaining: 4750, limit: 5000, resetAt: '2026-12-20T05:30:00.000Z' }
    } as any);
    vi.spyOn(api, 'fetchMonitoringStatus').mockResolvedValue({
      isRunning: true,
      pollIntervalSeconds: 45,
      monitoredCount: 12,
      totalRepositories: 15,
      lastSyncAt: '2026-12-20T05:00:00.000Z',
      isSyncing: false
    });
    vi.spyOn(api, 'fetchMonitoringEvents').mockResolvedValue({
      events: [],
      totalCount: 0,
      page: 1,
      perPage: 6
    } as any);
    vi.spyOn(api, 'fetchAnalyses').mockResolvedValue({
      analyses: [],
      totalCount: 0,
      page: 1,
      perPage: 4,
      totalPages: 1
    });

    const onNavigate = vi.fn();
    render(<OverviewView onNavigate={onNavigate} onInspectRepo={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText(/Account: RishvinReddy/i)).toBeInTheDocument();
    });
    expect(screen.getByText('12 / 15')).toBeInTheDocument();
    expect(screen.getByText('45s Interval')).toBeInTheDocument();
    expect(screen.queryByText(/YashwanthNavari/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/99\.8%/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/100% Read-Only PAT/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Monitoring Console/i }));
    expect(onNavigate).toHaveBeenCalledWith('monitoring');
  });

  it('shows honest disconnected/unavailable fallbacks when backend telemetry is empty', async () => {
    vi.spyOn(api, 'fetchGitHubConnection').mockRejectedValue(new Error('offline'));
    vi.spyOn(api, 'fetchMonitoringStatus').mockRejectedValue(new Error('offline'));
    vi.spyOn(api, 'fetchMonitoringEvents').mockRejectedValue(new Error('offline'));
    vi.spyOn(api, 'fetchAnalyses').mockRejectedValue(new Error('offline'));

    render(<OverviewView onNavigate={vi.fn()} onInspectRepo={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText(/Account: Not connected/i)).toBeInTheDocument();
    });
    expect(screen.getByText('Quota Unavailable')).toBeInTheDocument();
  });
});
