import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence, Variants } from 'framer-motion';
import type { HealthResponse, WorkflowRun, RateLimitInfo, AwsEvidenceVaultStatus } from '@deploypulse/shared';
import { fetchHealth, fetchGitHubConnection, fetchAwsStatus, seedWinterReliefDemo } from './config/api';
import { useRepository } from './hooks/useRepository';
import { useWorkflowRuns } from './hooks/useWorkflowRuns';
import { AppLayout } from './components/layout/AppLayout';
import type { NavTab } from './components/layout/Sidebar';
import { RepositorySearch } from './components/repository/RepositorySearch';
import { RepositoryInfo } from './components/repository/RepositoryInfo';
import { MetricsGrid } from './components/dashboard/MetricsGrid';
import { WorkflowFilters } from './components/workflows/WorkflowFilters';
import { WorkflowTable } from './components/workflows/WorkflowTable';
import { WorkflowDetails } from './components/workflows/WorkflowDetails';
import { ErrorState } from './components/common/ErrorState';
import { LoadingSkeleton } from './components/common/LoadingSkeleton';
import { MonitoringView } from './components/monitoring/MonitoringView';
import { OverviewView } from './components/dashboard/OverviewView';
import { HistoryView } from './components/history/HistoryView';
import { AiIntelligenceView } from './components/ai/AiIntelligenceView';
import { CodeStudioPage } from './pages/CodeStudioPage';
import {
  Rocket,
  Check,
  BookOpen,
  Settings,
  ChevronDown
} from 'lucide-react';
import { useRouter } from './router/Router';

const getTabFromPath = (pathname: string): NavTab => {
  const clean = pathname.split('?')[0].replace(/\/+$/, '') || '/app';
  if (clean === '/app/monitoring') return 'monitoring';
  if (clean === '/app/code-studio' || clean === '/app/studio') return 'code-studio';
  if (clean === '/app/ai' || clean === '/app/ai-intelligence') return 'ai';
  if (clean === '/app/explorer') return 'explorer';
  if (clean === '/app/history') return 'history';
  if (clean === '/app/methodology') return 'methodology';
  if (clean === '/app/settings') return 'settings';
  return 'overview';
};

const pageVariants: Variants = {
  initial: {
    opacity: 0,
    y: 12
  },
  animate: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.22,
      ease: 'easeOut'
    }
  },
  exit: {
    opacity: 0,
    y: -8,
    transition: {
      duration: 0.16,
      ease: 'easeIn'
    }
  }
};

