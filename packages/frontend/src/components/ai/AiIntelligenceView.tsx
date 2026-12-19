import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  Cpu,
  Layers,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Copy,
  RefreshCw,
  Check,
  Radio,
  FileText
} from 'lucide-react';
import {
  fetchAiStatus,
  fetchAiAnalyses,
  triggerCommitAnalysis
} from '../../config/api';
import type {
  AiStatusResponse,
  AiCommitAnalysis
} from '@deploypulse/shared';
import { CommitOverviewSection } from './CommitOverviewSection';
import { VerifiedCiEvidenceSection } from './VerifiedCiEvidenceSection';
import { DeterministicFindingsSection } from './DeterministicFindingsSection';
import { AiInterpretationSection } from './AiInterpretationSection';
import { DirectionalDiffSection } from './DirectionalDiffSection';
import { RemediationValidationSection } from './RemediationValidationSection';
import { FinalAssessmentSection } from './FinalAssessmentSection';

export const AiIntelligenceView: React.FC = () => {
  const [status, setStatus] = useState<AiStatusResponse | null>(null);
  const [analyses, setAnalyses] = useState<AiCommitAnalysis[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [selectedRepo, setSelectedRepo] = useState<string>('all');
  const [severityFilter, setSeverityFilter] = useState<string>('all');
  const [expandedAnalysisId, setExpandedAnalysisId] = useState<string | null>(null);

  // Manual Trigger Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [targetOwner, setTargetOwner] = useState('YashwanthNavari');
  const [targetRepo, setTargetRepo] = useState('testingfile');
  const [targetSha, setTargetSha] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [triggerMessage, setTriggerMessage] = useState<string | null>(null);
  const [copiedSha, setCopiedSha] = useState<string | null>(null);

  const loadData = useCallback(async (quiet = false) => {
    if (!quiet) setIsLoading(true);
    setError(null);
    try {
      const [statusRes, analysesRes] = await Promise.all([
        fetchAiStatus(),
        fetchAiAnalyses({ page: 1, perPage: 25 })
      ]);
      setStatus(statusRes);
      setAnalyses(analysesRes.analyses);
      setTotalCount(analysesRes.totalCount);

      // Auto-expand first analysis if none expanded
      if (analysesRes.analyses.length > 0 && !expandedAnalysisId) {
        setExpandedAnalysisId(analysesRes.analyses[0].id);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to connect to DeployPulse AI service');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [expandedAnalysisId]);

  useEffect(() => {
    loadData();
    // Poll every 15s for new background analysis updates
    const timer = setInterval(() => {
      loadData(true);
    }, 15000);
    return () => clearInterval(timer);
  }, [loadData]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    loadData(true);
  };

  const handleCopySha = (sha: string) => {
    navigator.clipboard.writeText(sha);
    setCopiedSha(sha);
    setTimeout(() => setCopiedSha(null), 2000);
  };

  const handleTriggerAnalysis = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetOwner || !targetRepo || !targetSha) return;

    setIsSubmitting(true);
    setTriggerMessage(null);
    try {
      await triggerCommitAnalysis(targetOwner, targetRepo, targetSha.trim(), {
        sync: true,
        forceRefresh: true
      });
      setTriggerMessage(`Analysis complete for ${targetSha.slice(0, 7)}`);
      setTimeout(() => {
        setIsModalOpen(false);
        setTargetSha('');
        setTriggerMessage(null);
        loadData(true);
      }, 1500);
    } catch (err: any) {
      setTriggerMessage(`Analysis failed: ${err?.message || 'Error occurred'}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filter analyses
  const filteredAnalyses = analyses.filter((a) => {
    if (selectedRepo !== 'all' && `${a.repoOwner}/${a.repoName}` !== selectedRepo) {
      return false;
    }
    if (severityFilter !== 'all') {
      const hasSeverity = a.findings.some((f) => f.severity === severityFilter);
      if (!hasSeverity) return false;
    }
    return true;
  });

  // Extract unique repositories
  const uniqueRepos = Array.from(new Set(analyses.map((a) => `${a.repoOwner}/${a.repoName}`)));

  const getAssessmentPill = (status: string) => {
    switch (status) {
      case 'READY_TO_SHIP':
        return (
          <span className="ai-assessment-pill pill-ready">
            <CheckCircle2 size={13} strokeWidth={2.5} /> READY TO SHIP
          </span>
        );
      case 'REVIEW_REQUIRED':
        return (
          <span className="ai-assessment-pill pill-review">
            <AlertTriangle size={13} strokeWidth={2.5} /> REVIEW REQUIRED
          </span>
        );
      case 'CHANGES_REQUESTED':
        return (
          <span className="ai-assessment-pill pill-changes">
            <XCircle size={13} strokeWidth={2.5} /> CHANGES REQUESTED
          </span>
        );
      case 'BLOCKED_BY_FAILURE':
        return (
          <span className="ai-assessment-pill pill-blocked">
            <ShieldAlert size={13} strokeWidth={2.5} /> BLOCKED BY CI FAILURE
          </span>
        );
      default:
        return <span className="ai-assessment-pill pill-review">{status}</span>;
    }
  };

  return (
    <div className="ai-intelligence-workspace" role="main" aria-label="AI Commit Intelligence Workspace">
      {/* 1. Header Hero Banner */}
      <div className="ai-hero-card aurora-card-glow">
        <div className="ai-hero-header">
          <div className="ai-hero-title-group">
            <div className="ai-hero-icon-pill">
              <Sparkles size={20} strokeWidth={2.2} className="ai-sparkle-anim" />
            </div>
            <div>
              <div className="ai-title-row">
                <h1 className="ai-hero-title">AI Commit Intelligence</h1>
                <span className="ai-runtime-pill">
                  <span className="pulse-dot-green" />
                  Qwen2.5-Coder-3B Local LLM
                </span>
              </div>
              <p className="ai-hero-subtitle">
                Autonomous DevSecOps code review, continuous semantic inspection, and deterministic CI correlation.
              </p>
            </div>
          </div>

          <div className="ai-hero-actions">
            <button
              type="button"
              className="btn btn-primary aurora-btn"
              onClick={() => setIsModalOpen(true)}
            >
              <Cpu size={15} strokeWidth={2} />
              Review Commit
            </button>
            <button
              type="button"
              className={`btn btn-secondary ${isRefreshing ? 'btn-loading' : ''}`}
              onClick={handleRefresh}
              disabled={isRefreshing}
              title="Refresh telemetry"
            >
              <RefreshCw size={15} className={isRefreshing ? 'spin-icon' : ''} />
              Refresh
            </button>
          </div>
        </div>

        {/* Telemetry Metric Cards */}
        <div className="ai-metrics-grid">
          <div className="ai-metric-box">
            <div className="ai-metric-label">
              <Cpu size={14} /> MODEL RUNTIME
            </div>
            <div className="ai-metric-value">{status?.modelName || 'qwen2.5-coder:3b'}</div>
            <div className="ai-metric-sub">
              {status?.runtimeAvailable ? (
                <span className="sub-success">Online (127.0.0.1:11434)</span>
              ) : (
                <span className="sub-danger">Offline</span>
              )}
            </div>
          </div>

          <div className="ai-metric-box">
            <div className="ai-metric-label">
              <Layers size={14} /> COMMITS REVIEWED
            </div>
            <div className="ai-metric-value">{status?.stats.totalAnalyses ?? totalCount}</div>
            <div className="ai-metric-sub">
              <span>{analyses.filter(a => a.finalAssessment.status === 'READY_TO_SHIP').length} Ready to Ship</span>
            </div>
          </div>

          <div className="ai-metric-box">
            <div className="ai-metric-label">
              <ShieldAlert size={14} /> IDENTIFIED FINDINGS
            </div>
            <div className="ai-metric-value">{status?.stats.totalFindings ?? 0}</div>
            <div className="ai-metric-sub">
              <span className="sub-critical">{status?.stats.criticalFindings ?? 0} Critical</span>
              <span className="sub-sep">•</span>
              <span className="sub-high">{status?.stats.highFindings ?? 0} High</span>
              <span className="sub-sep">•</span>
              <span className="sub-med">{status?.stats.mediumFindings ?? 0} Med</span>
            </div>
          </div>

          <div className="ai-metric-box">
            <div className="ai-metric-label">
              <Radio size={14} /> QUEUE CONCURRENCY
            </div>
            <div className="ai-metric-value">
              {status?.queue.runningJobs ? 'Active (1)' : 'Idle'}
            </div>
            <div className="ai-metric-sub">
              <span>{status?.queue.pendingJobs ?? 0} pending in queue</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Controls and Filter Bar */}
      <div className="ai-controls-bar aurora-card">
        <div className="ai-filter-group">
          <label htmlFor="repo-filter" className="ai-filter-label">
            Repository:
          </label>
          <select
            id="repo-filter"
            className="ai-select"
            value={selectedRepo}
            onChange={(e) => setSelectedRepo(e.target.value)}
          >
            <option value="all">All Repositories ({analyses.length})</option>
            {uniqueRepos.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        <div className="ai-filter-group">
          <label htmlFor="severity-filter" className="ai-filter-label">
            Severity:
          </label>
          <select
            id="severity-filter"
            className="ai-select"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
          >
            <option value="all">All Severities</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>
        </div>

        <div className="ai-filter-stats">
          Showing {filteredAnalyses.length} of {totalCount} commit reviews
        </div>
      </div>

      {/* 3. Analyses List & Detailed Inspection */}
      {isLoading ? (
        <div className="ai-loading-container aurora-card">
          <RefreshCw size={24} className="spin-icon text-indigo" />
          <p>Querying local AI commit review archive...</p>
        </div>
      ) : error ? (
        <div className="ai-error-container aurora-card">
          <AlertTriangle size={24} className="text-danger" />
          <p>{error}</p>
          <button type="button" className="btn btn-secondary" onClick={() => loadData()}>
            Retry
          </button>
        </div>
      ) : filteredAnalyses.length === 0 ? (
        <div className="ai-empty-container aurora-card">
          <FileText size={32} strokeWidth={1.5} className="text-muted" />
          <h3>No Commit Analyses Found</h3>
          <p>Trigger an on-demand review for any commit or push new commits to your monitored repositories.</p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setTargetSha('2d0303b24623237c0a3234c35a533d91cc797ff4');
              setIsModalOpen(true);
            }}
          >
            Review YashwanthNavari/testingfile
          </button>
        </div>
      ) : (
        <div className="ai-analyses-list">
          {filteredAnalyses.map((analysis) => {
            const isExpanded = expandedAnalysisId === analysis.id;

            return (
              <div
                key={analysis.id}
                className={`ai-analysis-card aurora-card ${isExpanded ? 'card-expanded' : ''}`}
              >
                {/* Header Row */}
                <div
                  className="ai-analysis-summary-row"
                  onClick={() => setExpandedAnalysisId(isExpanded ? null : analysis.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      setExpandedAnalysisId(isExpanded ? null : analysis.id);
                    }
                  }}
                >
                  <div className="ai-summary-left">
                    <div className="ai-repo-branch-pill">
                      <span className="repo-name">{analysis.repoOwner}/{analysis.repoName}</span>
                      <span className="repo-branch">:{analysis.branch}</span>
                    </div>

                    <div className="ai-commit-sha-pill">
                      <code>{analysis.commitSha.slice(0, 7)}</code>
                      <button
                        type="button"
                        className="btn-icon-subtle"
                        title="Copy Commit SHA"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCopySha(analysis.commitSha);
                        }}
                      >
                        {copiedSha === analysis.commitSha ? <Check size={12} /> : <Copy size={12} />}
                      </button>
                    </div>

                    <h3 className="ai-commit-title">{analysis.commitSummary.title}</h3>
                  </div>

                  <div className="ai-summary-right">
                    {getAssessmentPill(analysis.finalAssessment.status)}

                    <div className="ai-findings-count-badge">
                      {analysis.findings.length === 0 ? (
                        <span className="findings-zero">0 Findings</span>
                      ) : (
                        <span className="findings-positive">{analysis.findings.length} Findings</span>
                      )}
                    </div>

                    <span className="ai-expand-indicator">
                      {isExpanded ? 'Collapse' : 'Inspect'}
                    </span>
                  </div>
                </div>

                {/* Expanded Deep Inspection Panel */}
                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2 }}
                      className="ai-analysis-details-drawer"
                    >
                      <CommitOverviewSection analysis={analysis} />
                      <VerifiedCiEvidenceSection analysis={analysis} />
                      <DeterministicFindingsSection analysis={analysis} />
                      <AiInterpretationSection analysis={analysis} />
                      <DirectionalDiffSection analysis={analysis} />
                      <RemediationValidationSection findings={analysis.findings} />
                      <FinalAssessmentSection finalAssessment={analysis.finalAssessment} />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      )}

      {/* 4. Trigger Analysis Modal */}
      {isModalOpen && (
        <div className="ai-modal-backdrop" onClick={() => setIsModalOpen(false)}>
          <div className="ai-modal-card aurora-card" onClick={(e) => e.stopPropagation()}>
            <div className="ai-modal-header">
              <div className="modal-title-group">
                <Sparkles size={18} className="text-indigo" />
                <h2>Trigger On-Demand Commit Review</h2>
              </div>
              <button
                type="button"
                className="btn-icon-subtle"
                onClick={() => setIsModalOpen(false)}
              >
                <XCircle size={18} />
              </button>
            </div>

            <form onSubmit={handleTriggerAnalysis} className="ai-modal-form">
              <p className="modal-instructions">
                Executes end-to-end commit intelligence: pulls diff from GitHub, sanitizes secrets, executes local Qwen2.5-Coder inference, checks CI runner logs, and persists to SQLite.
              </p>

              <div className="form-group">
                <label htmlFor="owner-input">Repository Owner</label>
                <input
                  id="owner-input"
                  type="text"
                  className="ai-input"
                  value={targetOwner}
                  onChange={(e) => setTargetOwner(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="repo-input">Repository Name</label>
                <input
                  id="repo-input"
                  type="text"
                  className="ai-input"
                  value={targetRepo}
                  onChange={(e) => setTargetRepo(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="sha-input">Commit SHA</label>
                <input
                  id="sha-input"
                  type="text"
                  className="ai-input"
                  placeholder="e.g. 2d0303b24623237c0a3234c35a533d91cc797ff4"
                  value={targetSha}
                  onChange={(e) => setTargetSha(e.target.value)}
                  required
                />
              </div>

              {/* Verified demo shortcuts */}
              <div className="demo-shortcuts">
                <span className="demo-shortcuts-label">Verified Demo Commits:</span>
                <button
                  type="button"
                  className="demo-shortcut-pill"
                  onClick={() => {
                    setTargetOwner('YashwanthNavari');
                    setTargetRepo('testingfile');
                    setTargetSha('2d0303b24623237c0a3234c35a533d91cc797ff4');
                  }}
                >
                  Type cast fix (checksum.ts)
                </button>
                <button
                  type="button"
                  className="demo-shortcut-pill"
                  onClick={() => {
                    setTargetOwner('YashwanthNavari');
                    setTargetRepo('testingfile');
                    setTargetSha('e9483acb030acca254542d591c426dbdad45908a');
                  }}
                >
                  Update README (Docs)
                </button>
              </div>

              {triggerMessage && (
                <div className="ai-trigger-status-box">
                  {triggerMessage}
                </div>
              )}

              <div className="ai-modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={isSubmitting || !targetSha}
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw size={14} className="spin-icon" />
                      Analyzing with Qwen...
                    </>
                  ) : (
                    'Run AI Analysis'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
