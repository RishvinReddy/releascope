import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { WorkflowRun } from '@deploypulse/shared';
import { useRepository } from './hooks/useRepository';
import { useWorkflowRuns } from './hooks/useWorkflowRuns';
import { useApplicationHealth } from './hooks/useApplicationHealth';
import { getTabFromPath, getRouteForTab } from './app/navigation';
import { pageVariants } from './app/pageTransitions';
import { DIAGNOSTIC_RULE_CATEGORIES } from './config/diagnosticRules';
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
import { DemoScenarioAction } from './components/demo/DemoScenarioAction';
import { SettingsCenter } from './components/settings/SettingsCenter';
import { CodeStudioPage } from './pages/CodeStudioPage';
import {
  Rocket,
  Check,
  BookOpen,
  ChevronDown
} from 'lucide-react';
import { useRouter } from './router/Router';

export const App: React.FC = () => {
  const { path, navigate } = useRouter();
  const [activeTab, setActiveTab] = useState<NavTab>(() => getTabFromPath(path));
  const [selectedRun, setSelectedRun] = useState<WorkflowRun | null>(null);
  const [expandedRuleCategory, setExpandedRuleCategory] = useState<string | null>('DEP');

  // Synchronize activeTab whenever router path changes (including back/forward history)
  useEffect(() => {
    setActiveTab(getTabFromPath(path));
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

  const toggleRuleCategory = (categoryId: string) => {
    setExpandedRuleCategory((prev) => (prev === categoryId ? null : categoryId));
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
              <RepositorySearch
                onSearch={handleSearch}
                loading={repoLoading}
                currentOwner={owner}
                currentRepo={repo}
              />

              {repoLoading && (
                <div className="repo-loading-card glass-panel">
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

                  <div className="card workflow-explorer-card glass-panel">
                    <div className="explorer-card-header">
                      <div>
                        <h3 className="explorer-card-title">GitHub Actions Workflow Runs</h3>
                        <p className="explorer-card-subtitle">
                          Inspect pipeline executions, filter by status or branch, and drill down into diagnostic failure reports.
                        </p>
                      </div>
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
            <div className="card editorial-workspace glass-panel shell-section-card">
              <div className="shell-section-header">
                <div className="shell-section-title-row">
                  <div className="history-icon-badge glass-panel-elevated">
                    <BookOpen size={20} strokeWidth={2} />
                  </div>
                  <h1 className="workspace-main-title shell-section-title">
                    Diagnostic Methodology & 47-Rule Architecture
                  </h1>
                </div>
              </div>
              <p className="shell-section-subtitle">
                Releascope uses a transparent, deterministic rule-based engine rather than opaque black-box scoring or hallucinated summaries. Every diagnosis maps directly to verified runner log evidence with exact line numbers and deterministic rule IDs.
              </p>
              <div className="methodology-grid">
                {DIAGNOSTIC_RULE_CATEGORIES.map((cat) => {
                  const isExp = expandedRuleCategory === cat.id;
                  return (
                    <motion.div
                      key={cat.id}
                      role="button"
                      tabIndex={0}
                      aria-expanded={isExp}
                      className="card glass-panel-elevated methodology-card"
                      onClick={() => toggleRuleCategory(cat.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          toggleRuleCategory(cat.id);
                        }
                      }}
                      whileHover={{ y: -2 }}
                    >
                      <div className="methodology-card-header">
                        <h3 className="methodology-card-title">{cat.title}</h3>
                        <ChevronDown
                          size={16}
                          className={`methodology-chevron${isExp ? ' expanded' : ''}`}
                          aria-hidden="true"
                        />
                      </div>
                      <p className="methodology-card-desc">{cat.desc}</p>
                      {isExp && (
                        <div className="methodology-rules-list">
                          {cat.rules.map((r) => (
                            <div key={r} className="mono-text methodology-rule-item">
                              <span className="methodology-rule-dot">•</span>
                              <span>{r}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </motion.div>
                  );
                })}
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
            <SettingsCenter />
          </motion.div>
        )}
      </AnimatePresence>
    </AppLayout>
  );
};

export default App;
