import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion } from 'framer-motion';
import type {
  MonitoredRepository,
  MonitoringEventItem,
  MonitoringStatusResponse,
  GitHubConnectionResponse,
  MonitoredBranch,
  AiAnalysisPolicy
} from '@deploypulse/shared';
import {
  fetchMonitoringStatus,
  fetchMonitoredRepositories,
  fetchMonitoringEvents,
  toggleRepositoryMonitoring,
  triggerMonitoringSync,
  fetchGitHubConnection,
  fetchRepositoryBranches,
  toggleBranchMonitoring,
  setBranchAiPolicy
} from '../../config/api';
import { LoadingSkeleton } from '../common/LoadingSkeleton';
import { ErrorState } from '../common/ErrorState';
import { MotionButton } from '../common/MotionButton';
import { AnimatedCounter } from '../common/AnimatedCounter';
import {
  Radio,
  RefreshCw,
  Search,
  Package,
  Activity,
  Lock,
  GitBranch,
  AlertCircle,
  Eye,
  Clock,
  X,
  ChevronDown,
  ChevronUp,
  Shield,
  Sliders,
  Filter,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import './monitoring-upgrade.css';

export interface MonitoringViewProps {
  onInspectRepo: (owner: string, repo: string) => void;
}

export const MonitoringView: React.FC<MonitoringViewProps> = ({ onInspectRepo }) => {
  const [activeSubTab, setActiveSubTab] = useState<'repositories' | 'activity'>('repositories');
  const [connection, setConnection] = useState<GitHubConnectionResponse | null>(null);
  const [status, setStatus] = useState<MonitoringStatusResponse | null>(null);
  const [repositories, setRepositories] = useState<MonitoredRepository[]>([]);
  const [events, setEvents] = useState<MonitoringEventItem[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Phase 13.1 Step 4: Branch Management & Lifecycle State
  const [expandedRepoId, setExpandedRepoId] = useState<string | null>(null);
  const [branchesByRepoId, setBranchesByRepoId] = useState<Record<string, MonitoredBranch[]>>({});
  const [loadingBranchesRepoId, setLoadingBranchesRepoId] = useState<string | null>(null);
  const [branchErrorByRepoId, setBranchErrorByRepoId] = useState<Record<string, string | null>>({});
  const [togglingBranchKeys, setTogglingBranchKeys] = useState<Record<string, boolean>>({});
  const [updatingPolicyBranchKeys, setUpdatingPolicyBranchKeys] = useState<Record<string, boolean>>({});
  const branchMutationSeq = useRef<Record<string, number>>({});

  // Phase 13.1 Step 4: Activity Stream Exact Branch Filtering State
  const [activityRepoId, setActivityRepoId] = useState<number | ''>('');
  const [activityBranch, setActivityBranch] = useState<string>('');
  const [activityPage, setActivityPage] = useState<number>(1);
  const [activityPerPage] = useState<number>(30);
  const [activityTotalCount, setActivityTotalCount] = useState<number>(0);
  const [loadingActivity, setLoadingActivity] = useState<boolean>(false);

  // 1. Initial Overview Data Load
  const loadData = useCallback(async () => {
    try {
      setError(null);
      const [connRes, statusRes, reposRes, eventsRes] = await Promise.all([
        fetchGitHubConnection(),
        fetchMonitoringStatus(),
        fetchMonitoredRepositories(),
        fetchMonitoringEvents({ page: 1, perPage: 30 })
      ]);

      setConnection(connRes);
      setStatus(statusRes);
      setRepositories(reposRes.repositories);
      setEvents(eventsRes.events);
      setActivityTotalCount(eventsRes.totalCount);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to retrieve continuous monitoring status');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // 2. Fetch Branches for a Repository On Demand (No continuous polling of all repos)
  const fetchBranchesForRepo = useCallback(async (repo: MonitoredRepository, forceRefresh = false) => {
    if (!forceRefresh && branchesByRepoId[repo.id]) {
      return;
    }

    try {
      setLoadingBranchesRepoId(repo.id);
      setBranchErrorByRepoId((prev) => ({ ...prev, [repo.id]: null }));
      const branchRes = await fetchRepositoryBranches(repo.repoId);

      setBranchesByRepoId((prev) => ({
        ...prev,
        [repo.id]: branchRes.branches
      }));

      // Update repository branch metrics in parent state if modified
      setRepositories((prev) =>
        prev.map((r) =>
          r.id === repo.id
            ? {
                ...r,
                monitoredBranchesCount: branchRes.monitoredBranches,
                totalBranchesCount: branchRes.totalBranches,
                isBranchDiscoveryTruncated: branchRes.isTruncated
              }
            : r
        )
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to retrieve discovered branches.';
      setBranchErrorByRepoId((prev) => ({ ...prev, [repo.id]: msg }));
    } finally {
      setLoadingBranchesRepoId(null);
    }
  }, [branchesByRepoId]);

  // 3. Toggle Expand/Collapse of Repository Branch Drawer
  const handleToggleBranchDrawer = (repo: MonitoredRepository) => {
    if (expandedRepoId === repo.id) {
      setExpandedRepoId(null);
    } else {
      setExpandedRepoId(repo.id);
      fetchBranchesForRepo(repo);
    }
  };

  // 4. Toggle Repository Monitoring
  const handleToggle = async (repoItem: MonitoredRepository) => {
    try {
      setTogglingId(repoItem.id);
      const targetState = !repoItem.isMonitored;
      const updated = await toggleRepositoryMonitoring(repoItem.id, targetState);

      setRepositories((prev) =>
        prev.map((r) => (r.id === repoItem.id ? { ...r, isMonitored: updated.repository.isMonitored } : r))
      );

      const statusRes = await fetchMonitoringStatus();
      setStatus(statusRes);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to toggle monitoring');
    } finally {
      setTogglingId(null);
    }
  };

  // 5. Toggle Individual Branch Monitoring (Optimistic with Sequence & Rollback)
  const handleBranchToggle = async (repo: MonitoredRepository, branch: MonitoredBranch) => {
    const branchKey = `${repo.repoId}:${branch.branchName}`;
    if (togglingBranchKeys[branchKey] || branch.status === 'DELETED') {
      return;
    }

    const currentSeq = (branchMutationSeq.current[branchKey] || 0) + 1;
    branchMutationSeq.current[branchKey] = currentSeq;

    const previousBranches = branchesByRepoId[repo.id] || [];
    const previousMonitoredCount = repo.monitoredBranchesCount ?? 1;
    const targetState = !branch.isMonitored;

    // Optimistic Update
    setTogglingBranchKeys((prev) => ({ ...prev, [branchKey]: true }));
    setBranchErrorByRepoId((prev) => ({ ...prev, [repo.id]: null }));

    setBranchesByRepoId((prev) => ({
      ...prev,
      [repo.id]: (prev[repo.id] || []).map((b) =>
        b.branchName === branch.branchName ? { ...b, isMonitored: targetState } : b
      )
    }));

    setRepositories((prev) =>
      prev.map((r) =>
        r.id === repo.id
          ? {
              ...r,
              monitoredBranchesCount: Math.max(0, previousMonitoredCount + (targetState ? 1 : -1))
            }
          : r
      )
    );

    try {
      const res = await toggleBranchMonitoring(repo.repoId, branch.branchName, targetState);

      // Confirm with canonical server response only if sequence is still current
      if (branchMutationSeq.current[branchKey] === currentSeq) {
        setBranchesByRepoId((prev) => ({
          ...prev,
          [repo.id]: (prev[repo.id] || []).map((b) =>
            b.branchName === res.branch.branchName ? res.branch : b
          )
        }));
      }
    } catch (err: unknown) {
      // Rollback on failure only if sequence is still current (avoids clobbering newer in-flight mutations)
      if (branchMutationSeq.current[branchKey] === currentSeq) {
        const msg = err instanceof Error ? err.message : 'Failed to update branch monitoring.';
        setBranchErrorByRepoId((prev) => ({
          ...prev,
          [repo.id]: `Failed to update monitoring for branch "${branch.branchName}": ${msg}. Restored previous state.`
        }));

        setBranchesByRepoId((prev) => ({
          ...prev,
          [repo.id]: previousBranches
        }));

        setRepositories((prev) =>
          prev.map((r) => (r.id === repo.id ? { ...r, monitoredBranchesCount: previousMonitoredCount } : r))
        );
      }
    } finally {
      setTogglingBranchKeys((prev) => {
        const next = { ...prev };
        delete next[branchKey];
        return next;
      });
    }
  };

  // 6. Update Branch AI Analysis Policy (Optimistic with Sequence & Rollback)
  const handleBranchPolicyChange = async (
    repo: MonitoredRepository,
    branch: MonitoredBranch,
    newPolicy: AiAnalysisPolicy
  ) => {
    const branchKey = `${repo.repoId}:${branch.branchName}`;
    if (updatingPolicyBranchKeys[branchKey] || branch.status === 'DELETED') {
      return;
    }

    const currentSeq = (branchMutationSeq.current[branchKey] || 0) + 1;
    branchMutationSeq.current[branchKey] = currentSeq;

    const previousBranches = branchesByRepoId[repo.id] || [];
    const previousPolicy = branch.aiAnalysisPolicy;

    // Optimistic Update
    setUpdatingPolicyBranchKeys((prev) => ({ ...prev, [branchKey]: true }));
    setBranchErrorByRepoId((prev) => ({ ...prev, [repo.id]: null }));

    setBranchesByRepoId((prev) => ({
      ...prev,
      [repo.id]: (prev[repo.id] || []).map((b) =>
        b.branchName === branch.branchName ? { ...b, aiAnalysisPolicy: newPolicy } : b
      )
    }));

    try {
      const res = await setBranchAiPolicy(repo.repoId, branch.branchName, newPolicy);

      // Confirm with canonical server response only if sequence is still current
      if (branchMutationSeq.current[branchKey] === currentSeq) {
        setBranchesByRepoId((prev) => ({
          ...prev,
          [repo.id]: (prev[repo.id] || []).map((b) =>
            b.branchName === res.branch.branchName ? res.branch : b
          )
        }));
      }
    } catch (err: unknown) {
      // Rollback on failure only if sequence is still current
      if (branchMutationSeq.current[branchKey] === currentSeq) {
        const msg = err instanceof Error ? err.message : 'Failed to update AI policy.';
        setBranchErrorByRepoId((prev) => ({
          ...prev,
          [repo.id]: `Failed to update AI policy for branch "${branch.branchName}": ${msg}. Policy restored to ${previousPolicy}.`
        }));

        setBranchesByRepoId((prev) => ({
          ...prev,
          [repo.id]: previousBranches
        }));
      }
    } finally {
      setUpdatingPolicyBranchKeys((prev) => {
        const next = { ...prev };
        delete next[branchKey];
        return next;
      });
    }
  };

  // 7. Synchronize Now Button
  const handleSyncNow = async () => {
    try {
      setSyncing(true);
      setError(null);
      await triggerMonitoringSync();
      await loadData();
      if (expandedRepoId) {
        const repo = repositories.find((r) => r.id === expandedRepoId);
        if (repo) {
          await fetchBranchesForRepo(repo, true);
        }
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Sync trigger failed');
    } finally {
      setSyncing(false);
    }
  };

  // 8. Activity Stream Exact Branch Filtering & Repository Switching
  const loadActivityEvents = useCallback(async (repoIdFilter: number | '', branchFilter: string, page: number) => {
    try {
      setLoadingActivity(true);
      const res = await fetchMonitoringEvents({
        repoId: repoIdFilter || undefined,
        branch: branchFilter || undefined,
        page,
        perPage: activityPerPage
      });
      setEvents(res.events);
      setActivityTotalCount(res.totalCount);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to filter activity events');
    } finally {
      setLoadingActivity(false);
    }
  }, [activityPerPage]);

  const handleActivityRepoChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const rawVal = e.target.value;
    const newRepoId = rawVal === '' ? '' : Number(rawVal);

    // CRITICAL: Switching repository CLEARS the selected branch so an orphaned branch is never queried
    setActivityRepoId(newRepoId);
    setActivityBranch('');
    setActivityPage(1);

    // If a specific repository is selected, fetch its branches to populate branch selector
    if (newRepoId !== '') {
      const selectedRepo = repositories.find((r) => r.repoId === newRepoId);
      if (selectedRepo && !branchesByRepoId[selectedRepo.id]) {
        fetchBranchesForRepo(selectedRepo);
      }
    }

    loadActivityEvents(newRepoId, '', 1);
  };

  const handleActivityBranchChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newBranch = e.target.value;

    // CRITICAL: Changing branch resets pagination to page 1
    setActivityBranch(newBranch);
    setActivityPage(1);

    loadActivityEvents(activityRepoId, newBranch, 1);
  };

  const handleActivityPageChange = (newPage: number) => {
    setActivityPage(newPage);
    loadActivityEvents(activityRepoId, activityBranch, newPage);
  };

  const handleClearActivityFilters = () => {
    setActivityRepoId('');
    setActivityBranch('');
    setActivityPage(1);
    loadActivityEvents('', '', 1);
  };

  // Get available branches for the currently selected activity repository
  const selectedActivityRepo = activityRepoId !== '' ? repositories.find((r) => r.repoId === activityRepoId) : null;
  const availableActivityBranches = selectedActivityRepo && branchesByRepoId[selectedActivityRepo.id]
    ? branchesByRepoId[selectedActivityRepo.id]
    : [];

  const filteredRepos = repositories.filter((r) => {
    const term = searchTerm.toLowerCase();
    return (
      r.fullName.toLowerCase().includes(term) ||
      r.defaultBranch.toLowerCase().includes(term)
    );
  });

  const totalActivityPages = Math.ceil(activityTotalCount / activityPerPage) || 1;

  return (
    <div className="workspace-view editorial-workspace aurora-monitoring-workspace">
      {/* 1. Coordinated Workspace Header Card */}
      <div className="card monitoring-header-card glass-panel">
        <div className="monitoring-header-flex">
          <div className="monitoring-header-left">
            <div className="monitoring-title-row">
              <div className="monitoring-icon-pill" aria-hidden="true">
                <Radio size={16} strokeWidth={2.5} className="accent-icon" />
              </div>
              <h1 className="monitoring-main-heading">Continuous Repository Monitor</h1>
            </div>
            <p className="monitoring-header-description">
              Account: <strong className="mono-text">{connection?.authenticatedUser || 'Not connected'}</strong> · Autonomous {status?.pollIntervalSeconds || 30}-second commit detection and multi-branch indexing via GitHub API
            </p>
          </div>

          <div className="monitoring-header-right">
            <MotionButton
              variant="primary"
              size="md"
              onClick={handleSyncNow}
              disabled={syncing || loading}
              loading={syncing}
              icon={<RefreshCw size={14} strokeWidth={2.5} />}
            >
              Synchronize Now
            </MotionButton>
          </div>
        </div>
      </div>

      {/* 2. Compact 4-Column Summary Metrics */}
      <div className="monitoring-metrics-four-col">
        <div className="summary-metric-card glass-panel-elevated">
          <span className="summary-metric-label">MONITORED REPOSITORIES</span>
          <div className="summary-metric-val mono-text" style={{ color: 'var(--accent-primary)' }}>
            {status ? (
              <>
                <AnimatedCounter value={status.monitoredCount} /> / {status.totalRepositories} active
              </>
            ) : (
              '0 / 0 active'
            )}
          </div>
          <span className="summary-metric-sub">Multi-branch commit tracking</span>
        </div>

        <div className="summary-metric-card glass-panel-elevated">
          <span className="summary-metric-label">PUSH EVENTS DETECTED</span>
          <div className="summary-metric-val mono-text">
            <AnimatedCounter value={activityTotalCount || events.length} /> Recorded
          </div>
          <span className="summary-metric-sub">Exact branch-indexed commits</span>
        </div>

        <div className="summary-metric-card glass-panel-elevated">
          <span className="summary-metric-label">POLLING CADENCE</span>
          <div className="summary-metric-val mono-text">
            {status?.pollIntervalSeconds || 30}s Automated
          </div>
          <span className="summary-metric-sub">5m discovery / 30s commit polling</span>
        </div>

        <div className="summary-metric-card glass-panel-elevated">
          <span className="summary-metric-label">GITHUB API QUOTA</span>
          <div className="summary-metric-val mono-text" style={{ color: 'var(--status-success)' }}>
            {status?.rateLimit ? (
              <>
                <AnimatedCounter value={status.rateLimit.remaining} /> / {status.rateLimit.limit}
              </>
            ) : (
              'Healthy'
            )}
          </div>
          <span className="summary-metric-sub">ETag conditional 304 caching</span>
        </div>
      </div>

      {error && (
        <ErrorState
          error={error}
          onRetry={loadData}
          title="Monitoring Synchronization Issue"
        />
      )}

      {/* 3. Repository Workspace Container with Tabs */}
      <div className="card monitoring-table-workspace-card">
        {/* Workspace Navigation Tabs */}
        <div className="monitoring-tabs-bar">
          <div className="console-tabs-group" role="tablist" aria-label="Monitoring views">
            <button
              type="button"
              role="tab"
              aria-selected={activeSubTab === 'repositories'}
              className={`console-tab-btn ${activeSubTab === 'repositories' ? 'active' : ''}`}
              onClick={() => setActiveSubTab('repositories')}
            >
              {activeSubTab === 'repositories' && (
                <motion.div
                  layoutId="monitoring-tab-indicator"
                  className="console-tab-active-indicator"
                  transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                />
              )}
              <Package size={15} strokeWidth={2} />
              <span>Monitored Repositories ({repositories.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeSubTab === 'activity'}
              className={`console-tab-btn ${activeSubTab === 'activity' ? 'active' : ''}`}
              onClick={() => setActiveSubTab('activity')}
            >
              {activeSubTab === 'activity' && (
                <motion.div
                  layoutId="monitoring-tab-indicator"
                  className="console-tab-active-indicator"
                  transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                />
              )}
              <Activity size={15} strokeWidth={2} />
              <span>Live Activity Stream ({activityTotalCount || events.length})</span>
            </button>
          </div>
        </div>

        {/* Tab 1: Monitored Repositories & Branch Management */}
        {activeSubTab === 'repositories' && (
          <div className="monitoring-tab-panel" role="tabpanel">
            {/* Search and Toolbar */}
            <div className="monitoring-search-toolbar">
              <div className="monitoring-search-input-box">
                <Search size={14} strokeWidth={2} className="search-prefix-icon" />
                <input
                  type="text"
                  placeholder="Filter repositories by name or default branch..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="monitoring-search-input"
                  aria-label="Filter repositories"
                />
                {searchTerm && (
                  <button
                    type="button"
                    className="search-clear-icon-btn"
                    onClick={() => setSearchTerm('')}
                    aria-label="Clear search"
                  >
                    <X size={13} strokeWidth={2.5} />
                  </button>
                )}
              </div>
              <span className="monitoring-results-counter mono-text">
                Showing {filteredRepos.length} of {repositories.length} repositories
              </span>
            </div>

            {loading ? (
              <LoadingSkeleton rows={6} height="44px" />
            ) : filteredRepos.length === 0 ? (
              <div className="empty-search-state">
                <AlertCircle size={22} strokeWidth={2} className="muted-icon" />
                <p>No repositories found matching "{searchTerm}".</p>
              </div>
            ) : (
              <div className="monitoring-table-container">
                <table className="enterprise-repo-table" role="table">
                  <thead>
                    <tr>
                      <th scope="col" style={{ width: '28%' }}>REPOSITORY</th>
                      <th scope="col" style={{ width: '8%' }}>VISIBILITY</th>
                      <th scope="col" style={{ width: '10%' }}>DEFAULT</th>
                      <th scope="col" style={{ width: '16%' }}>BRANCHES</th>
                      <th scope="col" style={{ width: '10%' }}>LATEST COMMIT</th>
                      <th scope="col" style={{ width: '9%' }}>LAST POLLED</th>
                      <th scope="col" style={{ width: '9%' }}>MONITORING</th>
                      <th scope="col" style={{ width: '10%', textAlign: 'right' }}>ACTIONS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRepos.map((repo) => {
                      const isOwner = repo.repoOwner.toLowerCase() === (connection?.authenticatedUser?.toLowerCase() || 'yashwanthnavari');
                      const isExpanded = expandedRepoId === repo.id;
                      const repoBranches = branchesByRepoId[repo.id] || [];
                      const isLoadingBranches = loadingBranchesRepoId === repo.id;
                      const branchError = branchErrorByRepoId[repo.id];
                      const monitoredCount = repo.monitoredBranchesCount ?? 1;
                      const totalCount = repo.totalBranchesCount ?? 1;

                      return (
                        <React.Fragment key={repo.id}>
                          <tr className={`enterprise-repo-row ${isExpanded ? 'row-expanded' : ''}`}>
                            <td>
                              <div className="table-repo-col">
                                <span className="repo-name-text" title={repo.fullName}>
                                  {repo.fullName}
                                </span>
                                {!isOwner && (
                                  <span className="repo-collab-badge mono-text">
                                    COLLABORATOR
                                  </span>
                                )}
                              </div>
                            </td>
                            <td>
                              <span className="repo-visibility-pill mono-text">
                                {repo.isPrivate ? (
                                  <>
                                    <Lock size={11} strokeWidth={2} />
                                    <span>private</span>
                                  </>
                                ) : (
                                  <span>public</span>
                                )}
                              </span>
                            </td>
                            <td>
                              <span className="repo-branch-pill mono-text" title="Default branch">
                                <GitBranch size={11} strokeWidth={2} />
                                <span>{repo.defaultBranch}</span>
                              </span>
                            </td>
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                <span
                                  className={`branch-metrics-pill mono-text ${monitoredCount === totalCount ? 'all-monitored' : ''}`}
                                  title={`${monitoredCount} monitored of ${totalCount} discovered branches`}
                                >
                                  <strong>{monitoredCount}</strong>/{totalCount} mon
                                </span>

                                {repo.isBranchDiscoveryTruncated && (
                                  <span
                                    className="branch-truncation-pill"
                                    title="Discovery reached 500-branch boundary limit. Deletion Guard active."
                                  >
                                    Cap (500)
                                  </span>
                                )}

                                <button
                                  type="button"
                                  className={`btn-manage-branches ${isExpanded ? 'active' : ''}`}
                                  onClick={() => handleToggleBranchDrawer(repo)}
                                  aria-expanded={isExpanded}
                                  aria-label={`Manage branches for ${repo.fullName}`}
                                >
                                  <span>Branches</span>
                                  {isExpanded ? <ChevronUp size={12} strokeWidth={2.5} /> : <ChevronDown size={12} strokeWidth={2.5} />}
                                </button>
                              </div>
                            </td>
                            <td>
                              {repo.lastCommitSha ? (
                                <span className="commit-sha-chip mono-text">
                                  {repo.lastCommitSha.substring(0, 7)}
                                </span>
                              ) : (
                                <span className="muted-text mono-text">—</span>
                              )}
                            </td>
                            <td>
                              <span className="table-time-text mono-text nowrap-time">
                                {repo.lastPolledAt
                                  ? new Date(repo.lastPolledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                                  : 'Pending'}
                              </span>
                            </td>
                            <td>
                              {/* Custom Accessible Toggle Switch for Repository */}
                              <button
                                type="button"
                                role="switch"
                                aria-checked={repo.isMonitored}
                                aria-label={`Toggle continuous monitoring for ${repo.fullName}`}
                                disabled={togglingId === repo.id}
                                onClick={() => handleToggle(repo)}
                                className={`custom-switch-btn ${repo.isMonitored ? 'switch-on' : 'switch-off'} ${togglingId === repo.id ? 'switch-disabled' : ''}`}
                              >
                                <span className="switch-track">
                                  <motion.span
                                    className="switch-thumb"
                                    layout
                                    transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                                  />
                                </span>
                                <span className="switch-label-text mono-text">
                                  {repo.isMonitored ? 'Active' : 'Paused'}
                                </span>
                              </button>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <button
                                type="button"
                                className="btn-inspect-action"
                                onClick={() => onInspectRepo(repo.repoOwner, repo.repoName)}
                                title={`Inspect workflow runs for ${repo.fullName}`}
                              >
                                <Eye size={12} strokeWidth={2} />
                                <span>Inspect Runs</span>
                              </button>
                            </td>
                          </tr>

                          {/* Phase 13.1 Step 4: Expandable Branch Management Drawer */}
                          {isExpanded && (
                            <tr className="branch-drawer-row">
                              <td colSpan={8}>
                                <motion.div
                                  className="branch-manager-panel"
                                  initial={{ opacity: 0, height: 0 }}
                                  animate={{ opacity: 1, height: 'auto' }}
                                  exit={{ opacity: 0, height: 0 }}
                                  transition={{ duration: 0.2 }}
                                >
                                  {/* Branch Drawer Header */}
                                  {(() => {
                                    const activeCount = repoBranches.filter((b) => b.status === 'ACTIVE').length;
                                    const deletedCount = repoBranches.filter((b) => b.status === 'DELETED').length;
                                    return (
                                      <div className="branch-manager-header">
                                        <div className="branch-manager-title-group">
                                          <h3 className="branch-manager-heading">
                                            <Sliders size={15} strokeWidth={2.5} style={{ color: 'var(--accent-primary)' }} />
                                            <span>Branch Monitoring Controls · {repo.fullName}</span>
                                          </h3>
                                          <span className="branch-metrics-pill mono-text">
                                            {monitoredCount} of {activeCount || totalCount} active branches monitored
                                          </span>
                                          {deletedCount > 0 && (
                                            <span className="branch-deleted-count-pill mono-text">
                                              {deletedCount} deleted (preserved)
                                            </span>
                                          )}
                                          {repo.isBranchDiscoveryTruncated && (
                                            <span className="branch-truncation-pill">
                                              Truncated at 500 branch boundary
                                            </span>
                                          )}
                                        </div>

                                        <button
                                          type="button"
                                          className="btn-inspect-action"
                                          onClick={() => fetchBranchesForRepo(repo, true)}
                                          disabled={isLoadingBranches}
                                          title="Refresh discovered branches"
                                        >
                                          <RefreshCw size={12} className={isLoadingBranches ? 'spin' : ''} />
                                          <span>Refresh Branches</span>
                                        </button>
                                      </div>
                                    );
                                  })()}

                                  {/* Branch Discovery Truncation Alert */}
                                  {repo.isBranchDiscoveryTruncated && (
                                    <div className="branch-truncation-alert" role="status" data-testid="branch-truncation-alert">
                                      <AlertTriangle size={15} style={{ color: '#D97706', flexShrink: 0 }} />
                                      <div>
                                        <strong>Branch Discovery Cap (500 Branches):</strong> GitHub enumeration boundary reached at 500 branches. DeployPulse Deletion Guard is active: unlisted branches will NOT be marked deleted.
                                      </div>
                                    </div>
                                  )}

                                  {/* Parent Paused Warning Notice */}
                                  {!repo.isMonitored && (
                                    <div className="branch-parent-paused-alert" role="status">
                                      <AlertTriangle size={15} />
                                      <div>
                                        <strong>Parent Repository Paused:</strong> Continuous polling is currently disabled at the repository level. Branch monitoring configurations are preserved, but commits will only be indexed when repository monitoring is enabled.
                                      </div>
                                    </div>
                                  )}

                                  {/* Branch Error Alert with Interactive Retry */}
                                  {branchError && (
                                    <div className="branch-error-alert" role="alert" data-testid="branch-error-alert">
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <AlertCircle size={15} style={{ color: '#DC2626', flexShrink: 0 }} />
                                        <span><strong>Notice:</strong> {branchError}</span>
                                      </div>
                                      <button
                                        type="button"
                                        className="btn-retry-action"
                                        onClick={() => fetchBranchesForRepo(repo, true)}
                                        disabled={isLoadingBranches}
                                      >
                                        <RefreshCw size={11} className={isLoadingBranches ? 'spin' : ''} />
                                        <span>Retry</span>
                                      </button>
                                    </div>
                                  )}

                                  {/* Branch Table, Loading Skeleton or Zero State */}
                                  {isLoadingBranches && repoBranches.length === 0 ? (
                                    <div className="branch-skeleton-container" data-testid="branch-loading-skeleton" style={{ padding: '8px 0' }}>
                                      <div className="skeleton-row" style={{ height: '36px', marginBottom: '8px', borderRadius: '4px' }} />
                                      <div className="skeleton-row" style={{ height: '36px', marginBottom: '8px', borderRadius: '4px' }} />
                                      <div className="skeleton-row" style={{ height: '36px', borderRadius: '4px' }} />
                                    </div>
                                  ) : repoBranches.length === 0 ? (
                                    <div className="branch-zero-state" data-testid="branch-zero-state" style={{ padding: '20px 0', textAlign: 'center' }}>
                                      <GitBranch size={22} className="muted-icon" style={{ margin: '0 auto 8px', display: 'block' }} />
                                      <h4 style={{ margin: '0 0 4px', fontSize: '13px', fontWeight: 600 }}>No branches discovered</h4>
                                      <p style={{ margin: '0 0 12px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                                        No branch records exist yet for this repository. Trigger a discovery cycle to enumerate branches.
                                      </p>
                                      <button
                                        type="button"
                                        className="btn-inspect-action"
                                        onClick={() => fetchBranchesForRepo(repo, true)}
                                        disabled={isLoadingBranches}
                                        style={{ margin: '0 auto' }}
                                      >
                                        <RefreshCw size={12} className={isLoadingBranches ? 'spin' : ''} />
                                        <span>Check Branches</span>
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="branch-table-container">
                                      <table className="enterprise-branch-table">
                                        <thead>
                                          <tr>
                                            <th style={{ width: '26%' }}>BRANCH</th>
                                            <th style={{ width: '12%' }}>STATUS</th>
                                            <th style={{ width: '12%' }}>PROTECTION</th>
                                            <th style={{ width: '22%' }}>AI ANALYSIS POLICY</th>
                                            <th style={{ width: '12%' }}>HEAD COMMIT</th>
                                            <th style={{ width: '16%' }}>MONITORING</th>
                                          </tr>
                                        </thead>
                                        <tbody>
                                          {repoBranches.map((br) => {
                                            const branchKey = `${repo.repoId}:${br.branchName}`;
                                            const isToggling = Boolean(togglingBranchKeys[branchKey]);
                                            const isUpdatingPolicy = Boolean(updatingPolicyBranchKeys[branchKey]);
                                            const isDeleted = br.status === 'DELETED';

                                            return (
                                              <tr key={br.id} className={isDeleted ? 'branch-row-deleted' : ''}>
                                                <td>
                                                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                    <GitBranch size={13} style={{ color: br.isDefault ? 'var(--accent-primary)' : 'var(--text-secondary)' }} />
                                                    <span className="mono-text" style={{ fontWeight: br.isDefault ? 700 : 500, color: isDeleted ? '#94A3B8' : 'inherit' }} title={br.branchName}>
                                                      {br.branchName}
                                                    </span>
                                                  </div>
                                                </td>
                                                <td>
                                                  {br.isDefault ? (
                                                    <span className="branch-badge-default">DEFAULT</span>
                                                  ) : isDeleted ? (
                                                    <span className="branch-badge-deleted" title="Branch deleted on GitHub; historical commit observations are permanently preserved.">
                                                      DELETED
                                                    </span>
                                                  ) : (
                                                    <span className="mono-text" style={{ fontSize: '11px', color: '#15803D' }}>
                                                      ACTIVE
                                                    </span>
                                                  )}
                                                </td>
                                                <td>
                                                  {br.isProtected ? (
                                                    <span className="branch-badge-protected">
                                                      <Shield size={10} />
                                                      <span>PROTECTED</span>
                                                    </span>
                                                  ) : (
                                                    <span className="muted-text mono-text" style={{ fontSize: '11px' }}>
                                                      Standard
                                                    </span>
                                                  )}
                                                </td>
                                                <td>
                                                  <select
                                                    className="branch-policy-select"
                                                    value={br.aiAnalysisPolicy}
                                                    disabled={isUpdatingPolicy || isDeleted}
                                                    onChange={(e) => handleBranchPolicyChange(repo, br, e.target.value as AiAnalysisPolicy)}
                                                    aria-label={`AI analysis policy for branch ${br.branchName}`}
                                                  >
                                                    <option value="DEFAULT_BRANCH_ONLY">DEFAULT_BRANCH_ONLY (Default branch only)</option>
                                                    <option value="ALL_NEW">ALL_NEW (All new commits on branch)</option>
                                                    <option value="MANUAL_ONLY">MANUAL_ONLY (Manual trigger only)</option>
                                                  </select>
                                                </td>
                                                <td>
                                                  {br.lastCommitSha ? (
                                                    <span className="commit-sha-chip mono-text">
                                                      {br.lastCommitSha.substring(0, 7)}
                                                    </span>
                                                  ) : (
                                                    <span className="muted-text mono-text">—</span>
                                                  )}
                                                </td>
                                                <td>
                                                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                    <button
                                                      type="button"
                                                      role="switch"
                                                      aria-checked={br.isMonitored}
                                                      aria-label={`Toggle monitoring for branch ${br.branchName}`}
                                                      disabled={isToggling || isDeleted}
                                                      onClick={() => handleBranchToggle(repo, br)}
                                                      className={`custom-switch-btn ${br.isMonitored ? 'switch-on' : 'switch-off'} ${isToggling || isDeleted ? 'switch-disabled' : ''}`}
                                                    >
                                                      <span className="switch-track">
                                                        <motion.span
                                                          className="switch-thumb"
                                                          layout
                                                          transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                                                        />
                                                      </span>
                                                      <span className="switch-label-text mono-text" style={{ fontSize: '11px' }}>
                                                        {isDeleted ? 'Deleted (Inactive)' : br.isMonitored ? 'Monitored' : 'Disabled'}
                                                      </span>
                                                    </button>

                                                    {br.isMonitored && !repo.isMonitored && (
                                                      <span className="muted-text mono-text" style={{ fontSize: '10px', color: '#D97706' }} title="Parent repository is paused">
                                                        (Paused)
                                                      </span>
                                                    )}
                                                  </div>
                                                </td>
                                              </tr>
                                            );
                                          })}
                                        </tbody>
                                      </table>
                                    </div>
                                  )}
                                </motion.div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Live Activity Stream with Exact Branch Filtering */}
        {activeSubTab === 'activity' && (
          <div className="monitoring-tab-panel" role="tabpanel">
            {/* Phase 13.1 Step 4: Activity Stream Exact Branch Filter Toolbar */}
            <div className="activity-filter-toolbar">
              <div className="activity-filter-controls">
                <div className="activity-filter-group">
                  <Filter size={14} style={{ color: 'var(--text-secondary)' }} />
                  <span className="activity-filter-label">Filter Stream:</span>
                </div>

                <div className="activity-filter-group">
                  <select
                    className="activity-filter-select"
                    value={activityRepoId}
                    onChange={handleActivityRepoChange}
                    aria-label="Filter events by repository"
                  >
                    <option value="">All Repositories</option>
                    {repositories.map((repo) => (
                      <option key={repo.id} value={repo.repoId}>
                        {repo.fullName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="activity-filter-group">
                  <select
                    className="activity-filter-select"
                    value={activityBranch}
                    onChange={handleActivityBranchChange}
                    disabled={activityRepoId === ''}
                    aria-label="Filter events by branch"
                  >
                    <option value="">
                      {activityRepoId === '' ? 'Select repository first' : 'All Branches'}
                    </option>
                    {availableActivityBranches.map((br) => (
                      <option key={br.id} value={br.branchName}>
                        {br.branchName} {br.isDefault ? '(default)' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {(activityRepoId !== '' || activityBranch !== '') && (
                  <button
                    type="button"
                    className="btn-inspect-action"
                    onClick={handleClearActivityFilters}
                  >
                    <X size={12} />
                    <span>Clear Filters</span>
                  </button>
                )}
              </div>

              <div className="activity-filter-group">
                <span className="monitoring-results-counter mono-text">
                  Showing {events.length} of {activityTotalCount} events
                  {activityBranch && ` · Branch: ${activityBranch}`}
                </span>
              </div>
            </div>

            {loadingActivity ? (
              <div style={{ padding: '24px 18px' }}>
                <LoadingSkeleton rows={4} height="52px" />
              </div>
            ) : events.length === 0 ? (
              <div className="empty-search-state">
                <Clock size={22} strokeWidth={2} className="muted-icon" />
                <p>
                  {activityBranch
                    ? `No commit events found on branch "${activityBranch}".`
                    : activityRepoId !== ''
                    ? 'No commit events recorded for this repository.'
                    : 'No push commit events recorded yet. The poller will index commits as changes are pushed.'}
                </p>
              </div>
            ) : (
              <div className="activity-stream-timeline">
                {events.map((evt) => {
                  const hasStats = typeof evt.additions === 'number' && typeof evt.deletions === 'number';

                  return (
                    <motion.div
                      key={evt.id}
                      className="activity-event-card glass-panel-elevated"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <div className="activity-card-top">
                        <div className="activity-repo-badge">
                          <button
                            type="button"
                            className="event-repo-link"
                            onClick={() => onInspectRepo(evt.repoOwner, evt.repoName)}
                          >
                            <GitBranch size={13} strokeWidth={2} />
                            <span>{evt.repoOwner}/{evt.repoName}</span>
                          </button>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          {(evt.allObservedBranches && evt.allObservedBranches.length > 0 ? evt.allObservedBranches : [evt.branch]).filter(Boolean).map((br) => {
                            const isFilteredMatch = activityBranch === br;
                            const isInitial = br === (evt.initialBranch || evt.branch);
                            return (
                              <span
                                key={br}
                                className={`commit-branch-chip mono-text ${isFilteredMatch ? 'branch-chip-matched' : ''} ${isInitial ? 'branch-chip-initial' : 'branch-chip-subsequent'}`}
                              >
                                <GitBranch size={10} />
                                <span>{br}</span>
                                {(evt.allObservedBranches?.length || 0) > 1 && (
                                  <span className="branch-role-tag">{isInitial ? 'initial' : 'observed'}</span>
                                )}
                              </span>
                            );
                          })}

                          {evt.aiStatus === 'COMPLETED' && (
                            <span className="ai-status-badge completed" title="AI analysis completed">
                              <CheckCircle2 size={10} />
                              <span>AI Analyzed</span>
                            </span>
                          )}

                          {evt.aiStatus === 'SKIPPED_QUEUE_FULL' && (
                            <span className="ai-status-badge skipped" title="AI queue capacity reached. Observation preserved; eligible for manual retry.">
                              <AlertCircle size={10} />
                              <span>Queue Full (Preserved)</span>
                            </span>
                          )}

                          {evt.aiStatus === 'FAILED' && (
                            <span className="ai-status-badge failed" title="AI inference failed">
                              <AlertCircle size={10} />
                              <span>AI Failed</span>
                            </span>
                          )}

                          {evt.aiStatus === 'RUNNING' && (
                            <span className="ai-status-badge running" title="AI inference running">
                              <RefreshCw size={10} className="spin" />
                              <span>AI Analyzing</span>
                            </span>
                          )}

                          {evt.aiStatus === 'PENDING' && (
                            <span className="ai-status-badge pending" title="Queued for AI analysis">
                              <Clock size={10} />
                              <span>AI Pending</span>
                            </span>
                          )}

                          <span className="commit-sha-chip mono-text">
                            {evt.commitSha ? evt.commitSha.substring(0, 7) : 'commit'}
                          </span>
                        </div>
                      </div>

                      <p className="activity-commit-msg">
                        {evt.commitMessage ? evt.commitMessage.split('\n')[0] : 'Commit recorded'}
                      </p>

                      <div className="activity-card-bottom">
                        <span className="activity-author mono-text">by {evt.authorName || 'committer'}</span>
                        <div className="activity-right-meta">
                          {hasStats && (
                            <div className="commit-diff-chips mono-text">
                              <span className="diff-chip diff-add">+{evt.additions}</span>
                              <span className="diff-chip diff-del">-{evt.deletions}</span>
                            </div>
                          )}
                          <span className="activity-time mono-text nowrap-time">
                            {new Date(evt.commitTimestamp || evt.createdAt).toLocaleString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                              month: 'short',
                              day: 'numeric'
                            })}
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}

                {/* Pagination Controls */}
                {totalActivityPages > 1 && (
                  <div className="table-pagination-bar" style={{ marginTop: '14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span className="table-time-text mono-text">
                      Page {activityPage} of {totalActivityPages}
                    </span>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        type="button"
                        className="btn-inspect-action"
                        disabled={activityPage <= 1 || loadingActivity}
                        onClick={() => handleActivityPageChange(activityPage - 1)}
                      >
                        Previous
                      </button>
                      <button
                        type="button"
                        className="btn-inspect-action"
                        disabled={activityPage >= totalActivityPages || loadingActivity}
                        onClick={() => handleActivityPageChange(activityPage + 1)}
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
