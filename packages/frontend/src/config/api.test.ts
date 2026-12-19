import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  fetchRepositoryBranches,
  toggleBranchMonitoring,
  setBranchAiPolicy,
  fetchMonitoringEvents
} from './api';

describe('Frontend Monitoring API Client — Branch Endpoints & URL Encoding', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    global.fetch = vi.fn();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('fetchRepositoryBranches encodes repo ID in URL path', async () => {
    const mockResponse = {
      repoId: 1001,
      fullName: 'YashwanthNavari/SupportSphere-AI',
      branches: [],
      totalBranches: 0,
      monitoredBranches: 0,
      isTruncated: false
    };

    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => mockResponse
    } as any);

    const result = await fetchRepositoryBranches(1001);

    expect(global.fetch).toHaveBeenCalledWith(
      '/api/monitoring/repositories/1001/branches',
      expect.objectContaining({
        headers: expect.objectContaining({ Accept: 'application/json' })
      })
    );
    expect(result).toEqual(mockResponse);
  });

  it('toggleBranchMonitoring encodes branch names containing slashes, %, and spaces', async () => {
    const mockBranchResponse = {
      branch: {
        id: 'br_1001_feat',
        repoId: 1001,
        branchName: 'feature/payment gateway%20v1',
        isMonitored: true
      },
      message: 'Monitoring enabled for branch'
    };

    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => mockBranchResponse
    } as any);

    const result = await toggleBranchMonitoring(1001, 'feature/payment gateway%20v1', true);

    expect(global.fetch).toHaveBeenCalledWith(
      '/api/monitoring/repositories/1001/branches/feature%2Fpayment%20gateway%2520v1/toggle',
      expect.objectContaining({
        method: 'PATCH',
        headers: expect.objectContaining({
          'Content-Type': 'application/json'
        }),
        body: JSON.stringify({ isMonitored: true })
      })
    );
    expect(result).toEqual(mockBranchResponse);
  });

  it('setBranchAiPolicy encodes branch name and passes policy payload', async () => {
    const mockPolicyResponse = {
      branch: {
        id: 'br_1001_rel',
        repoId: 1001,
        branchName: 'release/v1.2',
        aiAnalysisPolicy: 'ALL_NEW'
      },
      message: 'AI policy updated to ALL_NEW'
    };

    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => mockPolicyResponse
    } as any);

    const result = await setBranchAiPolicy(1001, 'release/v1.2', 'ALL_NEW');

    expect(global.fetch).toHaveBeenCalledWith(
      '/api/monitoring/repositories/1001/branches/release%2Fv1.2/policy',
      expect.objectContaining({
        method: 'PATCH',
        headers: expect.objectContaining({
          'Content-Type': 'application/json'
        }),
        body: JSON.stringify({ policy: 'ALL_NEW' })
      })
    );
    expect(result).toEqual(mockPolicyResponse);
  });

  it('fetchMonitoringEvents encodes branch query parameter and trims whitespace', async () => {
    const mockEventsResponse = {
      events: [],
      totalCount: 0,
      page: 1,
      perPage: 30
    };

    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => mockEventsResponse
    } as any);

    const result = await fetchMonitoringEvents({
      repoId: 1001,
      branch: 'feature/payment',
      page: 1,
      perPage: 20
    });

    expect(global.fetch).toHaveBeenCalledWith(
      '/api/monitoring/events?page=1&perPage=20&repoId=1001&branch=feature%2Fpayment',
      expect.anything()
    );
    expect(result).toEqual(mockEventsResponse);
  });

  it('fetchMonitoringEvents omits branch parameter when empty or not supplied', async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ events: [], totalCount: 0, page: 1, perPage: 30 })
    } as any);

    await fetchMonitoringEvents({ page: 2, branch: '   ' });

    expect(global.fetch).toHaveBeenCalledWith(
      '/api/monitoring/events?page=2',
      expect.anything()
    );
  });

  it('throws FrontendApiError with status and code on HTTP 400 Bad Request', async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: false,
      status: 400,
      json: async () => ({
        error: {
          code: 'INVALID_BRANCH_NAME',
          message: 'A valid non-empty branch name is required.'
        }
      })
    } as any);

    await expect(toggleBranchMonitoring(1001, ' ', true)).rejects.toThrow(
      'A valid non-empty branch name is required.'
    );
  });

  it('throws FrontendApiError with status and code on HTTP 404 Not Found', async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: false,
      status: 404,
      json: async () => ({
        error: {
          code: 'BRANCH_NOT_FOUND',
          message: 'Branch "feature/unknown" was not found in repository.'
        }
      })
    } as any);

    await expect(toggleBranchMonitoring(1001, 'feature/unknown', true)).rejects.toThrow(
      'Branch "feature/unknown" was not found in repository.'
    );
  });

  it('throws FrontendApiError on HTTP 500 Internal Server Error', async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => ({
        error: {
          code: 'BRANCH_TOGGLE_FAILED',
          message: 'Failed to toggle branch.'
        }
      })
    } as any);

    await expect(toggleBranchMonitoring(1001, 'feature/payment', true)).rejects.toThrow(
      'Failed to toggle branch.'
    );
  });

  it('propagates network error when fetch completely fails (offline or drop)', async () => {
    vi.mocked(global.fetch).mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await expect(fetchRepositoryBranches(1001)).rejects.toThrow('Failed to fetch');
  });
});
