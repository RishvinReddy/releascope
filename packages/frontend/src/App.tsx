import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { WorkflowRun } from '@deploypulse/shared';
import { useRepository } from './hooks/useRepository';
import { useWorkflowRuns } from './hooks/useWorkflowRuns';
import { useApplicationHealth } from './hooks/useApplicationHealth';
import { getTabFromPath, getRouteForTab } from './app/navigation';
import { pageVariants } from './app/pageTransitions';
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
import { AiCommandCenterPage } from './components/ai-chat/AiCommandCenterPage';
import { LocalAiHubPage } from './components/local-ai/LocalAiHubPage';
import { DemoScenarioAction } from './components/demo/DemoScenarioAction';
import { SettingsCenter } from './components/settings/SettingsCenter';
import { DiagnosticRulesPage } from './components/diagnostics/DiagnosticRulesPage';
import { CodeStudioPage } from './pages/CodeStudioPage';
import { useRouter } from './router/Router';
import { applyRouteSeo } from './seo/seoUtils';

export const App: React.FC = () => {
  const { path, navigate } = useRouter();
  const [activeTab, setActiveTab] = useState<NavTab>(() => getTabFromPath(path));
  const [selectedRun, setSelectedRun] = useState<WorkflowRun | null>(null);

  // Synchronize activeTab whenever router path changes (including back/forward history)
  useEffect(() => {
    setActiveTab(getTabFromPath(path));
    applyRouteSeo({
      title: 'Releascope Console — Software Delivery Intelligence',
      description: 'Releascope application workspace for CI/CD monitoring, diagnostics, Code Studio, and local AI investigation.',
      path,
      robots: 'noindex, nofollow'
    });
  }, [path]);

  const handleSelectTab = (tab: NavTab) => {
    setActiveTab(tab);
    navigate(getRouteForTab(tab));
  };

  // Application Health & GitHub Connection Hook
  const {
    health,
    healthError,
    githubConnection
  } = useApplicationHealth();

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

  const rateLimit = runsRateLimit || repoRateLimit || githubConnection?.rateLimit || null;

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

        {activeTab === 'ai-chat' && (
          <motion.div
            key="ai-chat"
            variants={pageVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className="workspace-motion-wrapper"
          >
            <AiCommandCenterPage />
          </motion.div>
        )}

        {activeTab === 'local-ai' && (
          <motion.div
            key="local-ai"
            variants={pageVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className="workspace-motion-wrapper"
          >
            <LocalAiHubPage />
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
            <div className="workspace-view editorial-workspace we-shell">
              <RepositorySearch
                onSearch={handleSearch}
                loading={repoLoading}
                currentOwner={owner}
                currentRepo={repo}
              />

              {repoLoading && (
                <div className="we-empty-card">
                  <LoadingSkeleton rows={3} height="32px" />
                </div>
              )}

              {repoError && (
                <ErrorState
                  error={repoError}
                  onRetry={() => loadRepository(owner, repo)}
                  title="Repository Inaccessible"
                />
              )}

              {repoInfo && !repoLoading && (
                <>
                  <RepositoryInfo repo={repoInfo} />
                  <MetricsGrid runs={runs} totalHistoryCount={totalCount} />

                  <div className="we-table-card">
                    <div className="we-table-header">
                      <h3 className="we-table-title">GitHub Actions Workflow Runs</h3>
                      <p className="we-table-sub">
                        Inspect pipeline executions, filter by status or branch, and drill down into diagnostic failure reports.
                      </p>
                    </div>

                    <WorkflowFilters
                      conclusion={conclusion}
                      branch={branch}
                      perPage={perPage}
                      onConclusionChange={setConclusion}
                      onBranchChange={setBranch}
                      onPerPageChange={setPerPage}
                      disabled={runsLoading}
                    />

                    {runsError && (
                      <ErrorState
                        error={runsError}
                        onRetry={refreshRuns}
                        title="Failed to retrieve workflow runs"
                      />
                    )}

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

              {!repoInfo && !repoLoading && !repoError && (
                <section className="we-empty-card" aria-labelledby="we-ready-title">
                  <div className="we-empty-header">
                    <div>
                      <div className="we-eyebrow">PIPELINE INTELLIGENCE</div>
                      <h2 id="we-ready-title" className="we-empty-title">Ready to Explore GitHub Actions Pipelines</h2>
                      <p className="we-empty-desc">
                        Enter any public GitHub repository above or select a public benchmark repository below to inspect live workflow runs, job steps, and deterministic failure diagnostics.
                      </p>
                    </div>
                  </div>

                  <div className="we-pillars-grid">
                    <div className="we-pillar">
                      <span className="we-pillar-num">01 · TELEMETRY</span>
                      <h3 className="we-pillar-title">Live GitHub Actions API</h3>
                      <p className="we-pillar-text">
                        Queries real workflow runs with ETag conditional caching and rate-limit awareness — zero fabricated metrics.
                      </p>
                    </div>
                    <div className="we-pillar">
                      <span className="we-pillar-num">02 · GRANULARITY</span>
                      <h3 className="we-pillar-title">Job &amp; Step Inspection</h3>
                      <p className="we-pillar-text">
                        Filter runs by conclusion or branch and drill down into individual job steps, exit codes, and execution durations.
                      </p>
                    </div>
                    <div className="we-pillar">
                      <span className="we-pillar-num">03 · ASSURANCE</span>
                      <h3 className="we-pillar-title">47-Rule Failure Analysis</h3>
                      <p className="we-pillar-text">
                        Redacts secrets from raw CI logs and correlates failures against 47 deterministic diagnostic rules.
                      </p>
                    </div>
                  </div>

                  <div className="we-samples-row">
                    <button type="button" className="we-sample-btn" onClick={() => handleSearch('actions', 'toolkit')}>
                      <span className="we-sample-repo">actions/toolkit</span>
                      <span className="we-sample-note">Official GitHub Actions TypeScript SDK workflows</span>
                    </button>
                    <button type="button" className="we-sample-btn" onClick={() => handleSearch('expressjs', 'express')}>
                      <span className="we-sample-repo">expressjs/express</span>
                      <span className="we-sample-note">Node.js web framework CI matrix runs</span>
                    </button>
                    <button type="button" className="we-sample-btn" onClick={() => handleSearch('vitejs', 'vite')}>
                      <span className="we-sample-repo">vitejs/vite</span>
                      <span className="we-sample-note">Frontend build toolchain CI pipelines</span>
                    </button>
                  </div>
                </section>
              )}

              {selectedRun && (
                <WorkflowDetails
                  owner={owner}
                  repo={repo}
                  run={selectedRun}
                  onClose={() => setSelectedRun(null)}
                />
              )}

              <DemoScenarioAction />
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
            <DiagnosticRulesPage />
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
            <SettingsCenter />
          </motion.div>
        )}
      </AnimatePresence>
    </AppLayout>
  );
};

export default App;
