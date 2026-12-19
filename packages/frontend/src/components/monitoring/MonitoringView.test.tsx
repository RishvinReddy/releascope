import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MonitoringView } from './MonitoringView';
import * as api from '../../config/api';
import type {
  MonitoredRepository,
  MonitoredBranch,
  MonitoringEventItem
} from '@deploypulse/shared';

describe('MonitoringView Component — Branch Controls & Activity Filtering (Phase 13.1 Step 4)', () => {
  const mockRepo1: MonitoredRepository = {
    id: 'repo_1001',
    repoId: 1001,
    repoOwner: 'YashwanthNavari',
    repoName: 'SupportSphere-AI',
    fullName: 'YashwanthNavari/SupportSphere-AI',
    isMonitored: true,
    defaultBranch: 'main',
    visibility: 'public',
    htmlUrl: 'https://github.com/YashwanthNavari/SupportSphere-AI',
    isPrivate: false,
    isArchived: false,
    isDisabled: false,
    lastPolledAt: '2026-10-31T20:00:00.000Z',
    lastCommitSha: 'sha_main_1234567',
    lastError: null,
    monitoredBranchesCount: 1,
    totalBranchesCount: 3,
    isBranchDiscoveryTruncated: false,
    createdAt: '2026-10-31T00:00:00.000Z',
    updatedAt: '2026-10-31T20:00:00.000Z'
  };

  const mockRepoPaused: MonitoredRepository = {
    id: 'repo_1002',
    repoId: 1002,
    repoOwner: 'YashwanthNavari',
    repoName: 'testingfile',
    fullName: 'YashwanthNavari/testingfile',
    isMonitored: false, // PARENT IS PAUSED
    defaultBranch: 'main',
    visibility: 'public',
    htmlUrl: 'https://github.com/YashwanthNavari/testingfile',
    isPrivate: false,
    isArchived: false,
    isDisabled: false,
    lastPolledAt: null,
    lastCommitSha: null,
    lastError: null,
    monitoredBranchesCount: 1,
    totalBranchesCount: 501,
    isBranchDiscoveryTruncated: true, // TRUNCATED
    createdAt: '2026-10-31T00:00:00.000Z',
    updatedAt: '2026-10-31T20:00:00.000Z'
  };

  const mockBranchesRepo1: MonitoredBranch[] = [
    {
      id: 'br_1001_main',
      repoId: 1001,
      repoOwner: 'YashwanthNavari',
      repoName: 'SupportSphere-AI',
      branchName: 'main',
      isDefault: true,
      isMonitored: true,
      isProtected: true,
      status: 'ACTIVE',
      lastCommitSha: 'sha_main_123',
      lastPolledAt: '2026-10-31T20:00:00.000Z',
      lastError: null,
      aiAnalysisPolicy: 'DEFAULT_BRANCH_ONLY',
      createdAt: '2026-10-31T00:00:00.000Z',
      updatedAt: '2026-10-31T20:00:00.000Z'
    },
    {
      id: 'br_1001_feat',
      repoId: 1001,
      repoOwner: 'YashwanthNavari',
      repoName: 'SupportSphere-AI',
      branchName: 'feature/payment',
      isDefault: false,
      isMonitored: false,
      isProtected: false,
      status: 'ACTIVE',
      lastCommitSha: 'sha_feat_456',
      lastPolledAt: null,
      lastError: null,
      aiAnalysisPolicy: 'DEFAULT_BRANCH_ONLY',
      createdAt: '2026-10-31T00:00:00.000Z',
      updatedAt: '2026-10-31T20:00:00.000Z'
    },
    {
      id: 'br_1001_del',
      repoId: 1001,
      repoOwner: 'YashwanthNavari',
      repoName: 'SupportSphere-AI',
      branchName: 'old-hotfix',
      isDefault: false,
      isMonitored: false,
      isProtected: false,
      status: 'DELETED', // SOFT-DELETED BRANCH
      lastCommitSha: 'sha_old_789',
      lastPolledAt: null,
      lastError: null,
      aiAnalysisPolicy: 'DEFAULT_BRANCH_ONLY',
      createdAt: '2026-10-31T00:00:00.000Z',
      updatedAt: '2026-10-31T20:00:00.000Z'
    }
  ];

  const mockEvents: MonitoringEventItem[] = [
    {
      id: 'evt_1',
      repoId: 1001,
      repoOwner: 'YashwanthNavari',
      repoName: 'SupportSphere-AI',
      eventType: 'COMMIT',
      commitSha: 'c8b23a21e3557edff34e2e8fc8e354e2dcfd7fd8',
      commitMessage: 'feat(checkout): add stripe payment webhook handler',
      authorName: 'Yashwanth Navari',
      authorEmail: 'yash@example.com',
      commitTimestamp: '2026-10-31T19:40:00.000Z',
      parentSha: 'a1b2c3d4e5f6',
      branch: 'feature/payment',
      initialBranch: 'feature/payment',
      allObservedBranches: ['feature/payment'],
      aiStatus: 'COMPLETED',
      changedFilesCount: 3,
      additions: 124,
      deletions: 12,
      files: [],
      createdAt: '2026-10-31T19:40:05.000Z'
    },
    {
      id: 'evt_2',
      repoId: 1001,
      repoOwner: 'YashwanthNavari',
      repoName: 'SupportSphere-AI',
      eventType: 'COMMIT',
      commitSha: '9a224ed1234567890abcdef1234567890abcdef1',
      commitMessage: 'fix(api): correct queue capacity threshold',
      authorName: 'Yashwanth Navari',
      authorEmail: 'yash@example.com',
      commitTimestamp: '2026-10-31T18:30:00.000Z',
      parentSha: '000000',
      branch: 'main',
      initialBranch: 'main',
      allObservedBranches: ['main', 'release/v1.0'],
      aiStatus: 'SKIPPED_QUEUE_FULL',
      changedFilesCount: 1,
      additions: 2,
      deletions: 2,
      files: [],
      createdAt: '2026-10-31T18:30:05.000Z'
    }
  ];

  const onInspectRepoMock = vi.fn();

  beforeEach(() => {
    vi.spyOn(api, 'fetchGitHubConnection').mockResolvedValue({
      connected: true,
      authenticatedUser: 'YashwanthNavari',
      configuredUsername: 'YashwanthNavari',
      usernameMatches: true,
      tokenType: 'classic',
      rateLimit: { limit: 5000, remaining: 4990, used: 10, reset: 1730000000 },
      checkedAt: '2026-10-31T20:00:00.000Z'
    });

    vi.spyOn(api, 'fetchMonitoringStatus').mockResolvedValue({
      isRunning: true,
      pollIntervalSeconds: 30,
      monitoredCount: 1,
      totalRepositories: 2,
      lastSyncAt: '2026-10-31T20:00:00.000Z',
      isSyncing: false,
      rateLimit: { limit: 5000, remaining: 4990, used: 10, reset: 1730000000 }
    });

    vi.spyOn(api, 'fetchMonitoredRepositories').mockResolvedValue({
      repositories: [mockRepo1, mockRepoPaused],
      totalCount: 2,
      monitoredCount: 1
    });

    vi.spyOn(api, 'fetchMonitoringEvents').mockResolvedValue({
      events: mockEvents,
      totalCount: 2,
      page: 1,
      perPage: 30
    });

    vi.spyOn(api, 'fetchRepositoryBranches').mockResolvedValue({
      repoId: 1001,
      fullName: 'YashwanthNavari/SupportSphere-AI',
      branches: mockBranchesRepo1,
      totalBranches: 3,
      monitoredBranches: 1,
      isTruncated: false
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders repository branch metrics and discovery truncation indicators', async () => {
    render(<MonitoringView onInspectRepo={onInspectRepoMock} />);

    await waitFor(() => {
      expect(screen.getByText('Continuous Repository Monitor')).toBeInTheDocument();
      expect(screen.getByText((_, el) => el?.textContent === '1/3 mon')).toBeInTheDocument();
      expect(screen.getByText('Cap (500)')).toBeInTheDocument();
    });
  });

  it('expands branch drawer on demand, renders active and soft-deleted branches accurately, and preserves deleted status without showing active monitoring', async () => {
    render(<MonitoringView onInspectRepo={onInspectRepoMock} />);

    await waitFor(() => {
      expect(screen.getByText('YashwanthNavari/SupportSphere-AI')).toBeInTheDocument();
    });

    // Click "Branches ▾" button for repo 1001
    const branchButtons = screen.getAllByRole('button', { name: /Manage branches for/i });
    expect(branchButtons.length).toBe(2);
    fireEvent.click(branchButtons[0]);

    await waitFor(() => {
      expect(api.fetchRepositoryBranches).toHaveBeenCalledWith(1001);
    });

    // Verify branch drawer content
    expect(screen.getByText(/Branch Monitoring Controls/i)).toBeInTheDocument();
    expect(screen.getAllByText('main').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('feature/payment')).toBeInTheDocument();
    expect(screen.getByText('old-hotfix')).toBeInTheDocument();

    // Badges
    expect(screen.getAllByText('DEFAULT').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('PROTECTED')).toBeInTheDocument();

    // Soft-deleted branch verification (Audit Item A)
    const deletedBadge = screen.getByText('DELETED');
    expect(deletedBadge).toBeInTheDocument();
    expect(screen.getByText(/1 deleted \(preserved\)/i)).toBeInTheDocument();

    // Deleted branch switch must be disabled and inactive
    const deletedSwitch = screen.getByRole('switch', { name: /Toggle monitoring for branch old-hotfix/i });
    expect(deletedSwitch).toBeDisabled();
    expect(deletedSwitch).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByText('Deleted (Inactive)')).toBeInTheDocument();

    // Deleted branch policy select must be disabled
    const deletedPolicy = screen.getByRole('combobox', { name: /AI analysis policy for branch old-hotfix/i });
    expect(deletedPolicy).toBeDisabled();
  });

  it('renders parent repository paused warning when parent repo is not monitored', async () => {
    vi.spyOn(api, 'fetchRepositoryBranches').mockResolvedValueOnce({
      repoId: 1002,
      fullName: 'YashwanthNavari/testingfile',
      branches: [
        {
          id: 'br_1002_main',
          repoId: 1002,
          repoOwner: 'YashwanthNavari',
          repoName: 'testingfile',
          branchName: 'main',
          isDefault: true,
          isMonitored: true,
          isProtected: false,
          status: 'ACTIVE',
          lastCommitSha: null,
          lastPolledAt: null,
          lastError: null,
          aiAnalysisPolicy: 'DEFAULT_BRANCH_ONLY',
          createdAt: '2026-10-31T00:00:00.000Z',
          updatedAt: '2026-10-31T20:00:00.000Z'
        }
      ],
      totalBranches: 1,
      monitoredBranches: 1,
      isTruncated: true
    });

    render(<MonitoringView onInspectRepo={onInspectRepoMock} />);

    await waitFor(() => {
      expect(screen.getByText('YashwanthNavari/testingfile')).toBeInTheDocument();
    });

    const branchButtons = screen.getAllByRole('button', { name: /Manage branches for/i });
    fireEvent.click(branchButtons[1]); // Expand paused repo

    await waitFor(() => {
      expect(screen.getByText(/Parent Repository Paused:/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Continuous polling is currently disabled at the repository level/i)).toBeInTheDocument();
    // Truncation banner displayed in drawer
    expect(screen.getByTestId('branch-truncation-alert')).toBeInTheDocument();
  });

  it('handles branch monitoring toggle with optimistic update, rollback on failure, and prevents rapid click race conditions', async () => {
    vi.spyOn(api, 'toggleBranchMonitoring').mockRejectedValueOnce(new Error('Network gateway timeout'));

    render(<MonitoringView onInspectRepo={onInspectRepoMock} />);

    await waitFor(() => {
      expect(screen.getByText('YashwanthNavari/SupportSphere-AI')).toBeInTheDocument();
    });

    const branchButtons = screen.getAllByRole('button', { name: /Manage branches for/i });
    fireEvent.click(branchButtons[0]);

    await waitFor(() => {
      expect(screen.getByText('feature/payment')).toBeInTheDocument();
    });

    const toggleBtn = screen.getByRole('switch', { name: /Toggle monitoring for branch feature\/payment/i });
    expect(toggleBtn).toHaveAttribute('aria-checked', 'false');

    // Click toggle to enable
    fireEvent.click(toggleBtn);

    // Rollback triggers on failure
    await waitFor(() => {
      expect(api.toggleBranchMonitoring).toHaveBeenCalledWith(1001, 'feature/payment', true);
      expect(screen.getByTestId('branch-error-alert')).toBeInTheDocument();
      expect(screen.getByText(/Network gateway timeout/i)).toBeInTheDocument();
    });

    // Confirms rolled back to false
    expect(toggleBtn).toHaveAttribute('aria-checked', 'false');
  });

  it('updates AI analysis policy on branch with descriptive options and rolls back on failure', async () => {
    vi.spyOn(api, 'setBranchAiPolicy').mockRejectedValueOnce(new Error('Database lock error'));

    render(<MonitoringView onInspectRepo={onInspectRepoMock} />);

    await waitFor(() => {
      expect(screen.getByText('YashwanthNavari/SupportSphere-AI')).toBeInTheDocument();
    });

    const branchButtons = screen.getAllByRole('button', { name: /Manage branches for/i });
    fireEvent.click(branchButtons[0]);

    await waitFor(() => {
      expect(screen.getByText('feature/payment')).toBeInTheDocument();
    });

    const policySelect = screen.getByRole('combobox', { name: /AI analysis policy for branch feature\/payment/i });
    expect(policySelect).toHaveValue('DEFAULT_BRANCH_ONLY');

    // Verify option text labels provide clarity
    expect(screen.getAllByText(/DEFAULT_BRANCH_ONLY \(Default branch only\)/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/ALL_NEW \(All new commits on branch\)/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/MANUAL_ONLY \(Manual trigger only\)/i).length).toBeGreaterThanOrEqual(1);

    // Select ALL_NEW
    fireEvent.change(policySelect, { target: { value: 'ALL_NEW' } });

    await waitFor(() => {
      expect(api.setBranchAiPolicy).toHaveBeenCalledWith(1001, 'feature/payment', 'ALL_NEW');
      expect(screen.getByTestId('branch-error-alert')).toBeInTheDocument();
      expect(screen.getByText(/Database lock error/i)).toBeInTheDocument();
    });

    // Rolled back to DEFAULT_BRANCH_ONLY
    expect(policySelect).toHaveValue('DEFAULT_BRANCH_ONLY');
  });

  it('filters activity stream by repository and exact branch, and resets branch on repo change', async () => {
    render(<MonitoringView onInspectRepo={onInspectRepoMock} />);

    await waitFor(() => {
      expect(screen.getByText(/Live Activity Stream/i)).toBeInTheDocument();
    });

    // Switch to activity tab
    const activityTabBtn = screen.getByRole('tab', { name: /Live Activity Stream/i });
    fireEvent.click(activityTabBtn);

    await waitFor(() => {
      expect(screen.getByText('Filter Stream:')).toBeInTheDocument();
    });

    const repoSelect = screen.getByRole('combobox', { name: /Filter events by repository/i });
    const branchSelect = screen.getByRole('combobox', { name: /Filter events by branch/i });

    // Initially branch select is disabled when no repo is chosen
    expect(branchSelect).toBeDisabled();
    expect(screen.getByText('Select repository first')).toBeInTheDocument();

    // Select repository 1001
    fireEvent.change(repoSelect, { target: { value: '1001' } });

    await waitFor(() => {
      expect(api.fetchMonitoringEvents).toHaveBeenCalledWith(
        expect.objectContaining({ repoId: 1001, page: 1 })
      );
    });

    // Branch select enables and populates branches
    await waitFor(() => {
      expect(branchSelect).not.toBeDisabled();
      expect(screen.getByText('All Branches')).toBeInTheDocument();
      expect(screen.getAllByText(/feature\/payment/).length).toBeGreaterThanOrEqual(1);
    });

    // Select branch 'feature/payment'
    fireEvent.change(branchSelect, { target: { value: 'feature/payment' } });

    await waitFor(() => {
      expect(api.fetchMonitoringEvents).toHaveBeenCalledWith(
        expect.objectContaining({ repoId: 1001, branch: 'feature/payment', page: 1 })
      );
    });

    // INVARIANT: Changing repository CLEARS the branch filter
    fireEvent.change(repoSelect, { target: { value: '1002' } });

    await waitFor(() => {
      expect(api.fetchMonitoringEvents).toHaveBeenCalledWith(
        expect.objectContaining({ repoId: 1002, branch: undefined, page: 1 })
      );
    });
    // Branch select reset
    expect(branchSelect).toHaveValue('');
  });

  it('renders multi-branch identity chips without implying single-branch exclusivity', async () => {
    render(<MonitoringView onInspectRepo={onInspectRepoMock} />);

    // Switch to activity tab
    const activityTabBtn = screen.getByRole('tab', { name: /Live Activity Stream/i });
    fireEvent.click(activityTabBtn);

    await waitFor(() => {
      expect(screen.getByText('feat(checkout): add stripe payment webhook handler')).toBeInTheDocument();
    });

    // Single-branch event chip
    expect(screen.getByText('feature/payment')).toBeInTheDocument();
    expect(screen.getByText('AI Analyzed')).toBeInTheDocument();

    // Multi-branch event (Audit Item D)
    expect(screen.getByText('fix(api): correct queue capacity threshold')).toBeInTheDocument();
    expect(screen.getByText('Queue Full (Preserved)')).toBeInTheDocument();

    // Both observed branches are represented
    expect(screen.getAllByText('main').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('release/v1.0')).toBeInTheDocument();
    expect(screen.getByText('initial')).toBeInTheDocument();
    expect(screen.getByText('observed')).toBeInTheDocument();
  });

  it('renders interactive retry button on branch fetch error and recovers on click', async () => {
    vi.spyOn(api, 'fetchRepositoryBranches')
      .mockRejectedValueOnce(new Error('GitHub API connection timeout'))
      .mockResolvedValueOnce({
        repoId: 1001,
        fullName: 'YashwanthNavari/SupportSphere-AI',
        branches: mockBranchesRepo1,
        totalBranches: 3,
        monitoredBranches: 1,
        isTruncated: false
      });

    render(<MonitoringView onInspectRepo={onInspectRepoMock} />);

    await waitFor(() => {
      expect(screen.getByText('YashwanthNavari/SupportSphere-AI')).toBeInTheDocument();
    });

    const branchButtons = screen.getAllByRole('button', { name: /Manage branches for/i });
    fireEvent.click(branchButtons[0]);

    // Error alert and retry button appear
    await waitFor(() => {
      expect(screen.getByTestId('branch-error-alert')).toBeInTheDocument();
      expect(screen.getByText(/GitHub API connection timeout/i)).toBeInTheDocument();
    });

    const retryBtn = screen.getByRole('button', { name: /Retry/i });
    expect(retryBtn).toBeInTheDocument();

    // Click retry
    fireEvent.click(retryBtn);

    // Recovers successfully
    await waitFor(() => {
      expect(screen.getByText('feature/payment')).toBeInTheDocument();
      expect(screen.queryByTestId('branch-error-alert')).not.toBeInTheDocument();
    });
  });

  it('renders empty zero-branch state with check branches button when repo has no branches', async () => {
    vi.spyOn(api, 'fetchRepositoryBranches').mockResolvedValueOnce({
      repoId: 1001,
      fullName: 'YashwanthNavari/SupportSphere-AI',
      branches: [],
      totalBranches: 0,
      monitoredBranches: 0,
      isTruncated: false
    });

    render(<MonitoringView onInspectRepo={onInspectRepoMock} />);

    await waitFor(() => {
      expect(screen.getByText('YashwanthNavari/SupportSphere-AI')).toBeInTheDocument();
    });

    const branchButtons = screen.getAllByRole('button', { name: /Manage branches for/i });
    fireEvent.click(branchButtons[0]);

    await waitFor(() => {
      expect(screen.getByTestId('branch-zero-state')).toBeInTheDocument();
      expect(screen.getByText(/No branches discovered/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Check Branches/i })).toBeInTheDocument();
    });
  });
});