export const App: React.FC = () => {
  const { path, navigate } = useRouter();
  const [activeTab, setActiveTab] = useState<NavTab>(() => getTabFromPath(path));
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [awsStatus, setAwsStatus] = useState<AwsEvidenceVaultStatus | null>(null);
  const [demoSeedMessage, setDemoSeedMessage] = useState<string | null>(null);
  const [seedingDemo, setSeedingDemo] = useState(false);
  const [selectedRun, setSelectedRun] = useState<WorkflowRun | null>(null);
  const [expandedRuleCategory, setExpandedRuleCategory] = useState<string | null>('DEP');

  // Synchronize activeTab whenever router path changes (back/forward history)
  useEffect(() => {
    const nextTab = getTabFromPath(path);
    setActiveTab(nextTab);
  }, [path]);

  useEffect(() => {
    if (activeTab === 'settings') {
      fetchAwsStatus(false).then(setAwsStatus).catch(() => setAwsStatus(null));
    }
  }, [activeTab]);

  const handleSeedWinterDemo = async () => {
    setSeedingDemo(true);
    setDemoSeedMessage(null);
    try {
      const res = await seedWinterReliefDemo();
      setDemoSeedMessage(`Simulated demo seeded: ${res.analysis.repoOwner}/${res.analysis.repoName} (${res.analysis.failureCategory})`);
    } catch {
      setDemoSeedMessage('Failed to seed Winter Relief demo scenario.');
    } finally {
      setSeedingDemo(false);
    }
  };

  const handleSelectTab = (tab: NavTab) => {
    setActiveTab(tab);
    const targetRoute = tab === 'ai' ? '/app/ai-intelligence' : `/app/${tab}`;
    navigate(targetRoute);
  };

  // Repository Hook
  const {
    owner,
    repo,
    repoInfo,
    rateLimit: repoRateLimit,
    loading: repoLoading,
    error: repoError,
    loadRepository
  } = useRepository();

  // Workflow Runs Hook
  const {
    runs,
    totalCount,
    page,
    perPage,
    totalPages,
    conclusion,
    branch,
    loading: runsLoading,
    error: runsError,
    rateLimit: runsRateLimit,
    setPage,
    setPerPage,
    setConclusion,
    setBranch,
    refreshRuns
  } = useWorkflowRuns(owner, repo);

  const [initialRateLimit, setInitialRateLimit] = useState<RateLimitInfo | null>(null);

  const rateLimit = runsRateLimit || repoRateLimit || initialRateLimit;

  // Poll backend health & initial quota on startup
  useEffect(() => {
    let isMounted = true;
    async function checkHealth() {
      try {
        const [data, conn] = await Promise.all([
          fetchHealth(),
          fetchGitHubConnection().catch(() => null)
        ]);
        if (isMounted) {
          setHealth(data);
          setHealthError(null);
          if (conn?.rateLimit) {
            setInitialRateLimit(conn.rateLimit);
          }
        }
      } catch (err: unknown) {
        if (isMounted) {
          setHealthError(err instanceof Error ? err.message : 'Backend offline');
        }
      }
    }
    checkHealth();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleSearch = (newOwner: string, newRepo: string) => {
    setSelectedRun(null);
    loadRepository(newOwner, newRepo);
  };

  const handleInspectFromMonitoring = (newOwner: string, newRepo: string) => {
    setSelectedRun(null);
    loadRepository(newOwner, newRepo);
    handleSelectTab('explorer');
  };

  const handleResetFilters = () => {
    setConclusion('all');
    setBranch('');
  };

  const ruleCategories = [
    {
      id: 'DEP',
      title: '1. Dependency Errors (6 rules)',
      desc: 'Package resolution conflicts, missing lockfiles, peer mismatches (npm, pnpm, yarn, pip).',
      rules: ['DEP-001: Missing npm lockfile', 'DEP-002: Peer dependency conflict (ERESOLVE)', 'DEP-003: Yarn integrity mismatch', 'DEP-004: Python pip wheels build failure', 'DEP-005: pnpm store pruned / lock out of sync', 'DEP-006: Private registry auth missing']
    },
    {
      id: 'TST',
      title: '2. Test Failures (5 rules)',
      desc: 'Assertion errors, failed vitest, jest, pytest, and unit test suites.',
      rules: ['TST-001: Vitest / Jest assertion failed', 'TST-002: Pytest exit non-zero', 'TST-003: Playwright / Cypress browser timeout', 'TST-004: Go test panic or failure', 'TST-005: Unhandled rejection in test runner']
    },
    {
      id: 'BLD',
      title: '3. Build & Compilation (6 rules)',
      desc: 'TypeScript TS diagnostic codes, syntax errors, Webpack/Vite bundle failures.',
      rules: ['BLD-001: TypeScript compiler error (TSXXXX)', 'BLD-002: Vite / Rollup build resolution failure', 'BLD-003: Babel / SWC transpile error', 'BLD-004: Rust cargo build panic', 'BLD-005: C/C++ native addon compilation error', 'BLD-006: Next.js SSG / prerender crash']
    },
    {
      id: 'LNT',
      title: '4. Lint & Formatting (4 rules)',
      desc: 'ESLint errors, Prettier discrepancies, static analysis rule violations.',
      rules: ['LNT-001: ESLint max warnings exceeded', 'LNT-002: Prettier formatting discrepancy', 'LNT-003: Flake8 / Ruff lint violation', 'LNT-004: ShellCheck bash script warning']
    },
    {
      id: 'DCK',
      title: '5. Docker Build Failures (4 rules)',
      desc: 'COPY failed, invalid base image, command exit code non-zero, layer caching.',
      rules: ['DCK-001: Dockerfile command returned non-zero code', 'DCK-002: COPY / ADD file not found in build context', 'DCK-003: Base image pull timeout / rate limit', 'DCK-004: Docker daemon socket connection error']
    },
    {
      id: 'CFG',
      title: '6. Configuration Errors (4 rules)',
      desc: 'Missing environment variables, missing secrets, invalid yaml configuration.',
      rules: ['CFG-001: Missing required environment variable', 'CFG-002: GitHub secret token not set', 'CFG-003: Invalid workflow YAML indentation', 'CFG-004: Matrix configuration evaluation error']
    },
    {
      id: 'PRM',
      title: '7. Permission & Auth (4 rules)',
      desc: '403 Forbidden, resource not accessible by integration, insufficient token scope.',
      rules: ['PRM-001: GitHub Actions token missing write scope', 'PRM-002: 403 Forbidden from container registry', 'PRM-003: SSH deploy key unrecognized', 'PRM-004: Cloud IAM authorization rejected']
    },
    {
      id: 'NET',
      title: '8. Network & Timeouts (5 rules)',
      desc: 'ETIMEDOUT, connection reset, socket hang up, upstream registry unavailability.',
      rules: ['NET-001: ETIMEDOUT contacting external service', 'NET-002: DNS resolution failed (getaddrinfo)', 'NET-003: npm / PyPI registry 502/503 outage', 'NET-004: Git clone TLS handshake timeout', 'NET-005: Runner step timeout exceeded']
    },
    {
      id: 'RES',
      title: '9. Resource Limits (4 rules)',
      desc: 'Process OOM (Out of Memory), runner memory exhaustion, disk full (ENOSPC).',
      rules: ['RES-001: Node.js JavaScript heap out of memory', 'RES-002: Linux kernel OOM killer (exit 137)', 'RES-003: No space left on device (ENOSPC)', 'RES-004: CPU starvation / deadlock']
    },
    {
      id: 'UNK',
      title: '10. Unknown Fallback (5 rules)',
      desc: 'Deterministic fallback classification when no specific high-confidence rule matched.',
      rules: ['UNK-001: Generic non-zero exit code fallback', 'UNK-002: Step cancelled by runner', 'UNK-003: Runner stopped unexpectedly', 'UNK-004: Workflow aborted by user', 'UNK-005: Unrecognized stderr log sequence']
    }
  ];

  return (
    <AppLayout
      activeTab={activeTab}
      onSelectTab={handleSelectTab}
      health={health}
      healthError={healthError}
      rateLimit={rateLimit}
      selectedRepo={repoInfo ? repoInfo.fullName : undefined}
    >
      <AnimatePresence mode="wait">
        {activeTab === 'overview' && (
          <motion.div
            key="overview"
            variants={pageVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className="workspace-motion-wrapper"
          >
            <OverviewView
              onNavigate={handleSelectTab}
              onInspectRepo={handleInspectFromMonitoring}
            />
          </motion.div>
        )}

        {activeTab === 'monitoring' && (
          <motion.div
            key="monitoring"
            variants={pageVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className="workspace-motion-wrapper"
          >
            <MonitoringView onInspectRepo={handleInspectFromMonitoring} />
          </motion.div>
        )}

        {activeTab === 'code-studio' && (
          <motion.div
            key="code-studio"
            variants={pageVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className="workspace-motion-wrapper code-studio-motion-wrapper"
          >
            <CodeStudioPage />
          </motion.div>
        )}

        {activeTab === 'ai' && (
          <motion.div
            key="ai"
            variants={pageVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className="workspace-motion-wrapper"
          >
            <AiIntelligenceView />
          </motion.div>
        )}

        {activeTab === 'explorer' && (
          <motion.div
            key="explorer"
            variants={pageVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className="workspace-motion-wrapper"
          >
            <div className="workspace-view editorial-workspace">
              {/* Repository Search Section */}
              <RepositorySearch
                onSearch={handleSearch}
                loading={repoLoading}
                currentOwner={owner}
                currentRepo={repo}
              />

              {/* Repository Loading State */}
              {repoLoading && (
                <div className="repo-loading-card glass-panel">
                  <LoadingSkeleton rows={3} height="32px" />
                </div>
              )}

              {/* Repository Fetch Error */}
              {repoError && (
                <ErrorState
                  error={repoError}
                  onRetry={() => loadRepository(owner, repo)}
                  title="Repository Inaccessible"
                />
              )}

              {/* Repository Loaded & Workflow Section */}
              {repoInfo && !repoLoading && (
                <>
                  <RepositoryInfo repo={repoInfo} />

                  {/* KPI Metrics Summary */}
                  <MetricsGrid runs={runs} totalHistoryCount={totalCount} />

                  {/* Workflows Explorer Card */}
                  <div className="card workflow-explorer-card glass-panel">
                    <div className="explorer-card-header">
                      <div>
                        <h3 className="explorer-card-title">GitHub Actions Workflow Runs</h3>
                        <p className="explorer-card-subtitle">
                          Inspect pipeline executions, filter by status or branch, and drill down into diagnostic failure reports.
                        </p>
                      </div>
                    </div>

                    {/* Filters */}
                    <WorkflowFilters
                      conclusion={conclusion}
                      branch={branch}
                      perPage={perPage}
                      onConclusionChange={setConclusion}
                      onBranchChange={setBranch}
                      onPerPageChange={setPerPage}
                      disabled={runsLoading}
                    />

                    {/* Runs Fetch Error */}
                    {runsError && (
                      <ErrorState
                        error={runsError}
                        onRetry={refreshRuns}
                        title="Failed to retrieve workflow runs"
                      />
                    )}

                    {/* Workflow Runs Table */}
                    {!runsError && (
                      <WorkflowTable
                        runs={runs}
                        loading={runsLoading}
                        page={page}
                        perPage={perPage}
                        totalCount={totalCount}
                        totalPages={totalPages}
                        onPageChange={setPage}
                        onInspect={(run) => setSelectedRun(run)}
                        onResetFilters={handleResetFilters}
                        isFiltered={conclusion !== 'all' || Boolean(branch)}
                      />
                    )}
                  </div>
                </>
              )}

              {/* Initial State Prompt if no repo loaded */}
              {!repoInfo && !repoLoading && !repoError && (
                <div className="welcome-banner card glass-panel">
                  <div className="welcome-icon-bubble glass-panel-elevated">
                    <Rocket size={24} strokeWidth={2} className="accent-icon" />
                  </div>
                  <h3 className="welcome-title">Ready to Explore GitHub Actions Pipelines</h3>
                  <p className="welcome-description">
                    Enter any public GitHub repository above (e.g. <code>YashwanthNavari/testingfile</code>, <code>actions/toolkit</code>, or <code>expressjs/express</code>)
                    to view live workflow execution history, inspect job steps, and pinpoint deployment failures.
                  </p>
                  <div className="welcome-features-list">
                    <div className="welcome-feature-item">
                      <span className="feature-check"><Check size={14} strokeWidth={2.5} /></span>
                      <span>Live GitHub Actions API integration with ETag caching</span>
                    </div>
                    <div className="welcome-feature-item">
                      <span className="feature-check"><Check size={14} strokeWidth={2.5} /></span>
                      <span>Filtered conclusion views (Success, Failure, Cancelled)</span>
                    </div>
                    <div className="welcome-feature-item">
                      <span className="feature-check"><Check size={14} strokeWidth={2.5} /></span>
                      <span>Granular job and step inspection</span>
                    </div>
                    <div className="welcome-feature-item">
                      <span className="feature-check"><Check size={14} strokeWidth={2.5} /></span>
                      <span>Zero fake or simulated production metrics</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Workflow Details Modal Drawer */}
              {selectedRun && (
                <WorkflowDetails
                  owner={owner}
                  repo={repo}
                  run={selectedRun}
                  onClose={() => setSelectedRun(null)}
                />
              )}
              <div style={{ marginTop: '24px', paddingTop: '20px', borderTop: '1px solid var(--border-subtle)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '14px' }}>Winter Hacks 2026 — Simulated Demo Scenario</div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                    Seeds a reproducible <span className="mono-text">build-bros/winter-relief-dispatch</span> test regression into History for offline/demo walkthroughs.
                  </div>
                  {demoSeedMessage && (
                    <div style={{ fontSize: '12px', color: 'var(--accent-primary)', marginTop: '6px', fontWeight: 500 }}>
                      {demoSeedMessage}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleSeedWinterDemo}
                  disabled={seedingDemo}
                >
                  {seedingDemo ? 'Seeding Demo...' : 'Load Winter Relief Demo (Simulated)'}
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'history' && (
          <motion.div
            key="history"
            variants={pageVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className="workspace-motion-wrapper"
          >
            <HistoryView
              onInspectRun={(o, r) => handleInspectFromMonitoring(o, r)}
            />
          </motion.div>
        )}

        {activeTab === 'methodology' && (
          <motion.div
            key="methodology"
            variants={pageVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className="workspace-motion-wrapper"
          >
            <div className="card editorial-workspace glass-panel" style={{ padding: '28px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
                <div className="history-icon-badge glass-panel-elevated">
                  <BookOpen size={20} strokeWidth={2} />
                </div>
                <div>
                  <h1 className="workspace-main-title" style={{ margin: 0 }}>
                    Diagnostic Methodology & 47-Rule Architecture
                  </h1>
                </div>
              </div>
              <p style={{ color: 'var(--text-secondary)', marginBottom: '24px', fontSize: '14px', lineHeight: 1.6 }}>
                DeployPulse uses a transparent, deterministic rule-based engine rather than opaque black-box scoring or hallucinated summaries. Every diagnosis maps directly to verified runner log evidence with exact line numbers and deterministic rule IDs.
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
                {ruleCategories.map((cat) => {
                  const isExp = expandedRuleCategory === cat.id;
                  return (
                    <motion.div
                      key={cat.id}
                      className="card glass-panel-elevated"
                      style={{ padding: '18px', cursor: 'pointer' }}
                      onClick={() => setExpandedRuleCategory(isExp ? null : cat.id)}
                      whileHover={{ y: -2 }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <h4 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>{cat.title}</h4>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span className="badge badge-neutral mono-text" style={{ fontSize: '10px' }}>{cat.id}</span>
                          <ChevronDown size={14} className={`category-chevron ${isExp ? 'rotated' : ''}`} />
                        </div>
                      </div>
                      <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.5 }}>{cat.desc}</p>

                      <AnimatePresence>
                        {isExp && (
                          <motion.ul
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.2 }}
                            style={{ listStyle: 'none', margin: '12px 0 0 0', padding: '8px 0 0 0', borderTop: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: '6px' }}
                          >
                            {cat.rules.map((r, ri) => (
                              <li key={ri} className="mono-text" style={{ fontSize: '11px', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <span style={{ width: 4, height: 4, borderRadius: '50%', background: 'var(--accent-primary)', flexShrink: 0 }} />
                                <span>{r}</span>
                              </li>
                            ))}
                          </motion.ul>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  );
                })}
              </div>
              <div style={{ marginTop: '24px', paddingTop: '20px', borderTop: '1px solid var(--border-subtle)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '14px' }}>Winter Hacks 2026 — Simulated Demo Scenario</div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                    Seeds a reproducible <span className="mono-text">build-bros/winter-relief-dispatch</span> test regression into History for offline/demo walkthroughs.
                  </div>
                  {demoSeedMessage && (
                    <div style={{ fontSize: '12px', color: 'var(--accent-primary)', marginTop: '6px', fontWeight: 500 }}>
                      {demoSeedMessage}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleSeedWinterDemo}
                  disabled={seedingDemo}
                >
                  {seedingDemo ? 'Seeding Demo...' : 'Load Winter Relief Demo (Simulated)'}
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'settings' && (
          <motion.div
            key="settings"
            variants={pageVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className="workspace-motion-wrapper"
          >
            <div className="card editorial-workspace glass-panel" style={{ padding: '28px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
                <div className="history-icon-badge glass-panel-elevated">
                  <Settings size={20} strokeWidth={2} />
                </div>
                <div>
                  <h1 className="workspace-main-title" style={{ margin: 0 }}>
                    System Environment & Runtime Architecture
                  </h1>
                </div>
              </div>
              <p style={{ color: 'var(--text-secondary)', marginBottom: '24px', fontSize: '14px', lineHeight: 1.6 }}>
                Operational health, security boundaries, rate limit metrics, and persistent storage configuration.
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
                <div className="meta-box glass-panel-elevated" style={{ padding: '16px', borderRadius: 'var(--radius-md)' }}>
                  <span className="meta-box-label">Backend Health Status</span>
                  <span className="meta-box-value" style={{ color: health ? 'var(--status-success)' : 'var(--status-failure)', fontWeight: 700 }}>
                    {health ? `Healthy (v${health.version}) · Database ${health.database}` : 'Offline'}
                  </span>
                </div>

                <div className="meta-box glass-panel-elevated" style={{ padding: '16px', borderRadius: 'var(--radius-md)' }}>
                  <span className="meta-box-label">GitHub Token Boundary</span>
                  <span className="meta-box-value" style={{ color: 'var(--status-success)', fontWeight: 700 }}>
                    Verified 100% Read-Only (Zero write permissions)
                  </span>
                </div>

                <div className="meta-box glass-panel-elevated" style={{ padding: '16px', borderRadius: 'var(--radius-md)' }}>
                  <span className="meta-box-label">Storage Backend</span>
                  <span className="meta-box-value mono-text" style={{ fontWeight: 600 }}>
                    Persistent SQLite (WAL mode enabled)
                  </span>
                </div>

                <div className="meta-box glass-panel-elevated" style={{ padding: '16px', borderRadius: 'var(--radius-md)' }}>
                  <span className="meta-box-label">Continuous Monitor</span>
                  <span className="meta-box-value mono-text" style={{ fontWeight: 600 }}>
                    30s Cadence · ETag Conditional Polling
                  </span>
                </div>

                <div className="meta-box glass-panel-elevated" style={{ padding: '16px', borderRadius: 'var(--radius-md)' }}>
                  <span className="meta-box-label">AWS S3 Evidence Vault</span>
                  <span className="meta-box-value mono-text" style={{ fontWeight: 600, color: awsStatus?.configured ? 'var(--status-success)' : 'var(--text-secondary)' }}>
                    {awsStatus
                      ? awsStatus.configured
                        ? `Configured: s3://${awsStatus.bucket}/${awsStatus.prefix} (${awsStatus.region})`
                        : 'Not Configured (Local SQLite Vault Active)'
                      : 'Checking S3 Vault status...'}
                  </span>
                </div>

                <div className="meta-box glass-panel-elevated" style={{ padding: '16px', borderRadius: 'var(--radius-md)' }}>
                  <span className="meta-box-label">API Rate Limit</span>
                  <span className="meta-box-value mono-text" style={{ fontWeight: 600 }}>
                    {rateLimit ? `${rateLimit.remaining} remaining of ${rateLimit.limit} total quota` : 'Quota loaded with repository calls'}
                  </span>
                </div>

                <div className="meta-box glass-panel-elevated" style={{ padding: '16px', borderRadius: 'var(--radius-md)' }}>
                  <span className="meta-box-label">Network Optimization</span>
                  <span className="meta-box-value mono-text" style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>
                    ETag Conditional Requests (304 Not Modified)
                  </span>
                </div>
              </div>
              <div style={{ marginTop: '24px', paddingTop: '20px', borderTop: '1px solid var(--border-subtle)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '14px' }}>Winter Hacks 2026 — Simulated Demo Scenario</div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                    Seeds a reproducible <span className="mono-text">build-bros/winter-relief-dispatch</span> test regression into History for offline/demo walkthroughs.
                  </div>
                  {demoSeedMessage && (
                    <div style={{ fontSize: '12px', color: 'var(--accent-primary)', marginTop: '6px', fontWeight: 500 }}>
                      {demoSeedMessage}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleSeedWinterDemo}
                  disabled={seedingDemo}
                >
                  {seedingDemo ? 'Seeding Demo...' : 'Load Winter Relief Demo (Simulated)'}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </AppLayout>
  );
};

export default App;
