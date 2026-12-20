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
  FileText,
  ShieldCheck,
  GitCommit,
  ChevronDown,
  ChevronUp,
  Play,
  Square
} from 'lucide-react';
import {
  fetchAiStatus,
  fetchAiAnalyses,
  triggerCommitAnalysis,
  checkOllamaRuntime,
  startOllamaModel,
  stopOllamaRuntime,
  type OllamaCheckResponse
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
import { AiLifecycleWorkbench } from './AiLifecycleWorkbench';
import './ai-intelligence.css';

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
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedAnalysisId, setExpandedAnalysisId] = useState<string | null>(null);

  // Manual Trigger Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [targetOwner, setTargetOwner] = useState('');
  const [targetRepo, setTargetRepo] = useState('');
  const [targetSha, setTargetSha] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [triggerMessage, setTriggerMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [copiedSha, setCopiedSha] = useState<string | null>(null);

  // Ollama Runtime Control Modal
  const [isOllamaModalOpen, setIsOllamaModalOpen] = useState(false);
  const [ollamaChecking, setOllamaChecking] = useState(false);
  const [ollamaStarting, setOllamaStarting] = useState(false);
  const [ollamaStopping, setOllamaStopping] = useState(false);
  const [ollamaCheckInfo, setOllamaCheckInfo] = useState<OllamaCheckResponse | null>(null);
  const [selectedModelInput, setSelectedModelInput] = useState('qwen3.5:9b');
  const [ollamaFeedback, setOllamaFeedback] = useState<{ ok: boolean; text: string } | null>(null);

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

      if (analysesRes.analyses.length > 0 && !expandedAnalysisId) {
        setExpandedAnalysisId(analysesRes.analyses[0].id);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to connect to Releascope AI service');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [expandedAnalysisId]);

  useEffect(() => {
    loadData();
    const timer = setInterval(() => {
      loadData(true);
    }, 15000);
    return () => clearInterval(timer);
  }, [loadData]);

  useEffect(() => {
    if (!isModalOpen && !isOllamaModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isModalOpen && !isSubmitting) setIsModalOpen(false);
        if (isOllamaModalOpen && !ollamaStarting) setIsOllamaModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModalOpen, isSubmitting, isOllamaModalOpen, ollamaStarting]);

  const handleOpenOllamaControl = async () => {
    setOllamaChecking(true);
    setOllamaFeedback(null);
    setIsOllamaModalOpen(true);
    try {
      const check = await checkOllamaRuntime();
      setOllamaCheckInfo(check);
      if (check.availableModels.length > 0) {
        const preferred = check.availableModels.includes(check.activeModel)
          ? check.activeModel
          : check.availableModels[0];
        setSelectedModelInput(preferred);
      } else if (check.activeModel) {
        setSelectedModelInput(check.activeModel);
      }
    } catch (err: unknown) {
      setOllamaFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to check local Ollama runtime.'
      });
    } finally {
      setOllamaChecking(false);
    }
  };

  const handleRunSelectedModel = async (e: React.FormEvent) => {
    e.preventDefault();
    const model = selectedModelInput.trim();
    if (!model) return;
    setOllamaStarting(true);
    setOllamaFeedback(null);
    try {
      const res = await startOllamaModel(model);
      setOllamaFeedback({ ok: true, text: res.message });
      await loadData(true);
      setTimeout(() => {
        setIsOllamaModalOpen(false);
        setOllamaFeedback(null);
      }, 900);
    } catch (err: unknown) {
      setOllamaFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to start selected model.'
      });
    } finally {
      setOllamaStarting(false);
    }
  };

  const handleStopOllama = async () => {
    setOllamaStopping(true);
    setOllamaFeedback(null);
    try {
      const res = await stopOllamaRuntime();
      setOllamaFeedback({ ok: !res.running, text: res.message });
      await loadData(true);
    } catch (err: unknown) {
      setOllamaFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to stop Ollama.'
      });
    } finally {
      setOllamaStopping(false);
    }
  };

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
    if (!targetOwner.trim() || !targetRepo.trim() || !targetSha.trim()) return;

    setIsSubmitting(true);
    setTriggerMessage(null);
    try {
      await triggerCommitAnalysis(targetOwner.trim(), targetRepo.trim(), targetSha.trim(), {
        sync: true,
        forceRefresh: true
      });
      setTriggerMessage({ ok: true, text: `Analysis complete for ${targetSha.trim().slice(0, 7)}.` });
      setTimeout(() => {
        setIsModalOpen(false);
        setTargetSha('');
        setTriggerMessage(null);
        loadData(true);
      }, 1200);
    } catch (err: unknown) {
      setTriggerMessage({
        ok: false,
        text: `Analysis failed: ${err instanceof Error ? err.message : 'Unexpected error occurred'}`
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredAnalyses = analyses.filter((a) => {
    if (selectedRepo !== 'all' && `${a.repoOwner}/${a.repoName}` !== selectedRepo) {
      return false;
    }
    if (severityFilter !== 'all' && !a.findings.some((f) => f.severity === severityFilter)) {
      return false;
    }
    if (statusFilter !== 'all' && a.finalAssessment.status !== statusFilter) {
      return false;
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      const matches =
        a.commitSha.toLowerCase().includes(q) ||
        a.branch.toLowerCase().includes(q) ||
        a.commitSummary.title.toLowerCase().includes(q) ||
        `${a.repoOwner}/${a.repoName}`.toLowerCase().includes(q);
      if (!matches) return false;
    }
    return true;
  });

  const uniqueRepos = Array.from(new Set(analyses.map((a) => `${a.repoOwner}/${a.repoName}`)));

  const getStatusClass = (assessmentStatus: string) => {
    switch (assessmentStatus) {
      case 'READY_TO_SHIP':
        return 'status-ready';
      case 'BLOCKED_BY_FAILURE':
        return 'status-blocked';
      case 'CHANGES_REQUESTED':
        return 'status-changes';
      default:
        return 'status-review';
    }
  };

  const getAssessmentPill = (assessmentStatus: string) => {
    switch (assessmentStatus) {
      case 'READY_TO_SHIP':
        return (
          <span className="ai-assessment-pill pill-ready">
            <CheckCircle2 size={13} strokeWidth={2.5} aria-hidden="true" /> READY TO SHIP
          </span>
        );
      case 'REVIEW_REQUIRED':
        return (
          <span className="ai-assessment-pill pill-review">
            <AlertTriangle size={13} strokeWidth={2.5} aria-hidden="true" /> REVIEW REQUIRED
          </span>
        );
      case 'CHANGES_REQUESTED':
        return (
          <span className="ai-assessment-pill pill-changes">
            <XCircle size={13} strokeWidth={2.5} aria-hidden="true" /> CHANGES REQUESTED
          </span>
        );
      case 'BLOCKED_BY_FAILURE':
        return (
          <span className="ai-assessment-pill pill-blocked">
            <ShieldAlert size={13} strokeWidth={2.5} aria-hidden="true" /> BLOCKED BY CI FAILURE
          </span>
        );
      default:
        return <span className="ai-assessment-pill pill-review">{assessmentStatus}</span>;
    }
  };

  const runtimeOnline = Boolean(status?.runtimeAvailable);
  const activeModel = status?.modelName || 'qwen3.5:9b';

  return (
    <div className="ai-ws" role="main" aria-label="AI Commit Intelligence Workspace">
      {/* 1. Editorial Header & Runtime Telemetry */}
      <section className="ai-header-card">
        <div className="ai-header-top">
          <div>
            <div className="ai-eyebrow">RELEASCOPE / AI COMMIT INTELLIGENCE</div>
            <div className="ai-title-wrap">
              <h1 className="ai-page-title">AI Commit Intelligence</h1>
              <span className={`ai-status-chip ${runtimeOnline ? 'online' : 'offline'}`}>
                <span className="ai-status-dot" aria-hidden="true" />
                {runtimeOnline ? `Ollama Online · ${activeModel}` : `Ollama Offline · ${activeModel}`}
              </span>
            </div>
            <p className="ai-page-subtitle">
              Directional diff-grounded code inspection powered by local Ollama inference, paired with deterministic CI correlation and release policy gates.
            </p>
          </div>

          <div className="ai-header-actions">
            {runtimeOnline ? (
              <button
                type="button"
                className="ai-btn"
                style={{ borderColor: '#FECACA', color: '#B91C1C', background: '#FEF2F2' }}
                onClick={() => void handleStopOllama()}
                disabled={ollamaStopping}
              >
                <Square size={13} aria-hidden="true" />
                <span>{ollamaStopping ? 'Stopping Ollama...' : 'Stop Ollama'}</span>
              </button>
            ) : (
              <button
                type="button"
                className="ai-btn"
                style={{ borderColor: '#A7F3D0', color: '#0F766E', background: '#ECFDF5' }}
                onClick={() => void handleOpenOllamaControl()}
                disabled={ollamaChecking}
              >
                <Play size={13} aria-hidden="true" />
                <span>{ollamaChecking ? 'Checking Ollama...' : 'Run Ollama'}</span>
              </button>
            )}
            <button
              type="button"
              className="ai-btn ai-btn-primary"
              onClick={() => setIsModalOpen(true)}
            >
              <Cpu size={14} aria-hidden="true" />
              <span>Review Commit</span>
            </button>
            <button
              type="button"
              className="ai-btn"
              onClick={handleRefresh}
              disabled={isRefreshing}
              title="Refresh telemetry"
            >
              <RefreshCw size={14} className={isRefreshing ? 'spin-icon' : ''} aria-hidden="true" />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        <div className="ai-kpi-grid">
          <div className="ai-kpi-card">
            <div className="ai-kpi-label">
              <Cpu size={13} aria-hidden="true" /> MODEL RUNTIME
            </div>
            <div className="ai-kpi-value">{activeModel}</div>
            <div className="ai-kpi-sub">
              {runtimeOnline ? (
                <span style={{ color: '#0F766E', fontWeight: 700 }}>Online (127.0.0.1:11434)</span>
              ) : (
                <span style={{ color: '#B45309', fontWeight: 700 }}>Offline (Start local Ollama)</span>
              )}
            </div>
          </div>

          <div className="ai-kpi-card">
            <div className="ai-kpi-label">
              <Layers size={13} aria-hidden="true" /> COMMITS REVIEWED
            </div>
            <div className="ai-kpi-value">{status?.stats.totalAnalyses ?? totalCount}</div>
            <div className="ai-kpi-sub">
              <span>{analyses.filter((a) => a.finalAssessment.status === 'READY_TO_SHIP').length} Ready to Ship</span>
            </div>
          </div>

          <div className="ai-kpi-card">
            <div className="ai-kpi-label">
              <ShieldAlert size={13} aria-hidden="true" /> IDENTIFIED FINDINGS
            </div>
            <div className="ai-kpi-value">{status?.stats.totalFindings ?? 0}</div>
            <div className="ai-kpi-sub">
              <span style={{ color: '#DC2626', fontWeight: 700 }}>{status?.stats.criticalFindings ?? 0} Critical</span>
              <span>·</span>
              <span style={{ color: '#D97706', fontWeight: 700 }}>{status?.stats.highFindings ?? 0} High</span>
              <span>·</span>
              <span>{status?.stats.mediumFindings ?? 0} Med</span>
            </div>
          </div>

          <div className="ai-kpi-card">
            <div className="ai-kpi-label">
              <Radio size={13} aria-hidden="true" /> QUEUE CONCURRENCY
            </div>
            <div className="ai-kpi-value">
              {status?.queue.runningJobs ? 'Active (1)' : 'Idle'}
            </div>
            <div className="ai-kpi-sub">
              <span>{status?.queue.pendingJobs ?? 0} pending in queue</span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Core Assurance Principles */}
      <section className="ai-principles-strip" aria-label="AI Assurance Boundaries">
        <div className="ai-principle-card">
          <div className="ai-principle-icon">
            <Sparkles size={15} aria-hidden="true" />
          </div>
          <div>
            <div className="ai-principle-title">01 · AI Assists</div>
            <p className="ai-principle-desc">
              Local Qwen2.5-Coder inspects directional git patches without external cloud LLM egress.
            </p>
          </div>
        </div>
        <div className="ai-principle-card">
          <div className="ai-principle-icon" style={{ color: '#0F9F8A' }}>
            <ShieldCheck size={15} aria-hidden="true" />
          </div>
          <div>
            <div className="ai-principle-title">02 · Evidence Validates</div>
            <p className="ai-principle-desc">
              47 deterministic rules and GitHub Actions logs override optimistic model assessments.
            </p>
          </div>
        </div>
        <div className="ai-principle-card">
          <div className="ai-principle-icon">
            <GitCommit size={15} aria-hidden="true" />
          </div>
          <div>
            <div className="ai-principle-title">03 · Engineers Decide</div>
            <p className="ai-principle-desc">
              Every remediation patch is validated across 6 safety checks before human review.
            </p>
          </div>
        </div>
      </section>

      {/* 3. Lifecycle AI Intelligence Workbench */}
      <AiLifecycleWorkbench />

      {/* 4. Filter & Search Toolbar */}
      <section className="ai-toolbar" aria-label="Filter commit reviews">
        <div className="ai-toolbar-filters">
          <div className="ai-control-field">
            <label htmlFor="ai-search" className="ai-control-label">Search</label>
            <input
              id="ai-search"
              type="search"
              className="ai-control-input"
              placeholder="SHA, branch, title..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="ai-control-field">
            <label htmlFor="repo-filter" className="ai-control-label">Repository</label>
            <select
              id="repo-filter"
              className="ai-control-input"
              value={selectedRepo}
              onChange={(e) => setSelectedRepo(e.target.value)}
            >
              <option value="all">All Repositories ({analyses.length})</option>
              {uniqueRepos.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>

          <div className="ai-control-field">
            <label htmlFor="severity-filter" className="ai-control-label">Severity</label>
            <select
              id="severity-filter"
              className="ai-control-input"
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

          <div className="ai-control-field">
            <label htmlFor="status-filter" className="ai-control-label">Decision</label>
            <select
              id="status-filter"
              className="ai-control-input"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Decisions</option>
              <option value="READY_TO_SHIP">Ready to Ship</option>
              <option value="REVIEW_REQUIRED">Review Required</option>
              <option value="CHANGES_REQUESTED">Changes Requested</option>
              <option value="BLOCKED_BY_FAILURE">Blocked by CI</option>
            </select>
          </div>
        </div>

        <div className="ai-toolbar-count">
          Showing {filteredAnalyses.length} of {totalCount} commit reviews
        </div>
      </section>

      {/* 4. Analyses Archive & Inspection */}
      {isLoading ? (
        <div className="ai-state-panel">
          <div className="ai-state-icon">
            <RefreshCw size={22} className="spin-icon" aria-hidden="true" />
          </div>
          <h2 className="ai-state-title">Loading Commit Intelligence Archive</h2>
          <p className="ai-state-desc">Querying local SQLite commit reviews and Ollama queue telemetry...</p>
        </div>
      ) : error ? (
        <div className="ai-state-panel" role="alert">
          <div className="ai-state-icon" style={{ color: '#DC2626' }}>
            <AlertTriangle size={22} aria-hidden="true" />
          </div>
          <h2 className="ai-state-title">AI Service Unavailable</h2>
          <p className="ai-state-desc">{error}</p>
          <div className="ai-state-actions">
            <button type="button" className="ai-btn ai-btn-primary" onClick={() => loadData()}>
              Retry Connection
            </button>
          </div>
        </div>
      ) : filteredAnalyses.length === 0 ? (
        <div className="ai-state-panel">
          <div className="ai-state-icon">
            <FileText size={22} aria-hidden="true" />
          </div>
          <h2 className="ai-state-title">No Commit Analyses Found</h2>
          <p className="ai-state-desc">
            {analyses.length === 0
              ? 'Run an on-demand commit review to inspect a GitHub commit diff with local Qwen2.5-Coder, or push new commits to a monitored repository.'
              : 'No stored commit reviews match the current repository, severity, or search filters.'}
          </p>
          <div className="ai-state-actions">
            <button
              type="button"
              className="ai-btn ai-btn-primary"
              onClick={() => setIsModalOpen(true)}
            >
              <Cpu size={14} aria-hidden="true" />
              <span>Trigger On-Demand Review</span>
            </button>
            {analyses.length > 0 && (
              <button
                type="button"
                className="ai-btn"
                onClick={() => {
                  setSelectedRepo('all');
                  setSeverityFilter('all');
                  setStatusFilter('all');
                  setSearchQuery('');
                }}
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="ai-review-list">
          {filteredAnalyses.map((analysis) => {
            const isExpanded = expandedAnalysisId === analysis.id;

            return (
              <article
                key={analysis.id}
                className={`ai-review-card ${getStatusClass(analysis.finalAssessment.status)}`}
              >
                <div
                  className="ai-review-header"
                  onClick={() => setExpandedAnalysisId(isExpanded ? null : analysis.id)}
                  role="button"
                  tabIndex={0}
                  aria-expanded={isExpanded}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setExpandedAnalysisId(isExpanded ? null : analysis.id);
                    }
                  }}
                >
                  <div className="ai-review-left">
                    <div className="ai-review-meta">
                      <span className="ai-repo-tag">
                        {analysis.repoOwner}/{analysis.repoName}:{analysis.branch}
                      </span>
                      <span className="ai-sha-tag">
                        <code>{analysis.commitSha.slice(0, 7)}</code>
                        <button
                          type="button"
                          className="btn-icon-subtle"
                          title="Copy Commit SHA"
                          aria-label="Copy Commit SHA"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCopySha(analysis.commitSha);
                          }}
                        >
                          {copiedSha === analysis.commitSha ? <Check size={12} /> : <Copy size={12} />}
                        </button>
                      </span>
                      {analysis.authorName && (
                        <span style={{ color: '#526077' }}>{analysis.authorName}</span>
                      )}
                    </div>
                    <h3 className="ai-review-title">{analysis.commitSummary.title}</h3>
                  </div>

                  <div className="ai-review-right">
                    {getAssessmentPill(analysis.finalAssessment.status)}
                    <div className="ai-findings-count-badge">
                      {analysis.findings.length === 0 ? (
                        <span className="findings-zero">0 Findings</span>
                      ) : (
                        <span className="findings-positive">{analysis.findings.length} Findings</span>
                      )}
                    </div>
                    <span className="ai-mono" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, color: '#526077' }}>
                      {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                      {isExpanded ? 'Collapse' : 'Inspect'}
                    </span>
                  </div>
                </div>

                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.18 }}
                      className="ai-review-drawer"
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
              </article>
            );
          })}
        </div>
      )}

      {/* 5. Trigger On-Demand Review Modal */}
      {isModalOpen && (
        <div
          className="ai-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ai-modal-heading"
          onClick={() => !isSubmitting && setIsModalOpen(false)}
        >
          <div className="ai-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="ai-modal-top">
              <div>
                <div className="ai-eyebrow" style={{ marginBottom: 4 }}>ON-DEMAND PIPELINE</div>
                <h2 id="ai-modal-heading" className="ai-modal-title">Trigger Commit Review</h2>
              </div>
              <button
                type="button"
                className="btn-icon-subtle"
                aria-label="Close modal"
                onClick={() => !isSubmitting && setIsModalOpen(false)}
              >
                <XCircle size={18} />
              </button>
            </div>

            <form onSubmit={handleTriggerAnalysis}>
              <p className="ai-page-subtitle" style={{ fontSize: 15, marginBottom: 16 }}>
                Fetches the commit diff from GitHub, redacts credentials, runs local Ollama inference, correlates CI logs, and persists evidence to SQLite.
              </p>

              <div className="ai-field">
                <label htmlFor="owner-input">Repository Owner</label>
                <input
                  id="owner-input"
                  type="text"
                  placeholder="e.g. build-bros"
                  value={targetOwner}
                  onChange={(e) => setTargetOwner(e.target.value)}
                  required
                />
              </div>

              <div className="ai-field">
                <label htmlFor="repo-input">Repository Name</label>
                <input
                  id="repo-input"
                  type="text"
                  placeholder="e.g. winter-relief-dispatch"
                  value={targetRepo}
                  onChange={(e) => setTargetRepo(e.target.value)}
                  required
                />
              </div>

              <div className="ai-field">
                <label htmlFor="sha-input">Commit SHA</label>
                <input
                  id="sha-input"
                  type="text"
                  placeholder="40-character or short commit SHA"
                  value={targetSha}
                  onChange={(e) => setTargetSha(e.target.value)}
                  required
                />
              </div>

              {triggerMessage && (
                <div
                  role="status"
                  style={{
                    padding: '10px 12px',
                    borderRadius: 8,
                    fontFamily: '"Courier New", Courier, monospace',
                    fontSize: 12,
                    background: triggerMessage.ok ? '#ECFDF5' : '#FEF2F2',
                    color: triggerMessage.ok ? '#0F766E' : '#B91C1C',
                    border: `1px solid ${triggerMessage.ok ? '#A7F3D0' : '#FECACA'}`
                  }}
                >
                  {triggerMessage.text}
                </div>
              )}

              <div className="ai-modal-actions">
                <button
                  type="button"
                  className="ai-btn"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="ai-btn ai-btn-primary"
                  disabled={isSubmitting || !targetOwner.trim() || !targetRepo.trim() || !targetSha.trim()}
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw size={13} className="spin-icon" aria-hidden="true" />
                      <span>Analyzing with Qwen...</span>
                    </>
                  ) : (
                    <span>Run AI Analysis</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. Ollama Model Selector & Runtime Control Modal */}
      {isOllamaModalOpen && (
        <div
          className="ai-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ollama-modal-heading"
          onClick={() => !ollamaStarting && setIsOllamaModalOpen(false)}
        >
          <div className="ai-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="ai-modal-top">
              <div>
                <div className="ai-eyebrow" style={{ marginBottom: 4 }}>LOCAL LLM RUNTIME</div>
                <h2 id="ollama-modal-heading" className="ai-modal-title">Start Ollama &amp; Select Model</h2>
              </div>
              <button
                type="button"
                className="btn-icon-subtle"
                aria-label="Close Ollama modal"
                onClick={() => !ollamaStarting && setIsOllamaModalOpen(false)}
              >
                <XCircle size={18} />
              </button>
            </div>

            {ollamaChecking ? (
              <div style={{ padding: '20px 0', display: 'flex', alignItems: 'center', gap: 10, fontFamily: '"Courier New", Courier, monospace', fontSize: 13 }}>
                <RefreshCw size={15} className="spin-icon" aria-hidden="true" />
                <span>Checking local Ollama binary, daemon, and installed models...</span>
              </div>
            ) : (
              <form onSubmit={(e) => void handleRunSelectedModel(e)}>
                {ollamaCheckInfo && (
                  <div
                    style={{
                      padding: '10px 12px',
                      borderRadius: 8,
                      background: '#F3F5F8',
                      border: '1px solid #E7E8EC',
                      fontFamily: '"Courier New", Courier, monospace',
                      fontSize: 12,
                      color: '#172033',
                      marginBottom: 14
                    }}
                  >
                    {ollamaCheckInfo.message}
                  </div>
                )}

                {ollamaCheckInfo && ollamaCheckInfo.availableModels.length > 0 && (
                  <div className="ai-field">
                    <label htmlFor="ollama-model-select">Installed Local Models</label>
                    <select
                      id="ollama-model-select"
                      className="ai-control-input"
                      style={{ width: '100%', padding: '9px 12px' }}
                      value={selectedModelInput}
                      onChange={(e) => setSelectedModelInput(e.target.value)}
                    >
                      {ollamaCheckInfo.availableModels.map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="ai-field">
                  <label htmlFor="ollama-model-input">Model Name to Run</label>
                  <input
                    id="ollama-model-input"
                    type="text"
                    placeholder="e.g. qwen3.5:9b"
                    value={selectedModelInput}
                    onChange={(e) => setSelectedModelInput(e.target.value)}
                    required
                  />
                </div>

                {ollamaFeedback && (
                  <div
                    role="status"
                    style={{
                      padding: '10px 12px',
                      borderRadius: 8,
                      fontFamily: '"Courier New", Courier, monospace',
                      fontSize: 12,
                      background: ollamaFeedback.ok ? '#ECFDF5' : '#FEF2F2',
                      color: ollamaFeedback.ok ? '#0F766E' : '#B91C1C',
                      border: `1px solid ${ollamaFeedback.ok ? '#A7F3D0' : '#FECACA'}`
                    }}
                  >
                    {ollamaFeedback.text}
                  </div>
                )}

                <div className="ai-modal-actions">
                  <button
                    type="button"
                    className="ai-btn"
                    onClick={() => setIsOllamaModalOpen(false)}
                    disabled={ollamaStarting}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="ai-btn ai-btn-primary"
                    disabled={ollamaStarting || !selectedModelInput.trim() || (ollamaCheckInfo ? !ollamaCheckInfo.binaryInstalled : false)}
                  >
                    {ollamaStarting ? (
                      <>
                        <RefreshCw size={13} className="spin-icon" aria-hidden="true" />
                        <span>Starting Model...</span>
                      </>
                    ) : (
                      <>
                        <Play size={13} aria-hidden="true" />
                        <span>Run Selected Model</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
