import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type {
  AnalysisResult,
  FailureCategory,
  Severity,
  AnalysesFilterQuery
} from '@deploypulse/shared';
import { fetchAnalyses, fetchAnalysisById } from '../../config/api';
import { LoadingSkeleton } from '../common/LoadingSkeleton';
import { ErrorState } from '../common/ErrorState';
import { EmptyState } from '../common/EmptyState';
import { MotionButton } from '../common/MotionButton';
import {
  Archive,
  RefreshCw,
  Filter,
  Eye,
  X,
  Terminal,
  CheckCircle2,
  ExternalLink
} from 'lucide-react';

export interface HistoryViewProps {
  onInspectRun?: (owner: string, repo: string, runId: number) => void;
}

export const HistoryView: React.FC<HistoryViewProps> = () => {
  const [analyses, setAnalyses] = useState<AnalysisResult[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const perPage = 15;
  const [totalPages, setTotalPages] = useState(1);
  const [categoryFilter, setCategoryFilter] = useState<FailureCategory | ''>('');
  const [severityFilter, setSeverityFilter] = useState<Severity | ''>('');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedAnalysis, setSelectedAnalysis] = useState<AnalysisResult | null>(null);

  const loadAnalyses = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const query: AnalysesFilterQuery = {
        page,
        perPage,
        sort: sortOrder
      };
      if (categoryFilter) query.failureCategory = categoryFilter;
      if (severityFilter) query.severity = severityFilter;

      const res = await fetchAnalyses(query);
      setAnalyses(res.analyses);
      setTotalCount(res.totalCount);
      setTotalPages(res.totalPages || Math.ceil(res.totalCount / perPage) || 1);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to retrieve analysis history');
    } finally {
      setLoading(false);
    }
  }, [page, perPage, categoryFilter, severityFilter, sortOrder]);

  useEffect(() => {
    loadAnalyses();
  }, [loadAnalyses]);

  const handleOpenDetail = async (id: string) => {
    try {
      const detail = await fetchAnalysisById(id);
      setSelectedAnalysis(detail.analysis);
    } catch {
      const local = analyses.find(a => a.id === id);
      if (local) setSelectedAnalysis(local);
    }
  };

  return (
    <div className="workspace-view editorial-workspace aurora-history-view">
      {/* Header Banner */}
      <div className="card history-header-card glass-panel">
        <div className="history-header-left">
          <div className="history-icon-badge glass-panel-elevated">
            <Archive size={20} strokeWidth={2} />
          </div>
          <div>
            <div className="history-title-row">
              <h1 className="history-main-title">Analysis Archive</h1>
              <span className="badge badge-accent mono-text">SQLite Persistent</span>
            </div>
            <p className="history-subtitle">
              Immutable audit trail of diagnosed CI/CD workflow failures, categorized root causes, and verified runner log evidence.
            </p>
          </div>
        </div>

        <div className="history-header-actions">
          <span className="history-stats-pill mono-text">Total Records: <strong>{totalCount}</strong></span>
          <MotionButton
            variant="secondary"
            size="sm"
            onClick={loadAnalyses}
            disabled={loading}
            icon={<RefreshCw size={13} strokeWidth={2.5} className={loading ? 'animate-spin' : ''} />}
          >
            Refresh
          </MotionButton>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="card history-filters-card glass-panel">
        <div className="filters-group-row">
          <div className="filter-pill-item">
            <Filter size={13} strokeWidth={2} className="filter-label-icon" />
            <label htmlFor="history-cat-filter" className="filter-item-label">Category:</label>
            <select
              id="history-cat-filter"
              className="select-input glass-select"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value as FailureCategory | '');
                setPage(1);
              }}
            >
              <option value="">All Categories</option>
              <option value="DEPENDENCY_ERROR">Dependency Error</option>
              <option value="TEST_FAILURE">Test Failure</option>
              <option value="BUILD_ERROR">Build & Compilation</option>
              <option value="LINT_ERROR">Lint & Formatting</option>
              <option value="DOCKER_ERROR">Docker Build</option>
              <option value="CONFIG_ERROR">Configuration</option>
              <option value="PERMISSION_ERROR">Permission & Auth</option>
              <option value="TIMEOUT_ERROR">Timeout</option>
              <option value="NETWORK_ERROR">Network Error</option>
              <option value="RESOURCE_LIMIT">Resource Limit</option>
              <option value="UNKNOWN">Unknown Fallback</option>
            </select>
          </div>

          <div className="filter-pill-item">
            <label htmlFor="history-sev-filter" className="filter-item-label">Severity:</label>
            <select
              id="history-sev-filter"
              className="select-input glass-select"
              value={severityFilter}
              onChange={(e) => {
                setSeverityFilter(e.target.value as Severity | '');
                setPage(1);
              }}
            >
              <option value="">All Severities</option>
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
          </div>

          <div className="filter-pill-item">
            <label htmlFor="history-sort-filter" className="filter-item-label">Sort:</label>
            <select
              id="history-sort-filter"
              className="select-input glass-select"
              value={sortOrder}
              onChange={(e) => {
                setSortOrder(e.target.value as 'newest' | 'oldest');
                setPage(1);
              }}
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
            </select>
          </div>
        </div>
      </div>

      {/* Content Area */}
      {error && (
        <ErrorState
          error={error}
          onRetry={loadAnalyses}
          title="Archive Unavailable"
        />
      )}

      {loading && !error && (
        <div className="card glass-panel" style={{ padding: '24px' }}>
          <LoadingSkeleton rows={5} height="48px" />
        </div>
      )}

      {!loading && !error && analyses.length === 0 && (
        <EmptyState
          title="No Failure Diagnoses Found"
          description={
            categoryFilter || severityFilter
              ? 'No historical analyses match the currently applied filters. Try resetting the filters above.'
              : 'Zero failure analyses have been run yet. Navigate to the Workflow Explorer or Continuous Monitor to inspect failed runs and trigger deterministic diagnostics.'
          }
        />
      )}

      {!loading && !error && analyses.length > 0 && (
        <div className="card history-table-card glass-panel" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-wrapper">
            <table className="workflow-table">
              <thead>
                <tr>
                  <th scope="col" style={{ width: '22%' }}>WORKFLOW / JOB</th>
                  <th scope="col" style={{ width: '16%' }}>FAILURE CATEGORY</th>
                  <th scope="col" style={{ width: '10%' }}>SEVERITY</th>
                  <th scope="col" style={{ width: '12%' }}>CONFIDENCE</th>
                  <th scope="col" style={{ width: '24%' }}>ROOT CAUSE SUMMARY</th>
                  <th scope="col" style={{ width: '10%' }}>ANALYZED AT</th>
                  <th scope="col" style={{ width: '6%', textAlign: 'right' }}>ACTION</th>
                </tr>
              </thead>
              <tbody>
                {analyses.map((ana) => {
                  return (
                    <tr key={ana.id} className="workflow-table-row">
                      <td>
                        <div className="table-repo-col">
                          <span className="repo-name-text">{ana.workflowName}</span>
                          <span className="commit-meta-sub mono-text">
                            Job: {ana.jobName} · Run #{ana.runId}
                          </span>
                        </div>
                      </td>
                      <td>
                        <span className="badge badge-failure mono-text">{ana.failureCategory}</span>
                      </td>
                      <td>
                        <span className="badge badge-neutral mono-text">{ana.severity}</span>
                      </td>
                      <td>
                        <span className="badge badge-success mono-text">{ana.matchStrength}</span>
                      </td>
                      <td>
                        <div className="table-commit-msg" title={ana.summary}>
                          {ana.summary ? ana.summary.substring(0, 95) : '—'}
                          {ana.summary && ana.summary.length > 95 ? '...' : ''}
                        </div>
                      </td>
                      <td>
                        <span className="mono-text" style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                          {new Date(ana.createdAt).toLocaleDateString([], { month: '2-digit', day: '2-digit', year: 'numeric' })},{' '}
                          {new Date(ana.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                          <MotionButton
                            variant="secondary"
                            size="sm"
                            onClick={() => handleOpenDetail(ana.id)}
                            icon={<Eye size={12} strokeWidth={2} />}
                          >
                            Inspect
                          </MotionButton>
                          {ana.htmlUrl && (
                            <a
                              href={ana.htmlUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn btn-secondary btn-sm"
                              title="View on GitHub"
                              style={{ padding: '6px' }}
                            >
                              <ExternalLink size={12} strokeWidth={2} />
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          <div className="table-pagination">
            <span className="pagination-info mono-text">
              Page <strong>{page}</strong> of <strong>{totalPages}</strong> ({totalCount} total)
            </span>
            <div className="pagination-buttons">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
              >
                Prev
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Analysis Detail Modal */}
      <AnimatePresence>
        {selectedAnalysis && (
          <div
            className="modal-backdrop aurora-drawer-backdrop"
            onClick={() => setSelectedAnalysis(null)}
            role="dialog"
            aria-modal="true"
            aria-labelledby="history-modal-title"
          >
            <motion.div
              className="modal-card editorial-modal glass-panel"
              onClick={(e) => e.stopPropagation()}
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              transition={{ type: 'spring', damping: 28, stiffness: 350 }}
            >
              <div className="modal-header">
                <div>
                  <span className="drawer-run-id mono-text">Diagnostic Record · {selectedAnalysis.id}</span>
                  <h3 id="history-modal-title" className="modal-title">{selectedAnalysis.workflowName}</h3>
                  <div className="drawer-status-line">
                    <span className="badge badge-failure mono-text">{selectedAnalysis.failureCategory}</span>
                    <span className="drawer-meta-divider" />
                    <span className="drawer-branch-tag mono-text">Target Job: {selectedAnalysis.jobName}</span>
                  </div>
                </div>
                <button
                  type="button"
                  className="drawer-close-btn"
                  onClick={() => setSelectedAnalysis(null)}
                  aria-label="Close modal"
                >
                  <X size={18} strokeWidth={2.5} />
                </button>
              </div>

              <div className="modal-body">
                <div className="run-meta-grid">
                  <div className="meta-box glass-panel-elevated">
                    <span className="meta-box-label">Severity Level</span>
                    <span className="meta-box-value mono-text">{selectedAnalysis.severity}</span>
                  </div>
                  <div className="meta-box glass-panel-elevated">
                    <span className="meta-box-label">Rule Match Confidence</span>
                    <span className="meta-box-value mono-text">{selectedAnalysis.matchStrength}</span>
                  </div>
                  <div className="meta-box glass-panel-elevated">
                    <span className="meta-box-label">Target Branch</span>
                    <span className="meta-box-value mono-text">{selectedAnalysis.branch}</span>
                  </div>
                  <div className="meta-box glass-panel-elevated">
                    <span className="meta-box-label">Timestamp</span>
                    <span className="meta-box-value mono-text">{new Date(selectedAnalysis.createdAt).toLocaleString()}</span>
                  </div>
                </div>

                {/* 3-Tier Results in History Modal */}
                <div className="investigation-results-container" style={{ marginTop: '20px' }}>
                  <div className="investigation-report-card glass-panel">
                    {/* Tier 1 */}
                    <div className="tier-section">
                      <div className="tier-header">
                        <span className="tier-badge mono-text">Tier 1</span>
                        <h5>Root Cause Inference</h5>
                      </div>
                      <p className="tier-summary-text">{selectedAnalysis.summary}</p>
                    </div>

                    {/* Tier 2 */}
                    {selectedAnalysis.evidence && selectedAnalysis.evidence.length > 0 && (
                      <div className="tier-section">
                        <div className="tier-header">
                          <span className="tier-badge mono-text">Tier 2</span>
                          <h5>Extracted Runner Log Evidence</h5>
                        </div>
                        <div className="log-evidence-terminal">
                          <div className="terminal-topbar">
                            <Terminal size={12} strokeWidth={2} />
                            <span>Log Snippets</span>
                          </div>
                          <div className="terminal-lines">
                            {selectedAnalysis.evidence.map((ev, i) => (
                              <div key={i} className="log-line-item">
                                <span className="log-line-meta mono-text">Line {ev.lineNumber} {ev.ruleId ? `· [${ev.ruleId}]` : ''}</span>
                                <code className="log-line-code mono-text">{ev.content}</code>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Tier 3 */}
                    {selectedAnalysis.recommendations && selectedAnalysis.recommendations.length > 0 && (
                      <div className="tier-section">
                        <div className="tier-header">
                          <span className="tier-badge mono-text">Tier 3</span>
                          <h5>Recommended Action Plan</h5>
                        </div>
                        <div className="recommendations-box">
                          {selectedAnalysis.recommendations.map((rec, i) => (
                            <div key={i} className="recommendation-item">
                              <CheckCircle2 size={15} strokeWidth={2} className="rec-check-icon" />
                              <span className="recommendation-text">{rec}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
