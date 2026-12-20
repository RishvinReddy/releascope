import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import type { WorkflowRun, AnalysisResult } from '@deploypulse/shared';
import { useWorkflowJobs } from '../../hooks/useWorkflowJobs';
import {
  analyzeWorkflowRun,
  runIncidentIntelligence,
  runReleaseReadinessAdvisor,
  type AiOrchestrationEnvelope,
  type IncidentIntelligenceData,
  type ReleaseReadinessData
} from '../../config/api';
import { AiAdvisoryCard } from '../ai/AiAdvisoryCard';
import { StatusBadge } from '../common/StatusBadge';
import { JobCard } from './JobCard';
import { LoadingSkeleton } from '../common/LoadingSkeleton';
import { ErrorState } from '../common/ErrorState';
import { MotionButton } from '../common/MotionButton';
import {
  X,
  GitBranch,
  ExternalLink,
  ShieldAlert,
  Terminal,
  CheckCircle2,
  SearchCode
} from 'lucide-react';

export interface WorkflowDetailsProps {
  owner: string;
  repo: string;
  run: WorkflowRun;
  onClose: () => void;
}

export const WorkflowDetails: React.FC<WorkflowDetailsProps> = ({
  owner,
  repo,
  run,
  onClose
}) => {
  const { jobs, loading, error, loadJobs } = useWorkflowJobs();
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analyses, setAnalyses] = useState<AnalysisResult[]>([]);
  const [aiIncidentLoading, setAiIncidentLoading] = useState(false);
  const [aiIncident, setAiIncident] = useState<AiOrchestrationEnvelope<IncidentIntelligenceData> | null>(null);
  const [aiReadinessLoading, setAiReadinessLoading] = useState(false);
  const [aiReadiness, setAiReadiness] = useState<AiOrchestrationEnvelope<ReleaseReadinessData> | null>(null);

  useEffect(() => {
    loadJobs(owner, repo, run.id);
  }, [owner, repo, run.id, loadJobs]);

  // Handle ESC key to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleRunAnalysis = async () => {
    try {
      setAnalyzing(true);
      setAnalysisError(null);
      const res = await analyzeWorkflowRun(owner, repo, run.id);
      setAnalyses(res.analyses);
    } catch (err: unknown) {
      setAnalysisError(err instanceof Error ? err.message : 'Failure analysis failed');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleAiIncident = async () => {
    setAiIncidentLoading(true);
    try {
      const primary = analyses[0];
      const res = await runIncidentIntelligence({
        owner,
        repo,
        runId: run.id,
        workflowName: run.name,
        jobName: primary?.jobName || jobs.find((j) => j.conclusion === 'failure')?.name,
        analysisId: primary?.id,
        logExcerpt: primary?.summary || `Workflow ${run.name} concluded with ${run.conclusion || run.status}.`
      });
      setAiIncident(res);
    } catch (err: unknown) {
      setAiIncident({
        capability: 'incident-intelligence',
        aiGenerated: true,
        advisoryOnly: true,
        model: '',
        generatedAt: new Date().toISOString(),
        latencyMs: 0,
        status: 'OLLAMA_UNAVAILABLE',
        data: null,
        error: err instanceof Error ? err.message : 'AI Incident Intelligence request failed.'
      });
    } finally {
      setAiIncidentLoading(false);
    }
  };

  const handleAiReadiness = async () => {
    setAiReadinessLoading(true);
    try {
      const primary = analyses[0];
      const res = await runReleaseReadinessAdvisor({
        owner,
        repo,
        ciStatus: (run.conclusion || run.status || 'UNKNOWN').toUpperCase(),
        policyDecision: run.conclusion === 'failure' ? 'BLOCKED' : 'PENDING_REVIEW',
        analysisId: primary?.id
      });
      setAiReadiness(res);
    } catch (err: unknown) {
      setAiReadiness({
        capability: 'release-readiness',
        aiGenerated: true,
        advisoryOnly: true,
        model: '',
        generatedAt: new Date().toISOString(),
        latencyMs: 0,
        status: 'OLLAMA_UNAVAILABLE',
        data: null,
        error: err instanceof Error ? err.message : 'Release Readiness Advisor request failed.'
      });
    } finally {
      setAiReadinessLoading(false);
    }
  };

  const durationText = run.durationSeconds !== null
    ? run.durationSeconds >= 60
      ? `${Math.floor(run.durationSeconds / 60)}m ${run.durationSeconds % 60}s`
      : `${run.durationSeconds}s`
    : '—';

  const failedJobsCount = jobs.filter(j => j.conclusion === 'failure').length;

  return (
    <div
      className="modal-backdrop aurora-drawer-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <motion.div
        className="workflow-drawer editorial-drawer aurora-drawer glass-panel"
        onClick={(e) => e.stopPropagation()}
        initial={{ x: '100%', opacity: 0.5 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: '100%', opacity: 0 }}
        transition={{ type: 'spring', damping: 32, stiffness: 350 }}
      >
        {/* Header */}
        <div className="drawer-header">
          <div className="drawer-title-group">
            <span className="drawer-run-id mono-text">Run #{run.runNumber} · ID: {run.id}</span>
            <h2 id="modal-title" className="drawer-title">{run.name}</h2>
            <div className="drawer-status-line">
              <StatusBadge status={run.status} conclusion={run.conclusion} />
              <span className="drawer-meta-divider" />
              <span className="drawer-branch-tag mono-text">
                <GitBranch size={12} strokeWidth={2} />
                <span>{run.branch}</span>
              </span>
            </div>
          </div>
          <button
            type="button"
            className="drawer-close-btn"
            onClick={onClose}
            aria-label="Close details drawer"
          >
            <X size={18} strokeWidth={2.5} />
          </button>
        </div>

        {/* Content Body */}
        <div className="drawer-body">
          {/* Metadata Grid */}
          <div className="run-meta-grid">
            <div className="meta-box glass-panel-elevated">
              <span className="meta-box-label">Trigger Event</span>
              <span className="meta-box-value mono-text">{run.event}</span>
            </div>
            <div className="meta-box glass-panel-elevated">
              <span className="meta-box-label">Author</span>
              <span className="meta-box-value">{run.author}</span>
            </div>
            <div className="meta-box glass-panel-elevated">
              <span className="meta-box-label">Duration</span>
              <span className="meta-box-value mono-text">{durationText}</span>
            </div>
            <div className="meta-box glass-panel-elevated">
              <span className="meta-box-label">Created</span>
              <span className="meta-box-value mono-text">
                {new Date(run.createdAt).toLocaleString()}
              </span>
            </div>
            <div className="meta-box full-width glass-panel-elevated">
              <span className="meta-box-label">Commit Checkpoint</span>
              <div className="meta-commit-row">
                <code className="commit-sha-code mono-text">{run.commitSha.substring(0, 7)}</code>
                <span className="commit-msg-text">{run.commitMessage || 'No commit message'}</span>
              </div>
            </div>
          </div>

          {/* Analysis Action Callout */}
          <div className="analyzer-callout-card glass-panel-elevated">
            <div className="analyzer-callout-header">
              <div className="analyzer-callout-icon-bubble">
                <ShieldAlert size={20} strokeWidth={2} />
              </div>
              <div className="analyzer-callout-text">
                <h4>Explainable Failure Diagnostics</h4>
                <p>
                  DeployPulse 47-rule diagnostic engine parses runner logs, isolates root causes, and generates actionable remediation recommendations.
                </p>
              </div>
            </div>

            <div className="analyzer-callout-action">
              <MotionButton
                variant="primary"
                size="md"
                onClick={handleRunAnalysis}
                disabled={analyzing || run.conclusion !== 'failure'}
                loading={analyzing}
                icon={<SearchCode size={14} strokeWidth={2} />}
                title={run.conclusion !== 'failure' ? 'Diagnostics are targeted for failed runs' : 'Analyze failure using rule engine'}
              >
                Analyze Failure
              </MotionButton>

              <MotionButton
                variant="secondary"
                size="md"
                onClick={() => void handleAiIncident()}
                disabled={aiIncidentLoading}
              >
                {aiIncidentLoading ? 'Investigating...' : 'AI Incident Intelligence'}
              </MotionButton>

              <MotionButton
                variant="secondary"
                size="md"
                onClick={() => void handleAiReadiness()}
                disabled={aiReadinessLoading}
              >
                {aiReadinessLoading ? 'Evaluating...' : 'Explain Release Decision'}
              </MotionButton>

              <a
                href={run.htmlUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary"
              >
                <span>View Run on GitHub</span>
                <ExternalLink size={12} strokeWidth={2} />
              </a>
            </div>

            <AiAdvisoryCard
              title="AI Incident Intelligence"
              envelope={aiIncident}
              loading={aiIncidentLoading}
              onRegenerate={() => void handleAiIncident()}
            >
              {(data) => (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 14.5 }}>
                  <div><strong>Incident Summary:</strong> {data.incidentSummary}</div>
                  <div><strong>Probable Root Cause ({data.confidence}):</strong> {data.probableRootCause}</div>
                  <div><strong>Affected Component:</strong> <code>{data.affectedComponent}</code> · <strong>Classification:</strong> <code>{data.failureClassification}</code></div>
                  <div><strong>Suggested Remediation:</strong> {data.suggestedRemediation}</div>
                  {data.investigationSteps.length > 0 && (
                    <div>
                      <strong>Investigation Steps:</strong>
                      <ol style={{ margin: '4px 0 0 18px' }}>
                        {data.investigationSteps.map((s, i) => <li key={i}>{s}</li>)}
                      </ol>
                    </div>
                  )}
                  <div style={{ fontSize: 13, color: '#526077' }}><strong>Uncertainty:</strong> {data.uncertaintyNote}</div>
                </div>
              )}
            </AiAdvisoryCard>

            <AiAdvisoryCard
              title="AI Release Readiness Advisor"
              envelope={aiReadiness}
              loading={aiReadinessLoading}
              onRegenerate={() => void handleAiReadiness()}
            >
              {(data) => (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 14.5 }}>
                  <div><strong>Release Summary:</strong> {data.releaseSummary}</div>
                  {data.blockingConditions.length > 0 && (
                    <div><strong>Blocking Conditions:</strong> {data.blockingConditions.join(' · ')}</div>
                  )}
                  {data.missingValidation.length > 0 && (
                    <div><strong>Missing Validation:</strong> {data.missingValidation.join(' · ')}</div>
                  )}
                  {data.recommendedNextSteps.length > 0 && (
                    <div><strong>Recommended Next Steps:</strong> {data.recommendedNextSteps.join(' · ')}</div>
                  )}
                </div>
              )}
            </AiAdvisoryCard>

            {/* Analysis Loading */}
            {analyzing && (
              <div style={{ marginTop: '16px' }}>
                <LoadingSkeleton rows={3} height="40px" />
              </div>
            )}

            {/* Analysis Error */}
            {analysisError && (
              <div style={{ marginTop: '16px' }}>
                <ErrorState
                  error={analysisError}
                  onRetry={handleRunAnalysis}
                  title="Failure Analysis Failed"
                />
              </div>
            )}

            {/* 3-Tier Diagnostic Results Structured Investigation */}
            {analyses.length > 0 && (
              <div className="investigation-results-container">
                <div className="investigation-results-header">
                  <span className="investigation-title">Diagnostic Investigation Report</span>
                  <span className="investigation-count mono-text">{analyses.length} Failure(s) Diagnosed</span>
                </div>

                <div className="investigation-card glass-panel">
                  {analyses.map((ana, idx) => (
                    <div key={idx} className="analysis-detail-block">
                      {/* Analysis Badge & Header */}
                      <div className="analysis-summary-meta">
                        <span className="badge badge-failure mono-text">{ana.failureCategory}</span>
                        <span className="badge badge-neutral mono-text">{ana.severity} SEVERITY</span>
                        <span className="badge badge-success mono-text">{ana.matchStrength} MATCH</span>
                        <span className="analysis-job-target mono-text">Target Job: <strong>{ana.jobName}</strong></span>
                      </div>

                      {/* Tier 1: Root Cause Inference */}
                      <div className="diagnostic-tier tier-1-root-cause">
                        <div className="tier-header">
                          <span className="tier-badge mono-text">TIER 1</span>
                          <h4 className="tier-title">Root Cause Inference</h4>
                        </div>
                        <p className="tier-content-text">{ana.summary}</p>
                      </div>

                      {/* Tier 2: Extracted Log Evidence (Dark Slate Terminal Container) */}
                      <div className="diagnostic-tier tier-2-log-evidence">
                        <div className="tier-header">
                          <span className="tier-badge mono-text">TIER 2</span>
                          <h4 className="tier-title">Extracted Log Evidence</h4>
                        </div>

                        <div className="evidence-terminal-box">
                          <div className="evidence-terminal-header">
                            <Terminal size={13} strokeWidth={2} />
                            <span className="terminal-title mono-text">GitHub Actions Runner Log</span>
                          </div>
                          <div className="evidence-terminal-body">
                            {ana.evidence && ana.evidence.length > 0 ? (
                              ana.evidence.map((ev, evIdx) => (
                                <div key={evIdx} className="evidence-line-row">
                                  <span className="evidence-line-meta mono-text">
                                    Line {ev.lineNumber} · [{ev.matchedPattern}]
                                  </span>
                                  <code className="evidence-code-content mono-text">{ev.content}</code>
                                </div>
                              ))
                            ) : (
                              <div className="evidence-empty mono-text">No raw log snippets matched for this failure.</div>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Tier 3: Recommended Remediation */}
                      <div className="diagnostic-tier tier-3-remediation">
                        <div className="tier-header">
                          <span className="tier-badge mono-text">TIER 3</span>
                          <h4 className="tier-title">Recommended Remediation</h4>
                        </div>
                        <div className="remediation-box">
                          {ana.recommendations && ana.recommendations.length > 0 ? (
                            ana.recommendations.map((rec, recIdx) => (
                              <div key={recIdx} className="remediation-item">
                                <span className="remediation-check-icon">
                                  <CheckCircle2 size={15} strokeWidth={2.5} />
                                </span>
                                <span className="remediation-text">{rec}</span>
                              </div>
                            ))
                          ) : (
                            <div className="remediation-item">
                              <span className="remediation-check-icon">
                                <CheckCircle2 size={15} strokeWidth={2.5} />
                              </span>
                              <span className="remediation-text">Verify workflow configuration and inspect recent commits.</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Workflow Jobs List */}
          <div className="drawer-jobs-section">
            <div className="jobs-section-header">
              <h3 className="jobs-section-title">Workflow Execution Jobs</h3>
              {failedJobsCount > 0 ? (
                <span className="badge badge-failure mono-text">
                  {failedJobsCount} {failedJobsCount === 1 ? 'Job Failed' : 'Jobs Failed'}
                </span>
              ) : (
                <span className="jobs-count-badge mono-text">
                  {jobs.length} Job{jobs.length === 1 ? '' : 's'}
                </span>
              )}
            </div>

            {loading && <LoadingSkeleton rows={4} height="52px" />}

            {error && (
              <ErrorState
                error={error}
                onRetry={() => loadJobs(owner, repo, run.id)}
                title="Failed to retrieve workflow jobs"
              />
            )}

            {!loading && !error && jobs.length > 0 && (
              <div className="jobs-list">
                {jobs.map((job) => (
                  <JobCard key={job.id} job={job} />
                ))}
              </div>
            )}

            {!loading && !error && jobs.length === 0 && (
              <div className="empty-jobs-notice mono-text">
                No individual jobs recorded for this workflow run.
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};
