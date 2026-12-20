import React, { useState, useEffect, useCallback } from 'react';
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
import { DIAGNOSTIC_RULE_CATEGORIES } from '../../config/diagnosticRules';
import { ErrorState } from '../common/ErrorState';
import { LoadingSkeleton } from '../common/LoadingSkeleton';
import {
  Radio,
  ArrowUpRight,
  GitCommit,
  Shield,
  Layers,
  Zap,
  RefreshCw,
  Lock
} from 'lucide-react';
import './telemetry-overview.css';

export interface OverviewViewProps {
  onNavigate: (tab: NavTab) => void;
  onInspectRepo: (owner: string, repo: string) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({ onNavigate, onInspectRepo }) => {
  const [connection, setConnection] = useState<GitHubConnectionResponse | null>(null);
  const [monitoringStatus, setMonitoringStatus] = useState<MonitoringStatusResponse | null>(null);
  const [recentEvents, setRecentEvents] = useState<MonitoringEventItem[]>([]);
  const [recentAnalyses, setRecentAnalyses] = useState<AnalysisResult[]>([]);
  const [totalAnalysesCount, setTotalAnalysesCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedCatId, setExpandedCatId] = useState<string | null>(null);

  const loadOverview = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    else setRefreshing(true);
    setError(null);
    try {
      const [conn, monStatus, eventsRes, analysesRes] = await Promise.all([
        fetchGitHubConnection().catch(() => null),
        fetchMonitoringStatus().catch(() => null),
        fetchMonitoringEvents({ page: 1, perPage: 6 }).catch(() => ({ events: [] })),
        fetchAnalyses({ page: 1, perPage: 4 }).catch(() => ({ analyses: [], totalCount: 0 }))
      ]);

      if (conn) setConnection(conn);
      if (monStatus) setMonitoringStatus(monStatus);
      if (eventsRes?.events) setRecentEvents(eventsRes.events);
      if (analysesRes?.analyses) setRecentAnalyses(analysesRes.analyses);
      if (typeof analysesRes?.totalCount === 'number') setTotalAnalysesCount(analysesRes.totalCount);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load telemetry overview');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const rateLimit: RateLimitInfo | undefined = monitoringStatus?.rateLimit || connection?.rateLimit;

  if (loading) {
    return (
      <div className="to-shell">
        <div className="to-hero-card">
          <LoadingSkeleton rows={5} height="36px" />
        </div>
        <div className="to-kpi-grid">
          <div className="to-kpi-card"><LoadingSkeleton rows={3} height="24px" /></div>
          <div className="to-kpi-card"><LoadingSkeleton rows={3} height="24px" /></div>
          <div className="to-kpi-card"><LoadingSkeleton rows={3} height="24px" /></div>
          <div className="to-kpi-card"><LoadingSkeleton rows={3} height="24px" /></div>
        </div>
      </div>
    );
  }

  if (error) {
    return <ErrorState error={error} onRetry={() => void loadOverview()} title="Overview Telemetry Unavailable" />;
  }

  const isEngineRunning = Boolean(monitoringStatus?.isRunning);
  const pollInterval = monitoringStatus?.pollIntervalSeconds ?? 30;
  const monitoredCount = monitoringStatus?.monitoredCount ?? 0;
  const totalRepositories = monitoringStatus?.totalRepositories ?? 0;
  const lastSyncDate = monitoringStatus?.lastSyncAt ? new Date(monitoringStatus.lastSyncAt) : null;
  const formattedLastSync = lastSyncDate ? lastSyncDate.toLocaleTimeString() : 'Not yet synced';

  const quotaPercent = rateLimit && rateLimit.limit > 0
    ? Math.round((rateLimit.remaining / rateLimit.limit) * 100)
    : 0;

  return (
    <div className="to-shell" role="main" aria-label="Telemetry Overview">
      {/* 1. Editorial Command Hero */}
      <section className="to-hero-card">
        <div className="to-hero-grid">
          <div>
            <div className="to-eyebrow-row">
              <span className="to-eyebrow">RELEASCOPE / TELEMETRY OVERVIEW</span>
              <span className={`to-status-pill ${isEngineRunning ? 'active' : 'idle'}`}>
                <Radio size={11} aria-hidden="true" />
                {isEngineRunning ? 'CONTINUOUS ENGINE ACTIVE' : 'CONTINUOUS ENGINE IDLE'}
              </span>
              <span className="to-status-pill idle">
                Account: {connection?.authenticatedUser || 'Not connected'}
              </span>
            </div>

            <h1 className="to-hero-title">
              Engineering Reliability.
              <span className="to-hero-accent">Without the Guesswork.</span>
            </h1>

            <p className="to-hero-desc">
              Continuous {pollInterval}-second CI/CD monitoring, commit checkpointing, and deterministic 47-rule failure diagnostics for GitHub Actions.
            </p>

            <div className="to-hero-actions">
              <button
                type="button"
                className="to-btn to-btn-primary"
                onClick={() => onNavigate('monitoring')}
              >
                <span>Monitoring Console</span>
                <ArrowUpRight size={14} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="to-btn"
                onClick={() => onNavigate('explorer')}
              >
                <span>Explore Workflows</span>
              </button>
              <button
                type="button"
                className="to-btn"
                onClick={() => void loadOverview(true)}
                disabled={refreshing}
              >
                <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} aria-hidden="true" />
                <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
              </button>
            </div>

            <div className="to-meta-strip">
              <div className="to-meta-item">
                <span className="to-meta-key">CADENCE</span>
                <span className="to-meta-val">{pollInterval}s Interval</span>
              </div>
              <div className="to-meta-item">
                <span className="to-meta-key">PROTOCOL</span>
                <span className="to-meta-val">ETag 304 Conditional</span>
              </div>
              <div className="to-meta-item">
                <span className="to-meta-key">STORAGE</span>
                <span className="to-meta-val">SQLite WAL</span>
              </div>
              <div className="to-meta-item">
                <span className="to-meta-key">LAST SYNC</span>
                <span className="to-meta-val">{formattedLastSync}</span>
              </div>
            </div>
          </div>

          {/* Right Column: Live Poller & Rate Limit Telemetry */}
          <div className="to-telemetry-stack">
            <div className="to-panel-box">
              <div className="to-panel-head">
                <span className="to-panel-label">ENGINE TELEMETRY</span>
                <span className={`to-status-pill ${isEngineRunning ? 'active' : 'idle'}`}>
                  {monitoringStatus?.isSyncing ? 'Syncing' : isEngineRunning ? 'Active' : 'Idle'}
                </span>
              </div>
              <h2 className="to-panel-title">Live Poller Status</h2>
              <div className="to-sub-grid">
                <div>
                  <div className="to-meta-key">MONITORED REPOS</div>
                  <div className="to-meta-val">{monitoredCount} / {totalRepositories}</div>
                </div>
                <div>
                  <div className="to-meta-key">POLL INTERVAL</div>
                  <div className="to-meta-val">{pollInterval}s</div>
                </div>
              </div>
            </div>

            <div className="to-panel-box">
              <div className="to-panel-head">
                <span className="to-panel-label">GITHUB API RESILIENCE</span>
                <Zap size={14} color="#2563EB" aria-hidden="true" />
              </div>
              <h2 className="to-panel-title">
                {rateLimit ? `${rateLimit.remaining.toLocaleString()} / ${rateLimit.limit.toLocaleString()}` : 'Quota Unavailable'}
              </h2>
              {rateLimit && (
                <>
                  <div className="to-quota-bar" aria-label={`GitHub API quota ${quotaPercent}% remaining`}>
                    <div className="to-quota-fill" style={{ width: `${quotaPercent}%` }} />
                  </div>
                  <div className="to-kpi-sub" style={{ fontSize: 13 }}>
                    {quotaPercent}% remaining · Resets {new Date(rateLimit.reset * 1000).toLocaleTimeString()}
                  </div>
                </>
              )}
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 10, fontFamily: '"Courier New", Courier, monospace', fontSize: 11.5, color: '#526077' }}>
                <Lock size={12} aria-hidden="true" />
                <span>GitHub token managed server-side (never exposed to browser)</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. 4 Real KPI Cards */}
      <section className="to-kpi-grid" aria-label="System Metrics">
        <div className="to-kpi-card">
          <div className="to-panel-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Layers size={13} aria-hidden="true" /> MONITORED REPOSITORIES
          </div>
          <div className="to-kpi-value">{monitoredCount}</div>
          <div className="to-kpi-sub">
            {totalRepositories > 0
              ? `${monitoredCount} active out of ${totalRepositories} discovered`
              : 'Connect GitHub token or sync repositories in Continuous Monitor'}
          </div>
        </div>

        <div className="to-kpi-card">
          <div className="to-panel-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <GitCommit size={13} aria-hidden="true" /> RECENT COMMIT EVENTS
          </div>
          <div className="to-kpi-value">{recentEvents.length}</div>
          <div className="to-kpi-sub">Latest push events recorded in SQLite WAL</div>
        </div>

        <div className="to-kpi-card">
          <div className="to-panel-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Shield size={13} aria-hidden="true" /> DIAGNOSTIC ENGINE
          </div>
          <div className="to-kpi-value">47 Rules</div>
          <div className="to-kpi-sub">{totalAnalysesCount} failure diagnoses archived</div>
        </div>

        <div className="to-kpi-card">
          <div className="to-panel-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Zap size={13} aria-hidden="true" /> API QUOTA REMAINING
          </div>
          <div className="to-kpi-value">
            {rateLimit ? rateLimit.remaining.toLocaleString() : '—'}
          </div>
          <div className="to-kpi-sub">
            {rateLimit ? `Out of ${rateLimit.limit.toLocaleString()} hourly requests` : 'Unavailable until GitHub connection is active'}
          </div>
        </div>
      </section>

      {/* 3. Two-Column Operations Grid */}
      <section className="to-ops-grid">
        {/* Left: Continuous Commit Stream */}
        <div className="to-ops-card">
          <div className="to-ops-header">
            <div>
              <h2 className="to-ops-title">Continuous Commit Stream</h2>
              <p className="to-ops-sub">Recent push detections across monitored repositories.</p>
            </div>
            <button type="button" className="to-btn" onClick={() => onNavigate('monitoring')}>
              <span>Full Stream</span>
              <ArrowUpRight size={13} aria-hidden="true" />
            </button>
          </div>

          {recentEvents.length === 0 ? (
            <div style={{ padding: '28px 16px', textAlign: 'center', background: '#F8F7F3', borderRadius: 10, border: '1px dashed #E7E8EC' }}>
              <div style={{ fontFamily: 'Georgia, serif', fontSize: 16.5, marginBottom: 6 }}>No recent commit events</div>
              <p style={{ fontSize: 14.5, color: '#526077', margin: 0 }}>
                Push a commit to a monitored repository or open Continuous Monitor to inspect branch checkpoints.
              </p>
            </div>
          ) : (
            <div className="to-event-list">
              {recentEvents.map((ev) => (
                <div key={ev.id} className="to-event-row">
                  <div style={{ minWidth: 0 }}>
                    <div className="to-event-repo">
                      {ev.repoOwner}/{ev.repoName} · {ev.commitSha.slice(0, 7)}
                    </div>
                    <p className="to-event-msg">{ev.commitMessage.split('\n')[0]}</p>
                  </div>
                  <button
                    type="button"
                    className="to-btn"
                    onClick={() => onInspectRepo(ev.repoOwner, ev.repoName)}
                  >
                    Inspect
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Failure Diagnostic Engine & Recent Diagnoses */}
        <div className="to-ops-card">
          <div className="to-ops-header">
            <div>
              <h2 className="to-ops-title">Failure Diagnostic Engine</h2>
              <p className="to-ops-sub">47 deterministic rules across 10 CI/CD failure domains.</p>
            </div>
            <button type="button" className="to-btn" onClick={() => onNavigate('methodology')}>
              <span>47 Rules</span>
              <ArrowUpRight size={13} aria-hidden="true" />
            </button>
          </div>

          <div className="to-cats-mini">
            {DIAGNOSTIC_RULE_CATEGORIES.slice(0, 6).map((cat) => {
              const isOpen = expandedCatId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  className="to-cat-mini-btn"
                  aria-expanded={isOpen}
                  onClick={() => setExpandedCatId(isOpen ? null : cat.id)}
                >
                  <div className="to-cat-mini-title">{cat.title}</div>
                  <div className="to-cat-mini-meta">
                    {isOpen ? cat.rules[0] : cat.desc.slice(0, 56) + '...'}
                  </div>
                </button>
              );
            })}
          </div>

          {recentAnalyses.length > 0 && (
            <div style={{ paddingTop: 10, borderTop: '1px solid #E7E8EC' }}>
              <div className="to-panel-label" style={{ marginBottom: 8 }}>RECENT ARCHIVED DIAGNOSES</div>
              <div className="to-event-list">
                {recentAnalyses.slice(0, 2).map((ana) => (
                  <div key={ana.id} className="to-event-row">
                    <div>
                      <div className="to-event-repo">{ana.workflowName} · {ana.failureCategory}</div>
                      <p className="to-event-msg">{ana.summary}</p>
                    </div>
                    <button type="button" className="to-btn" onClick={() => onNavigate('history')}>
                      Archive
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
