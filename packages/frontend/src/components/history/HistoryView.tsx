import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type {
  AnalysisResult,
  FailureCategory,
  Severity,
  AnalysesFilterQuery
} from '@deploypulse/shared';
import { API_BASE_URL, fetchAnalyses, fetchAnalysisById } from '../../config/api';
import { LoadingSkeleton } from '../common/LoadingSkeleton';
import { ErrorState } from '../common/ErrorState';
import { MotionButton } from '../common/MotionButton';
import { DemoScenarioAction } from '../demo/DemoScenarioAction';
import {
  Archive,
  RefreshCw,
  Eye,
  X,
  Terminal,
  CheckCircle2,
  ExternalLink,
  Download,
  Database,
  ShieldAlert,
  ShieldCheck,
  Layers
} from 'lucide-react';
import './history-archive.css';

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
  const [searchQuery, setSearchQuery] = useState('');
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

  useEffect(() => {
    if (!selectedAnalysis) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedAnalysis(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedAnalysis]);

  const handleOpenDetail = async (id: string) => {
    try {
      const detail = await fetchAnalysisById(id);
      setSelectedAnalysis(detail.analysis);
    } catch {
      const local = analyses.find((a) => a.id === id);
      if (local) setSelectedAnalysis(local);
    }
  };

  const visibleAnalyses = analyses.filter((ana) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      ana.workflowName.toLowerCase().includes(q) ||
      ana.jobName.toLowerCase().includes(q) ||
      ana.failureCategory.toLowerCase().includes(q) ||
      (ana.summary || '').toLowerCase().includes(q) ||
      String(ana.runId).includes(q)
    );
  });

  const criticalOrHighCount = analyses.filter(
    (a) => a.severity === 'CRITICAL' || a.severity === 'HIGH'
  ).length;

  return (
    <div className="workspace-view editorial-workspace ha-shell" role="main" aria-label="Analysis Archive">
      {/* 1. Editorial Header & KPI Strip */}
      <section className="ha-header-card">
        <div className="ha-header-top">
          <div>
            <div className="ha-eyebrow">RELEASCOPE / DIAGNOSTIC ARCHIVE</div>
            <div className="ha-title-row">
              <h1 className="ha-title">Analysis Archive</h1>
              <span className="ha-pill">SQLite WAL Persistent</span>
            </div>
            <p className="ha-subtitle">
              Persistent SQLite WAL audit trail of diagnosed CI/CD workflow failures, categorized root causes, and sanitized runner log evidence.
            </p>
          </div>

          <div className="ha-actions">
            <a
              href={`${API_BASE_URL}/settings/data/export`}
              download="releascope-analyses-export.json"
              className="ha-btn"
            >
              <Download size={13} aria-hidden="true" />
              <span>Export JSON</span>
            </a>
            <button
              type="button"
              className="ha-btn ha-btn-primary"
              onClick={() => void loadAnalyses()}
              disabled={loading}
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        <div className="ha-kpi-grid">
          <div className="ha-kpi-card">
            <div className="ha-kpi-label">
              <Layers size={13} aria-hidden="true" /> TOTAL RECORDS
            </div>
            <div className="ha-kpi-value">{totalCount}</div>
            <div className="ha-kpi-sub">Stored in SQLite archive</div>
          </div>

          <div className="ha-kpi-card">
            <div className="ha-kpi-label">
              <ShieldAlert size={13} aria-hidden="true" /> CRITICAL / HIGH
            </div>
            <div className="ha-kpi-value">{criticalOrHighCount}</div>
            <div className="ha-kpi-sub">On current page ({analyses.length} loaded)</div>
          </div>

          <div className="ha-kpi-card">
            <div className="ha-kpi-label">
              <Database size={13} aria-hidden="true" /> PRIMARY STORE
            </div>
            <div className="ha-kpi-value">SQLite WAL</div>
            <div className="ha-kpi-sub">Local transactional persistence</div>
          </div>

          <div className="ha-kpi-card">
            <div className="ha-kpi-label">
              <ShieldCheck size={13} aria-hidden="true" /> EVIDENCE ENGINE
            </div>
            <div className="ha-kpi-value">47 Rules</div>
            <div className="ha-kpi-sub">Secret-redacted log snippets</div>
          </div>
        </div>
      </section>

      {/* 2. Horizontal Filter & Search Toolbar */}
      <section className="ha-toolbar" aria-label="Filter archive records">
        <div className="ha-toolbar-group">
          <div className="ha-field">
            <label htmlFor="history-search" className="ha-field-label">Search</label>
            <input
              id="history-search"
              type="search"
              className="ha-input"
              placeholder="Workflow, job, rule, run ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="ha-field">
            <label htmlFor="history-cat-filter" className="ha-field-label">Category</label>
            <select
              id="history-cat-filter"
              className="ha-input"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value as FailureCategory | '');
                setPage(1);
              }}
            >
              <option value="">All Categories</option>
              <option value="DEPENDENCY_ERROR">Dependency Error</option>
              <option value="TEST_FAILURE">Test Failure</option>
              <option value="BUILD_ERROR">Build &amp; Compilation</option>
              <option value="LINT_ERROR">Lint &amp; Formatting</option>
              <option value="DOCKER_ERROR">Docker Build</option>
              <option value="CONFIG_ERROR">Configuration</option>
              <option value="PERMISSION_ERROR">Permission &amp; Auth</option>
              <option value="TIMEOUT_ERROR">Timeout</option>
              <option value="NETWORK_ERROR">Network Error</option>
              <option value="RESOURCE_LIMIT">Resource Limit</option>
              <option value="UNKNOWN">Unknown Fallback</option>
            </select>
          </div>

          <div className="ha-field">
            <label htmlFor="history-sev-filter" className="ha-field-label">Severity</label>
            <select
              id="history-sev-filter"
              className="ha-input"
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

          <div className="ha-field">
            <label htmlFor="history-sort-filter" className="ha-field-label">Sort</label>
            <select
              id="history-sort-filter"
              className="ha-input"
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

        <div className="ha-count">
          Showing {visibleAnalyses.length} of {totalCount} records
        </div>
      </section>

      {/* 3. Archive Content */}
      {error && (
        <ErrorState
          error={error}
          onRetry={loadAnalyses}
          title="Archive Unavailable"
        />
      )}

      {loading && !error && (
        <div className="ha-empty-card" style={{ alignItems: 'stretch' }}>
          <LoadingSkeleton rows={5} height="48px" />
        </div>
      )}

      {!loading && !error && visibleAnalyses.length === 0 && (
        <section className="ha-empty-card">
          <div className="ha-empty-icon">
            <Archive size={22} strokeWidth={1.8} aria-hidden="true" />
          </div>
          <h2 className="ha-empty-title">No Failure Diagnoses Found</h2>
          <p className="ha-empty-desc">
            {categoryFilter || severityFilter || searchQuery.trim()
              ? 'No archived analyses match the currently applied filters. Reset your filters to view all records.'
              : 'Zero failure analyses have been recorded yet. Inspect a failed workflow run in Workflow Explorer, or load the simulated Winter Relief scenario below to inspect a deterministic diagnosis.'}
          </p>

          {(categoryFilter || severityFilter || searchQuery.trim()) && (
            <button
              type="button"
              className="ha-btn"
              onClick={() => {
                setCategoryFilter('');
                setSeverityFilter('');
                setSearchQuery('');
                setPage(1);
              }}
            >
              Reset Filters
            </button>
          )}

          {!categoryFilter && !severityFilter && !searchQuery.trim() && (
            <div style={{ width: '100%', maxWidth: 760, marginTop: 10, textAlign: 'left' }}>
              <DemoScenarioAction onSeeded={() => void loadAnalyses()} />
            </div>
          )}
        </section>
      )}

      {!loading && !error && visibleAnalyses.length > 0 && (
        <div className="ha-table-card">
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
                {visibleAnalyses.map((ana) => (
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
                ))}
              </tbody>
            </table>
          </div>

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

      {/* 4. Analysis Detail Modal */}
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

                <div className="investigation-results-container" style={{ marginTop: '20px' }}>
                  <div className="investigation-report-card glass-panel">
                    <div className="tier-section">
                      <div className="tier-header">
                        <span className="tier-badge mono-text">Tier 1</span>
                        <h5>Root Cause Inference</h5>
                      </div>
                      <p className="tier-summary-text">{selectedAnalysis.summary}</p>
                    </div>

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
