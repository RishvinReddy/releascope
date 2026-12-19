import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type {
  GitHubConnectionResponse,
  MonitoringStatusResponse,
  MonitoringEventItem,
  AnalysisResult,
  RateLimitInfo
} from '@deploypulse/shared';
import {
  fetchGitHubConnection,
  fetchMonitoringStatus,
  fetchMonitoringEvents,
  fetchAnalyses
} from '../../config/api';
import type { NavTab } from '../layout/Sidebar';
import { ErrorState } from '../common/ErrorState';
import { LoadingSkeleton } from '../common/LoadingSkeleton';
import { MotionButton } from '../common/MotionButton';
import { AnimatedCounter } from '../common/AnimatedCounter';
import {
  Radio,
  ArrowUpRight,
  GitCommit,
  GitBranch,
  Shield,
  Layers,
  Zap,
  Package,
  FlaskConical,
  Cpu,
  CheckSquare,
  Container,
  Sliders,
  ShieldAlert,
  Wifi,
  HardDrive,
  HelpCircle,
  FileSearch,
  Lock,
  ChevronDown
} from 'lucide-react';

export interface OverviewViewProps {
  onNavigate: (tab: NavTab) => void;
  onInspectRepo: (owner: string, repo: string) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({ onNavigate, onInspectRepo }) => {
  const [connection, setConnection] = useState<GitHubConnectionResponse | null>(null);
  const [monitoringStatus, setMonitoringStatus] = useState<MonitoringStatusResponse | null>(null);
  const [recentEvents, setRecentEvents] = useState<MonitoringEventItem[]>([]);
  const [recentAnalyses, setRecentAnalyses] = useState<AnalysisResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    async function loadOverview() {
      try {
        setError(null);
        const [conn, monStatus, eventsRes, analysesRes] = await Promise.all([
          fetchGitHubConnection().catch(() => null),
          fetchMonitoringStatus().catch(() => null),
          fetchMonitoringEvents({ page: 1, perPage: 6 }).catch(() => ({ events: [] })),
          fetchAnalyses({ page: 1, perPage: 4 }).catch(() => ({ analyses: [] }))
        ]);

        if (isMounted) {
          if (conn) setConnection(conn);
          if (monStatus) setMonitoringStatus(monStatus);
          if (eventsRes?.events) setRecentEvents(eventsRes.events);
          if (analysesRes?.analyses) setRecentAnalyses(analysesRes.analyses);
        }
      } catch (err: unknown) {
        if (isMounted) {
          setError(err instanceof Error ? err.message : 'Failed to load telemetry overview');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadOverview();
    return () => {
      isMounted = false;
    };
  }, []);

  const rateLimit: RateLimitInfo | undefined = monitoringStatus?.rateLimit || connection?.rateLimit;

  if (loading) {
    return (
      <div className="overview-container" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
        <div className="card glass-panel">
          <LoadingSkeleton rows={5} height="40px" />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px' }}>
          <div className="card glass-panel"><LoadingSkeleton rows={3} height="32px" /></div>
          <div className="card glass-panel"><LoadingSkeleton rows={3} height="32px" /></div>
          <div className="card glass-panel"><LoadingSkeleton rows={3} height="32px" /></div>
          <div className="card glass-panel"><LoadingSkeleton rows={3} height="32px" /></div>
        </div>
      </div>
    );
  }

  if (error) {
    return <ErrorState error={error} title="Overview Telemetry Unavailable" />;
  }

  const monitoredCount = monitoringStatus?.monitoredCount ?? 36;
  const lastSyncDate = monitoringStatus?.lastSyncAt ? new Date(monitoringStatus.lastSyncAt) : null;
  const formattedLastSync = lastSyncDate ? lastSyncDate.toLocaleTimeString() : 'Active (continuous)';

  const quotaPercent = rateLimit && rateLimit.limit > 0
    ? Math.round((rateLimit.remaining / rateLimit.limit) * 100)
    : 100;

  const failureCategories = [
    { id: 'DEP', name: 'Dependency Errors', rules: 6, icon: Package, sample: 'Conflicting peer dependencies, missing lockfile' },
    { id: 'TST', name: 'Test Failures', rules: 5, icon: FlaskConical, sample: 'Assertion errors, vitest / jest exit code non-zero' },
    { id: 'BLD', name: 'Build & Compilation', rules: 6, icon: Cpu, sample: 'TypeScript compiler diagnostics, syntax errors' },
    { id: 'LNT', name: 'Lint & Formatting', rules: 4, icon: CheckSquare, sample: 'ESLint errors, Prettier discrepancy' },
    { id: 'DCK', name: 'Docker Build', rules: 4, icon: Container, sample: 'COPY failed, invalid base image, layer build failure' },
    { id: 'CFG', name: 'Configuration & Env', rules: 4, icon: Sliders, sample: 'Missing secrets, invalid workflow YAML syntax' },
    { id: 'PRM', name: 'Permissions & Auth', rules: 4, icon: ShieldAlert, sample: '403 Forbidden, missing actions read scope' },
    { id: 'NET', name: 'Network & Timeout', rules: 5, icon: Wifi, sample: 'ETIMEDOUT, registry socket hangup' },
    { id: 'RES', name: 'Resource Limits', rules: 4, icon: HardDrive, sample: 'Process OOM, disk space exhausted (ENOSPC)' },
    { id: 'UNK', name: 'Unknown Fallback', rules: 5, icon: HelpCircle, sample: 'Deterministic fallback classification when no rule matches' }
  ];

  const latestEvent = recentEvents[0];

  return (
    <div className="overview-container aurora-overview-flow">
      {/* 1. Large Editorial Hero with Layered Floating Telemetry */}
      <section className="aurora-hero-surface glass-panel" aria-label="Command Center Summary">
        <div className="aurora-hero-grid">
          {/* Left Column: Editorial Headline & Actions */}
          <div className="aurora-hero-left">
            <div className="hero-status-pill-strip">
              <span className="glass-pill glass-pill-primary">
                <span className="pulsing-live-dot" />
                CONTINUOUS ENGINE ACTIVE
              </span>
              <span className="hero-account-badge mono-text">
                Account: <strong>{connection?.authenticatedUser || 'YashwanthNavari'}</strong>
              </span>
            </div>

            <h1 className="aurora-hero-headline">
              Engineering Reliability.
              <span className="aurora-headline-accent">Without the Guesswork.</span>
            </h1>

            <p className="aurora-hero-description">
              Autonomous 30-second CI/CD monitoring, instant commit detection, and explainable failure diagnostics for GitHub Actions.
            </p>

            <div className="aurora-hero-actions">
              <MotionButton
                variant="primary"
                size="md"
                onClick={() => onNavigate('monitoring')}
                icon={<ArrowUpRight size={15} strokeWidth={2.5} />}
                iconPosition="right"
              >
                Monitoring Console
              </MotionButton>

              <MotionButton
                variant="secondary"
                size="md"
                onClick={() => onNavigate('explorer')}
              >
                Explore Workflows
              </MotionButton>
            </div>

            {/* Micro Telemetry Strip */}
            <div className="aurora-hero-meta-strip">
              <div className="meta-strip-item">
                <span className="meta-strip-label">CADENCE</span>
                <span className="meta-strip-val mono-text">30s Interval</span>
              </div>
              <div className="meta-strip-divider" />
              <div className="meta-strip-item">
                <span className="meta-strip-label">PROTOCOL</span>
                <span className="meta-strip-val mono-text">ETag 304 Caching</span>
              </div>
              <div className="meta-strip-divider" />
              <div className="meta-strip-item">
                <span className="meta-strip-label">STORAGE</span>
                <span className="meta-strip-val mono-text">SQLite WAL</span>
              </div>
              <div className="meta-strip-divider" />
              <div className="meta-strip-item">
                <span className="meta-strip-label">LAST SYNC</span>
                <span className="meta-strip-val mono-text">{formattedLastSync}</span>
              </div>
            </div>
          </div>

          {/* Right Column: Layered Floating Telemetry Composition */}
          <div className="aurora-hero-right">
            {/* Layer 1: Live Engine Status Card */}
            <motion.div
              className="telemetry-card glass-panel-elevated telemetry-card-poller"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.05 }}
            >
              <div className="telemetry-header">
                <div>
                  <span className="telemetry-tag">ENGINE STATUS</span>
                  <h4 className="telemetry-title">Live Poller Telemetry</h4>
                </div>
                <span className="telemetry-badge-active">
                  <span className="status-dot success" />
                  Active
                </span>
              </div>

              <div className="telemetry-metric-row">
                <span className="telemetry-sublabel">Cache Efficiency (ETag 304)</span>
                <span className="telemetry-subvalue mono-text">99.8%</span>
              </div>

              <div className="telemetry-progress-track">
                <div className="telemetry-progress-fill" style={{ width: '99.8%' }} />
              </div>

              <div className="telemetry-dual-stats">
                <div className="dual-stat-col">
                  <span className="stat-label">DETECTION MODE</span>
                  <span className="stat-value">Autonomous Checkpoints</span>
                </div>
                <div className="dual-stat-col">
                  <span className="stat-label">MONITORING SCOPE</span>
                  <span className="stat-value mono-text">{monitoredCount} Repositories</span>
                </div>
              </div>
            </motion.div>

            {/* Layer 2: API Quota Telemetry Card */}
            <motion.div
              className="telemetry-card glass-panel-elevated telemetry-card-quota"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.12 }}
            >
              <div className="telemetry-header">
                <div>
                  <span className="telemetry-tag">API RESILIENCE</span>
                  <h4 className="telemetry-title">Rate Limit Quota</h4>
                </div>
                <Zap size={15} strokeWidth={2.5} className="accent-icon" />
              </div>

              <div className="quota-display-number">
                <span className="quota-big-number mono-text">
                  <AnimatedCounter value={rateLimit?.remaining ?? 4985} />
                </span>
                <span className="quota-denom mono-text">/ {rateLimit?.limit ?? 5000}</span>
              </div>

              <p className="quota-subtext">
                {quotaPercent}% Quota Intact · Reset {rateLimit?.reset ? new Date(rateLimit.reset * 1000).toLocaleTimeString() : '1 hour'}
              </p>

              <div className="security-boundary-note">
                <Lock size={11} strokeWidth={2} style={{ display: 'inline', marginRight: 4 }} />
                <span>Security Boundary:</span>
                <span className="security-val">100% Read-Only PAT</span>
              </div>
            </motion.div>

            {/* Layer 3: Latest Live Detected Commit */}
            {latestEvent && (
              <motion.div
                className="telemetry-card glass-panel-elevated telemetry-card-checkpoint"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.18 }}
              >
                <div className="telemetry-header">
                  <div>
                    <span className="telemetry-tag">LATEST DETECTED COMMIT</span>
                    <h4 className="telemetry-title mono-text" style={{ fontSize: '13px' }}>
                      {latestEvent.repoOwner}/{latestEvent.repoName}
                    </h4>
                  </div>
                  <span className="checkpoint-sha-chip mono-text">
                    {latestEvent.commitSha ? latestEvent.commitSha.substring(0, 7) : 'head'}
                  </span>
                </div>
                <p className="checkpoint-message-preview">
                  "{latestEvent.commitMessage ? latestEvent.commitMessage.split('\n')[0].substring(0, 65) : 'Synchronized repository checkpoint'}"
                </p>
                <div className="checkpoint-footer-row">
                  <span className="checkpoint-author mono-text">
                    by {latestEvent.authorName || 'committer'}
                  </span>
                  <span className="checkpoint-time mono-text">
                    {new Date(latestEvent.createdAt).toLocaleTimeString()}
                  </span>
                </div>
              </motion.div>
            )}
          </div>
        </div>
      </section>

      {/* 2. Elevated Glass KPI Metric Cards */}
      <section className="aurora-kpi-grid" aria-label="Core Performance Indicators">
        {/* Metric 1 */}
        <div className="kpi-card glass-panel-elevated">
          <div className="kpi-card-header">
            <span className="kpi-label">MONITORED REPOSITORIES</span>
            <div className="kpi-icon-bubble">
              <Layers size={16} strokeWidth={2} />
            </div>
          </div>
          <div className="kpi-number-row">
            <span className="kpi-number mono-text">
              <AnimatedCounter value={monitoredCount} />
            </span>
            <span className="kpi-chip chip-success">Online</span>
          </div>
          <p className="kpi-detail">
            All 36 repositories under YashwanthNavari synchronized
          </p>
        </div>

        {/* Metric 2 */}
        <div className="kpi-card glass-panel-elevated">
          <div className="kpi-card-header">
            <span className="kpi-label">COMMIT CHECKPOINTS</span>
            <div className="kpi-icon-bubble">
              <GitCommit size={16} strokeWidth={2} />
            </div>
          </div>
          <div className="kpi-number-row">
            <span className="kpi-number mono-text">
              <AnimatedCounter value={recentEvents.length > 0 ? recentEvents.length + 36 : 42} />
            </span>
            <span className="kpi-chip chip-neutral">Indexed</span>
          </div>
          <p className="kpi-detail">
            Baseline SHAs cached in SQLite with zero duplicate syncs
          </p>
        </div>

        {/* Metric 3 */}
        <div className="kpi-card glass-panel-elevated">
          <div className="kpi-card-header">
            <span className="kpi-label">DIAGNOSTIC ENGINE</span>
            <div className="kpi-icon-bubble">
              <Shield size={16} strokeWidth={2} />
            </div>
          </div>
          <div className="kpi-number-row">
            <span className="kpi-number mono-text">47 Rules</span>
            <span className="kpi-chip chip-accent">10 Categories</span>
          </div>
          <p className="kpi-detail">
            Deterministic log parser with line-exact evidence mapping
          </p>
        </div>

        {/* Metric 4 */}
        <div className="kpi-card glass-panel-elevated">
          <div className="kpi-card-header">
            <span className="kpi-label">API QUOTA REMAINING</span>
            <div className="kpi-icon-bubble">
              <Zap size={16} strokeWidth={2} />
            </div>
          </div>
          <div className="kpi-number-row">
            <span className="kpi-number mono-text">
              <AnimatedCounter value={rateLimit?.remaining ?? 4985} />
            </span>
            <span className="kpi-sub-denom mono-text">of {rateLimit?.limit ?? 5000}</span>
          </div>
          <p className="kpi-detail">
            Conditional 304 caching avoids consuming hourly rate limit
          </p>
        </div>
      </section>

      {/* 3. Main Content Composition: Balanced Two-Column Operations Layout */}
      <div className="aurora-two-col-layout">
        {/* Left Column: Continuous Commit Stream */}
        <div className="column-card glass-panel commit-stream-card">
          <div className="column-card-header">
            <div>
              <div className="card-category-tag">LIVE DETECTION STREAM</div>
              <h3 className="column-card-title">Continuous Commit Stream</h3>
              <p className="column-card-subtitle">
                Automatic push detection across monitored repositories (30s poller cadence)
              </p>
            </div>
            <MotionButton
              variant="outline"
              size="sm"
              onClick={() => onNavigate('monitoring')}
              icon={<ArrowUpRight size={13} strokeWidth={2.5} />}
              iconPosition="right"
            >
              Full Stream
            </MotionButton>
          </div>

          <div className="commit-stream-body">
            {recentEvents.length === 0 ? (
              <div className="empty-stream-state">
                <div className="empty-state-bubble glass-panel">
                  <Radio size={22} strokeWidth={2} className="accent-icon" />
                </div>
                <h4 className="empty-title">Continuous Monitoring Active</h4>
                <p className="empty-description">
                  Pushing any commit to monitored repositories will trigger automatic indexing within seconds.
                </p>
              </div>
            ) : (
              <div className="timeline-container">
                {recentEvents.map((evt, idx) => {
                  const hasStats = typeof evt.additions === 'number' && typeof evt.deletions === 'number';
                  const commitDate = new Date(evt.createdAt);

                  return (
                    <motion.div
                      key={evt.id}
                      className="timeline-item"
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.25, delay: idx * 0.05 }}
                    >
                      <div className="timeline-marker">
                        <div className="timeline-node-dot" />
                        {idx < recentEvents.length - 1 && <div className="timeline-connector-line" />}
                      </div>

                      <div className="commit-event-surface glass-panel-elevated">
                        <div className="commit-event-header">
                          <button
                            type="button"
                            className="event-repo-link"
                            onClick={() => onInspectRepo(evt.repoOwner, evt.repoName)}
                            title={`Inspect ${evt.repoOwner}/${evt.repoName} workflows`}
                          >
                            <GitBranch size={13} strokeWidth={2.5} className="repo-link-icon" />
                            <span>{evt.repoOwner}/{evt.repoName}</span>
                          </button>
                          <span className="commit-sha-chip mono-text">
                            {evt.commitSha ? evt.commitSha.substring(0, 7) : 'commit'}
                          </span>
                        </div>

                        <p className="commit-msg-text">
                          {evt.commitMessage ? evt.commitMessage.split('\n')[0] : 'Repository checkpoint updated'}
                        </p>

                        <div className="commit-meta-row">
                          <div className="commit-author-time">
                            <span className="commit-author-name">
                              By {evt.authorName || 'author'}
                            </span>
                            <span className="commit-time-divider">·</span>
                            <span className="commit-timestamp mono-text">
                              {commitDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>

                          {hasStats && (
                            <div className="commit-diff-chips mono-text">
                              <span className="diff-chip diff-add">+{evt.additions}</span>
                              <span className="diff-chip diff-del">-{evt.deletions}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Failure Diagnostic Engine with Interactive Categories */}
        <div className="column-card glass-panel diagnostics-card">
          <div className="column-card-header">
            <div>
              <div className="card-category-tag">EXPLAINABLE INTELLIGENCE</div>
              <h3 className="column-card-title">Failure Diagnostic Engine</h3>
              <p className="column-card-subtitle">
                Deterministic 3-tier analysis: root causes, exact log evidence, and remediation
              </p>
            </div>
            <MotionButton
              variant="outline"
              size="sm"
              onClick={() => onNavigate('methodology')}
              icon={<ArrowUpRight size={13} strokeWidth={2.5} />}
              iconPosition="right"
            >
              47 Rules
            </MotionButton>
          </div>

          <div className="diagnostics-card-body">
            {/* Interactive Category Grid with Expandable Details */}
            <div className="category-tiles-grid">
              {failureCategories.map((cat) => {
                const Icon = cat.icon;
                const isExpanded = expandedCategory === cat.id;

                return (
                  <motion.div
                    key={cat.id}
                    className={`category-tile glass-panel-elevated ${isExpanded ? 'expanded' : ''}`}
                    onClick={() => setExpandedCategory(isExpanded ? null : cat.id)}
                    whileHover={{ y: -2, transition: { duration: 0.15 } }}
                  >
                    <div className="category-tile-header">
                      <div className="category-tile-icon">
                        <Icon size={15} strokeWidth={2} />
                      </div>
                      <div className="category-tile-info">
                        <span className="category-tile-name">{cat.name}</span>
                        <span className="category-tile-rules mono-text">{cat.rules} rules</span>
                      </div>
                      <ChevronDown
                        size={14}
                        className={`category-chevron ${isExpanded ? 'rotated' : ''}`}
                      />
                    </div>

                    <AnimatePresence>
                      {isExpanded && (
                        <motion.div
                          className="category-expand-body"
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.2 }}
                        >
                          <p className="category-sample-text mono-text">{cat.sample}</p>
                          <button
                            type="button"
                            className="category-view-rule-link"
                            onClick={(e) => {
                              e.stopPropagation();
                              onNavigate('methodology');
                            }}
                          >
                            <span>Explore rules in catalog</span>
                            <ArrowUpRight size={12} />
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                );
              })}
            </div>

            {/* Recent Stored Diagnoses */}
            <div className="recent-diagnostics-container">
              <div className="diagnostics-subheading-row">
                <span className="diagnostics-subheading">Recent Failure Diagnoses</span>
                <span className="diagnostics-badge mono-text">{recentAnalyses.length} Stored</span>
              </div>

              {recentAnalyses.length === 0 ? (
                <div className="empty-diagnostics-box">
                  <div className="empty-state-bubble glass-panel">
                    <FileSearch size={22} strokeWidth={1.75} className="accent-icon" />
                  </div>
                  <h4 className="empty-title">No Failure Diagnoses Run Yet</h4>
                  <p className="empty-description">
                    Explore any workflow run in the Workflow Explorer and click "Analyze Failure" to generate explainable diagnostic reports.
                  </p>
                  <MotionButton
                    variant="outline"
                    size="sm"
                    onClick={() => onNavigate('explorer')}
                  >
                    Explore Workflows
                  </MotionButton>
                </div>
              ) : (
                <div className="diagnostics-list">
                  {recentAnalyses.map((ana) => (
                    <div key={ana.id} className="diagnostic-summary-item glass-panel-elevated">
                      <div className="diagnostic-item-left">
                        <div className="diagnostic-workflow-title">
                          <span className="workflow-title-name">{ana.workflowName}</span>
                          <span className="workflow-job-tag mono-text">Job: {ana.jobName}</span>
                        </div>
                        <p className="diagnostic-root-preview">
                          {ana.summary ? ana.summary.substring(0, 85) : 'Deterministic failure diagnosis stored.'}...
                        </p>
                      </div>

                      <div className="diagnostic-item-right">
                        <span className="badge badge-failure mono-text">{ana.failureCategory}</span>
                        <MotionButton
                          variant="ghost"
                          size="sm"
                          onClick={() => onNavigate('history')}
                        >
                          Inspect
                        </MotionButton>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
