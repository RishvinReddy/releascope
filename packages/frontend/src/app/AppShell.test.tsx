import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { getTabFromPath, getRouteForTab } from './navigation';
import { DemoScenarioAction } from '../components/demo/DemoScenarioAction';
import * as api from '../config/api';

describe('App Navigation Helpers', () => {
  it('resolves routes with query strings and trailing slashes accurately', () => {
    expect(getTabFromPath('/app')).toBe('overview');
    expect(getTabFromPath('/app/')).toBe('overview');
    expect(getTabFromPath('/app/settings/?verify=true')).toBe('settings');
    expect(getTabFromPath('/app/studio/')).toBe('code-studio');
    expect(getTabFromPath('/app/code-studio?file=src/index.ts')).toBe('code-studio');
    expect(getTabFromPath('/app/ai-intelligence/')).toBe('ai');
    expect(getTabFromPath('/app/ai')).toBe('ai');
    expect(getTabFromPath('/app/methodology#rules')).toBe('methodology');
    expect(getTabFromPath('/app/explorer')).toBe('explorer');
    expect(getTabFromPath('/app/history')).toBe('history');
    expect(getTabFromPath('/app/monitoring')).toBe('monitoring');
  });

  it('maps NavTab to canonical routes', () => {
    expect(getRouteForTab('ai')).toBe('/app/ai-intelligence');
    expect(getRouteForTab('settings')).toBe('/app/settings');
    expect(getRouteForTab('code-studio')).toBe('/app/code-studio');
  });
});

describe('DemoScenarioAction Component', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('seeds Winter Relief demo, prevents duplicate submissions while pending, and displays simulated BLOCKED status', async () => {
    let resolveSeed!: (val: any) => void;
    const seedPromise = new Promise((resolve) => {
      resolveSeed = resolve;
    });
    const spy = vi.spyOn(api, 'seedWinterReliefDemo').mockReturnValue(seedPromise as any);

    render(<DemoScenarioAction />);

    const btn = screen.getByRole('button', { name: /Load Winter Relief Demo/i });
    fireEvent.click(btn);
    fireEvent.click(btn); // Duplicate click while in-flight

    expect(spy).toHaveBeenCalledTimes(1);
    expect(btn).toBeDisabled();

    resolveSeed({
      simulated: true,
      analysis: {
        id: 'an_test_1',
        repoOwner: 'build-bros',
        repoName: 'winter-relief-dispatch',
        failureCategory: 'TEST_FAILURE'
      }
    });

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('build-bros/winter-relief-dispatch');
      expect(screen.getByRole('status')).toHaveTextContent('BLOCKED');
    });
    expect(btn).not.toBeDisabled();
  });

  it('displays actionable error feedback when Winter Relief demo seeding fails', async () => {
    vi.spyOn(api, 'seedWinterReliefDemo').mockRejectedValue(new Error('Network timeout'));

    render(<DemoScenarioAction />);

    fireEvent.click(screen.getByRole('button', { name: /Load Winter Relief Demo/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Demo seeding failed: Network timeout');
    });
  });
});
