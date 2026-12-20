import React, { useState, useEffect, useCallback } from 'react';
import {
  Cpu,
  HardDrive,
  Download,
  Play,
  Square,
  Trash2,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Search,
  ExternalLink,
  FlaskConical,
  Layers,
  Activity,
  XCircle
} from 'lucide-react';
import {
  fetchLocalAiRuntime,
  fetchLocalAiHardware,
  updateLocalAiHardwareOverride,
  fetchLocalAiCatalog,
  fetchLocalAiInstalledModels,
  fetchLocalAiRunningModels,
  fetchLocalAiDownloads,
  fetchLocalAiAssignments,
  pullLocalAiModel,
  cancelLocalAiDownload,
  retryLocalAiDownload,
  activateLocalAiModel,
  unloadLocalAiModel,
  deleteLocalAiModel,
  testLocalAiModel,
  compareLocalAiModels,
  assignLocalAiCapabilityModel,
  clearLocalAiCapabilityModel,
  resolveLocalAiModelIdentifier,
  type LocalAiRuntimeOverview,
  type LocalAiHardwareProfile,
  type LocalAiCatalogEntry,
  type LocalAiInstalledModel,
  type LocalAiRunningModel,
  type LocalAiDownloadJob,
  type LocalAiPlaygroundResult,
  type LocalAiAssignments,
  type LocalAiResolveIdentifierResponse,
  type ReleascopeCapabilityKey
} from '../../config/api';
import './local-ai.css';

type HubTab = 'overview' | 'discover' | 'installed' | 'running' | 'downloads' | 'playground' | 'hardware';

const CATEGORY_OPTIONS = [
  { id: 'all', label: 'All Models' },
  { id: 'general', label: 'General' },
  { id: 'coding', label: 'Coding' },
  { id: 'reasoning', label: 'Reasoning' },
  { id: 'vision', label: 'Vision' },
  { id: 'embedding', label: 'Embeddings' },
  { id: 'lightweight', label: 'Lightweight' }
];

const CAPABILITY_LABELS: Array<{ key: ReleascopeCapabilityKey; label: string; desc: string; requiredCap?: 'vision' | 'embedding' }> = [
  { key: 'aiCommandCenter', label: 'AI Command Center', desc: 'Conversational engineering assistant' },
  { key: 'incidentIntelligence', label: 'Incident Intelligence', desc: 'CI/CD failure & log analysis' },
  { key: 'changeRisk', label: 'Change Risk Assessment', desc: 'Commit diff & regression risk review' },
  { key: 'releaseReadiness', label: 'Release Readiness', desc: 'Policy gate explanation & summaries' },
  { key: 'releaseNotes', label: 'Release Notes', desc: 'Automated changelog & release briefs' },
  { key: 'repositoryQa', label: 'Repository Q&A', desc: 'Grounded repository & commit Q&A' },
  { key: 'visionAnalysis', label: 'Vision Analysis', desc: 'Screenshots, diagrams & visual inspection', requiredCap: 'vision' },
  { key: 'embedding', label: 'Embeddings', desc: 'Semantic indexing & retrieval (optional)', requiredCap: 'embedding' }
];

const PLAYGROUND_PRESETS: Array<{ label: string; prompt: string; json?: boolean }> = [
  { label: 'Code Explanation', prompt: 'Explain the architectural invariants and edge cases of a rate-limited GitHub API client with ETag 304 caching.' },
  { label: 'CI/CD Failure Analysis', prompt: 'Analyze a Vitest failure where `expect(temperature <= 0).toBe(true)` failed at temperature=0 because of `temperature < 0`. Explain root cause and fix.' },
  { label: 'Security Log Review', prompt: 'Explain why secret redaction must happen before sending CI/CD logs to a local LLM, and list 3 secret patterns to scrub.' },
  { label: 'Structured JSON', prompt: 'Output valid JSON { "summary": string, "riskLevel": "LOW" | "MEDIUM" | "HIGH", "checks": string[] } summarizing a release gate check.', json: true }
];

function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes <= 0) return 'Unknown';
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) return `${gb.toFixed(1)} GB`;
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(0)} MB`;
}

export const LocalAiHubPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<HubTab>('overview');
  const [runtime, setRuntime] = useState<LocalAiRuntimeOverview | null>(null);
  const [hardware, setHardware] = useState<LocalAiHardwareProfile | null>(null);
  const [catalog, setCatalog] = useState<LocalAiCatalogEntry[]>([]);
  const [liveRegistrySynced, setLiveRegistrySynced] = useState(false);
  const [installed, setInstalled] = useState<LocalAiInstalledModel[]>([]);
  const [running, setRunning] = useState<LocalAiRunningModel[]>([]);
  const [downloads, setDownloads] = useState<LocalAiDownloadJob[]>([]);
  const [assignments, setAssignments] = useState<LocalAiAssignments | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Discover filters & Install by Identifier
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [installedFilter, setInstalledFilter] = useState<'all' | 'installed' | 'not_installed'>('all');
  const [suitabilityFilter, setSuitabilityFilter] = useState<'all' | 'suitable' | 'constrained'>('all');
  const [sortBy, setSortBy] = useState<'name' | 'size' | 'suitability'>('name');
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});
  const [confirmInstallTag, setConfirmInstallTag] = useState<string | null>(null);
  const [confirmDeleteModel, setConfirmDeleteModel] = useState<string | null>(null);
  const [customIdentifier, setCustomIdentifier] = useState('');
  const [resolvingId, setResolvingId] = useState(false);
  const [resolvedId, setResolvedId] = useState<LocalAiResolveIdentifierResponse | null>(null);

  // Playground & Compare
  const [playModel, setPlayModel] = useState('');
  const [playPrompt, setPlayPrompt] = useState('Explain the role of deterministic policy gates in CI/CD release assurance in 3 bullet points.');
  const [playJson, setPlayJson] = useState(false);
  const [playRunning, setPlayRunning] = useState(false);
  const [playResult, setPlayResult] = useState<LocalAiPlaygroundResult | null>(null);
  const [compareModels, setCompareModels] = useState<string[]>([]);
  const [compareResults, setCompareResults] = useState<{ methodologyNote: string; results: LocalAiPlaygroundResult[] } | null>(null);

  // Manual hardware override
  const [hwRamGb, setHwRamGb] = useState('');
  const [hwVramGb, setHwVramGb] = useState('');
  const [hwDiskGb, setHwDiskGb] = useState('');

  const loadAll = useCallback(async (forceRefreshCatalog = false) => {
    setLoading(true);
    try {
      const [rt, hw, cat, dl, assign] = await Promise.all([
        fetchLocalAiRuntime().catch(() => null),
        fetchLocalAiHardware().catch(() => null),
        fetchLocalAiCatalog({
          search: search || undefined,
          category,
          installedFilter,
          suitabilityFilter,
          sortBy,
          refresh: forceRefreshCatalog
        }).catch(() => ({ models: [], totalCount: 0, liveRegistrySynced: false })),
        fetchLocalAiDownloads().catch(() => ({ downloads: [] })),
        fetchLocalAiAssignments().catch(() => ({ assignments: null }))
      ]);

      if (rt) setRuntime(rt);
      if (hw) setHardware(hw);
      setCatalog(cat.models);
      setLiveRegistrySynced(cat.liveRegistrySynced);
      setDownloads(dl.downloads);
      if (assign.assignments) setAssignments(assign.assignments);

      if (rt?.connected) {
        const [instRes, runRes] = await Promise.all([
          fetchLocalAiInstalledModels().catch(() => ({ models: [] })),
          fetchLocalAiRunningModels().catch(() => ({ models: [] }))
        ]);
        setInstalled(instRes.models);
        setRunning(runRes.models);
        if (!playModel && instRes.models.length > 0) {
          setPlayModel(rt.defaultModel || instRes.models[0].name);
        }
      } else {
        setInstalled([]);
        setRunning([]);
      }
    } finally {
      setLoading(false);
    }
  }, [search, category, installedFilter, suitabilityFilter, sortBy, playModel]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Poll downloads while any download is active
  useEffect(() => {
    const hasActive = downloads.some((d) => d.status === 'QUEUED' || d.status === 'DOWNLOADING' || d.status === 'VERIFYING');
    if (!hasActive) return;
    const timer = window.setInterval(() => {
      void fetchLocalAiDownloads()
        .then((res) => {
          setDownloads(res.downloads);
          const stillActive = res.downloads.some((d) => d.status === 'QUEUED' || d.status === 'DOWNLOADING' || d.status === 'VERIFYING');
          if (!stillActive) {
            void loadAll();
          }
        })
        .catch(() => {});
    }, 1500);
    return () => window.clearInterval(timer);
  }, [downloads, loadAll]);

  const handleStartPull = async (tag: string) => {
    setFeedback(null);
    setConfirmInstallTag(null);
    try {
      const res = await pullLocalAiModel(tag);
      setDownloads((prev) => [res.job, ...prev.filter((j) => j.id !== res.job.id)]);
      setFeedback({ ok: true, text: `Started download for ${tag}.` });
      setActiveTab('downloads');
    } catch (err: unknown) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Failed to start download.' });
    }
  };

  const handleActivateModel = async (name: string) => {
    setFeedback(null);
    try {
      const res = await activateLocalAiModel(name);
      setAssignments(res.assignments);
      setFeedback({ ok: true, text: `Activated '${res.model}' as Releascope default model.` });
      await loadAll();
    } catch (err: unknown) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Failed to activate model.' });
    }
  };

  const handleUnloadModel = async (name: string) => {
    setFeedback(null);
    try {
      await unloadLocalAiModel(name);
      setFeedback({ ok: true, text: `Unloaded '${name}' from memory.` });
      await loadAll();
    } catch (err: unknown) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Failed to unload model.' });
    }
  };

  const handleDeleteModel = async (name: string) => {
    setFeedback(null);
    setConfirmDeleteModel(null);
    try {
      await deleteLocalAiModel(name);
      setFeedback({ ok: true, text: `Removed '${name}' from local Ollama storage.` });
      await loadAll();
    } catch (err: unknown) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Failed to delete model.' });
    }
  };

  const handleRunPlayground = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!playModel || !playPrompt.trim() || playRunning) return;
    setPlayRunning(true);
    setPlayResult(null);
    setCompareResults(null);
    try {
      const res = await testLocalAiModel(playModel, { prompt: playPrompt, formatJson: playJson });
      setPlayResult(res);
    } catch (err: unknown) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Playground test failed.' });
    } finally {
      setPlayRunning(false);
    }
  };

  const handleRunCompare = async () => {
    if (compareModels.length < 2 || !playPrompt.trim() || playRunning) return;
    setPlayRunning(true);
    setCompareResults(null);
    setPlayResult(null);
    try {
      const res = await compareLocalAiModels({ models: compareModels, prompt: playPrompt, formatJson: playJson });
      setCompareResults({ methodologyNote: res.methodologyNote, results: res.results });
    } catch (err: unknown) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Model comparison failed.' });
    } finally {
      setPlayRunning(false);
    }
  };

  const handleCapabilityChange = async (cap: ReleascopeCapabilityKey, model: string) => {
    setFeedback(null);
    try {
      if (!model) {
        const res = await clearLocalAiCapabilityModel(cap);
        setAssignments(res.assignments);
        setFeedback({ ok: true, text: `Cleared model assignment for ${cap}.` });
        return;
      }
      const res = await assignLocalAiCapabilityModel(cap, model);
      setAssignments(res.assignments);
      setFeedback({ ok: true, text: `Assigned '${model}' to ${cap}.` });
    } catch (err: unknown) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Model capability validation failed.' });
    }
  };

  const handleResolveIdentifier = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = customIdentifier.trim();
    if (!raw || resolvingId) return;
    setResolvingId(true);
    setFeedback(null);
    setResolvedId(null);
    try {
      const res = await resolveLocalAiModelIdentifier(raw);
      setResolvedId(res);
    } catch (err: unknown) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Invalid Ollama model identifier.' });
    } finally {
      setResolvingId(false);
    }
  };

  const activeDownloadCount = downloads.filter((d) => d.status === 'QUEUED' || d.status === 'DOWNLOADING' || d.status === 'VERIFYING').length;

  return (
    <div className="laih-shell">
      {/* Hero */}
      <section className="laih-hero">
        <div>
          <div className="laih-eyebrow">LOCAL AI MODEL HUB · DISCOVER · DOWNLOAD · MANAGE · TEST</div>
          <h1 className="laih-title">Local AI Model Hub</h1>
          <p className="laih-subtitle">
            Manage the Ollama runtime on this machine: discover models, check hardware estimates, download variants, monitor loaded memory, and assign models across Releascope capabilities.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          <span className={`laih-badge ${runtime?.connected ? 'online' : 'offline'}`}>
            {runtime?.connected ? `Connected · Ollama ${runtime.version || ''}` : 'Runtime Disconnected'}
          </span>
          <button type="button" className="ai-btn" onClick={() => void loadAll()} disabled={loading}>
            <RefreshCw size={13} className={loading ? 'spin-icon' : ''} aria-hidden="true" />
            <span>Refresh Runtime</span>
          </button>
        </div>
      </section>

      {feedback && (
        <div
          role="status"
          style={{
            padding: '10px 14px',
            borderRadius: 10,
            fontFamily: '"Courier New", monospace',
            fontSize: 12,
            background: feedback.ok ? '#ECFDF5' : '#FEF2F2',
            color: feedback.ok ? '#0F766E' : '#B91C1C',
            border: `1px solid ${feedback.ok ? '#A7F3D0' : '#FECACA'}`,
            display: 'flex',
            alignItems: 'center',
            gap: 8
          }}
        >
          {feedback.ok ? <CheckCircle2 size={14} aria-hidden="true" /> : <AlertTriangle size={14} aria-hidden="true" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Sub-Navigation */}
      <nav className="laih-tabs" aria-label="Local AI Model Hub sections">
        {(
          [
            { id: 'overview', label: 'Overview', icon: Activity },
            { id: 'discover', label: `Discover (${catalog.length})`, icon: Search },
            { id: 'installed', label: `Installed (${installed.length})`, icon: HardDrive },
            { id: 'running', label: `Running (${running.length})`, icon: Cpu },
            { id: 'downloads', label: `Downloads (${activeDownloadCount})`, icon: Download },
            { id: 'playground', label: 'Playground & Compare', icon: FlaskConical },
            { id: 'hardware', label: 'Hardware Advisor', icon: Layers }
          ] as Array<{ id: HubTab; label: string; icon: React.ComponentType<{ size?: number }> }>
        ).map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              className={`laih-tab ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <Icon size={13} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* 1. OVERVIEW */}
      {activeTab === 'overview' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="laih-kpi-grid">
            <div className="laih-card">
              <div className="laih-kpi-label">RUNTIME STATE</div>
              <div className="laih-kpi-value">{runtime?.state || 'UNKNOWN'}</div>
              <div className="laih-kpi-sub">{runtime?.endpoint || 'http://127.0.0.1:11434'}</div>
            </div>
            <div className="laih-card">
              <div className="laih-kpi-label">INSTALLED MODELS</div>
              <div className="laih-kpi-value">{runtime?.installedCount ?? 0}</div>
              <div className="laih-kpi-sub">Active default: {runtime?.defaultModel || 'qwen3.5:9b'}</div>
            </div>
            <div className="laih-card">
              <div className="laih-kpi-label">RUNNING IN MEMORY</div>
              <div className="laih-kpi-value">{runtime?.runningCount ?? 0}</div>
              <div className="laih-kpi-sub">Live /api/ps inventory</div>
            </div>
            <div className="laih-card">
              <div className="laih-kpi-label">FREE DISK SPACE</div>
              <div className="laih-kpi-value">{formatBytes(hardware?.diskFreeBytes)}</div>
              <div className="laih-kpi-sub">{hardware ? `${hardware.platform} · ${hardware.arch}` : 'Hardware unknown'}</div>
            </div>
          </div>

          <div className="laih-card">
            <div className="laih-eyebrow">DEPLOYMENT BOUNDARY</div>
            <p style={{ margin: '4px 0 0', fontSize: 14.5, color: '#526077' }}>
              {runtime?.deploymentNote || 'Local-first mode: Releascope backend manages the Ollama runtime on this machine.'}
            </p>
            {runtime?.lastError && (
              <div style={{ marginTop: 8, fontFamily: '"Courier New", monospace', fontSize: 12, color: '#B91C1C' }}>
                Last runtime error: {runtime.lastError}
              </div>
            )}
          </div>

          <div className="laih-card">
            <div className="laih-eyebrow">RELEASCOPE CAPABILITY MODEL ASSIGNMENTS</div>
            <h2 style={{ fontFamily: 'Georgia, serif', fontSize: 18, margin: '0 0 12px' }}>
              Assign Installed Models by Engineering Workload
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
              {CAPABILITY_LABELS.map((cap) => {
                const compatibleModels = cap.requiredCap
                  ? installed.filter((m) => m.capabilities.length === 0 || m.capabilities.includes(cap.requiredCap!))
                  : installed;
                const currentAssigned = assignments?.[cap.key] || '';
                const currentMissing = Boolean(
                  cap.requiredCap &&
                    currentAssigned &&
                    !compatibleModels.some((m) => m.name === currentAssigned)
                );

                return (
                  <div
                    key={cap.key}
                    style={{
                      padding: '10px 12px',
                      border: currentMissing ? '1px solid #FECACA' : '1px solid #E7E8EC',
                      borderRadius: 10,
                      background: currentMissing ? '#FEF2F2' : '#F8F7F3',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 14 }}>{cap.label}</div>
                        <div style={{ fontSize: 12.5, color: '#526077' }}>{cap.desc}</div>
                      </div>
                      <select
                        aria-label={`Model for ${cap.label}`}
                        className="ai-control-input"
                        value={currentAssigned}
                        disabled={installed.length === 0}
                        onChange={(e) => void handleCapabilityChange(cap.key, e.target.value)}
                      >
                        <option value="">-- Unassigned --</option>
                        {compatibleModels.map((m) => (
                          <option key={m.name} value={m.name}>{m.name}</option>
                        ))}
                      </select>
                    </div>

                    {cap.requiredCap && compatibleModels.length === 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontSize: 11.5, color: '#526077' }}>
                        <span>No installed model advertises &lsquo;{cap.requiredCap}&rsquo;.</span>
                        {cap.requiredCap === 'embedding' && runtime?.connected && (
                          <button
                            type="button"
                            className="ai-btn"
                            style={{ padding: '3px 8px', fontSize: 11 }}
                            onClick={() => void handleStartPull('nomic-embed-text:latest')}
                          >
                            Install nomic-embed-text
                          </button>
                        )}
                      </div>
                    )}

                    {currentMissing && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontSize: 11.5, color: '#B91C1C' }}>
                        <span>Assigned model lacks &lsquo;{cap.requiredCap}&rsquo; capability.</span>
                        <button
                          type="button"
                          className="ai-btn"
                          style={{ padding: '3px 8px', fontSize: 11 }}
                          onClick={() => void handleCapabilityChange(cap.key, '')}
                        >
                          Clear
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 2. DISCOVER */}
      {activeTab === 'discover' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Install by Model Identifier */}
          <form
            onSubmit={(e) => void handleResolveIdentifier(e)}
            className="laih-card"
            style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <div>
                <div className="laih-eyebrow" style={{ marginBottom: 2 }}>INSTALL BY MODEL IDENTIFIER</div>
                <div style={{ fontSize: 13.5, color: '#526077' }}>
                  Enter any valid Ollama library model tag (e.g. <code>qwen3.5:9b</code>, <code>llama3.2:3b</code>, <code>nomic-embed-text:latest</code>) to check suitability and pull via Ollama&apos;s native API.
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <input
                type="text"
                className="ai-control-input"
                aria-label="Ollama model identifier"
                placeholder="e.g. llama3.2:3b or nomic-embed-text:latest"
                value={customIdentifier}
                onChange={(e) => setCustomIdentifier(e.target.value)}
                style={{ flex: 1, minWidth: 240, fontFamily: '"Courier New", monospace' }}
              />
              <button type="submit" className="ai-btn ai-btn-primary" disabled={resolvingId || !customIdentifier.trim()}>
                {resolvingId ? 'Checking...' : 'Check & Preview'}
              </button>
            </div>
            {resolvedId && (
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 10,
                  border: '1px solid #E7E8EC',
                  background: '#F8F7F3',
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10
                }}
              >
                <div>
                  <div style={{ fontFamily: 'Georgia, serif', fontWeight: 700, fontSize: 15 }}>
                    {resolvedId.identifier}
                    <span className={`laih-badge ${resolvedId.suitability.level}`} style={{ marginLeft: 8 }}>
                      {resolvedId.suitability.level}
                    </span>
                    {resolvedId.alreadyInstalled && (
                      <span className="laih-badge online" style={{ marginLeft: 6 }}>Already Installed</span>
                    )}
                  </div>
                  <div style={{ fontSize: 12.5, color: '#526077', marginTop: 2 }}>
                    {resolvedId.suitability.reason}
                    {resolvedId.libraryReachable === false ? ' · Note: Base model not confirmed on ollama.com/library.' : ''}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="ai-btn ai-btn-primary"
                    disabled={!runtime?.connected || resolvedId.alreadyInstalled}
                    onClick={() => {
                      const id = resolvedId.identifier;
                      setResolvedId(null);
                      setCustomIdentifier('');
                      void handleStartPull(id);
                    }}
                  >
                    <Download size={13} aria-hidden="true" />
                    <span>{resolvedId.alreadyInstalled ? 'Installed' : `Confirm Pull ${resolvedId.identifier}`}</span>
                  </button>
                  <button type="button" className="ai-btn" onClick={() => setResolvedId(null)}>
                    Dismiss
                  </button>
                </div>
              </div>
            )}
          </form>

          <div className="laih-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                <input
                  type="search"
                  className="ai-control-input"
                  aria-label="Search Ollama model catalog"
                  placeholder="Search models, families, capabilities..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  style={{ minWidth: 230 }}
                />
                <select
                  aria-label="Filter by installation status"
                  className="ai-control-input"
                  value={installedFilter}
                  onChange={(e) => setInstalledFilter(e.target.value as 'all' | 'installed' | 'not_installed')}
                >
                  <option value="all">All Statuses</option>
                  <option value="installed">Installed Only</option>
                  <option value="not_installed">Not Installed</option>
                </select>
                <select
                  aria-label="Filter by hardware suitability"
                  className="ai-control-input"
                  value={suitabilityFilter}
                  onChange={(e) => setSuitabilityFilter(e.target.value as 'all' | 'suitable' | 'constrained')}
                >
                  <option value="all">All Hardware</option>
                  <option value="suitable">Suitable Only</option>
                  <option value="constrained">Suitable &amp; Constrained</option>
                </select>
                <select
                  aria-label="Sort catalog"
                  className="ai-control-input"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'name' | 'size' | 'suitability')}
                >
                  <option value="name">Sort: Name</option>
                  <option value="size">Sort: Size</option>
                  <option value="suitability">Sort: Suitability</option>
                </select>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontFamily: '"Courier New", monospace', fontSize: 11, color: '#526077' }}>
                  {liveRegistrySynced ? 'Synced with ollama.com/library' : 'Curated registry'}
                </span>
                <button type="button" className="ai-btn" onClick={() => void loadAll(true)} disabled={loading}>
                  <RefreshCw size={12} className={loading ? 'spin-icon' : ''} aria-hidden="true" />
                  <span>Refresh Catalogue</span>
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {CATEGORY_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`laih-tab ${category === opt.id ? 'active' : ''}`}
                  onClick={() => setCategory(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="laih-catalog-grid">
            {catalog.map((item) => {
              const chosenTag = selectedVariants[item.id] || item.defaultTag;
              return (
                <article key={item.id} className="laih-model-card">
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 6 }}>
                      <div>
                        <div style={{ fontFamily: 'Georgia, serif', fontSize: 17, fontWeight: 700 }}>{item.family}</div>
                        <div style={{ fontFamily: '"Courier New", monospace', fontSize: 11, color: '#526077' }}>
                          {item.name} · {item.publisher}
                        </div>
                      </div>
                      {item.installed ? (
                        <span className="laih-badge online">Installed</span>
                      ) : item.suitability ? (
                        <span className={`laih-badge ${item.suitability.level}`}>{item.suitability.level}</span>
                      ) : null}
                    </div>

                    <p style={{ fontSize: 13.5, color: '#526077', margin: '0 0 10px', lineHeight: 1.45 }}>
                      {item.description}
                    </p>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 10 }}>
                      {item.capabilities.map((c) => (
                        <span key={c} className="laih-badge">{c}</span>
                      ))}
                      {item.estimatedDownloadBytes ? (
                        <span className="laih-badge">~{formatBytes(item.estimatedDownloadBytes)}</span>
                      ) : null}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, borderTop: '1px solid #E7E8EC', paddingTop: 10 }}>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <select
                        aria-label={`Variant for ${item.name}`}
                        className="ai-control-input"
                        style={{ flex: 1, fontFamily: '"Courier New", monospace', fontSize: 12 }}
                        value={chosenTag}
                        onChange={(e) => setSelectedVariants((prev) => ({ ...prev, [item.id]: e.target.value }))}
                      >
                        {item.variants.map((v) => (
                          <option key={v.tag} value={v.tag}>
                            {v.tag} ({v.parameterSize}{v.estimatedDownloadBytes ? ` · ~${formatBytes(v.estimatedDownloadBytes)}` : ''})
                          </option>
                        ))}
                      </select>

                      <a
                        href={item.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ai-btn"
                        title="Open official Ollama Library page"
                      >
                        <ExternalLink size={12} aria-hidden="true" />
                      </a>
                    </div>

                    {confirmInstallTag === chosenTag ? (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="ai-btn ai-btn-primary"
                          style={{ flex: 1 }}
                          onClick={() => void handleStartPull(chosenTag)}
                        >
                          Confirm Download
                        </button>
                        <button type="button" className="ai-btn" onClick={() => setConfirmInstallTag(null)}>
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="ai-btn ai-btn-primary"
                        disabled={!runtime?.connected || item.installedTags.includes(chosenTag)}
                        onClick={() => setConfirmInstallTag(chosenTag)}
                      >
                        <Download size={13} aria-hidden="true" />
                        <span>{item.installedTags.includes(chosenTag) ? 'Already Installed' : `Download ${chosenTag}`}</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. INSTALLED */}
      {activeTab === 'installed' && (
        <div className="laih-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="laih-eyebrow">INSTALLED OLLAMA INVENTORY</div>
          {installed.length === 0 ? (
            <div style={{ padding: 16, color: '#526077' }}>
              {runtime?.connected
                ? 'No models are currently installed in local Ollama. Use Discover to download a model.'
                : 'Ollama daemon is disconnected. Start Ollama to inspect installed models.'}
            </div>
          ) : (
            installed.map((m) => (
              <div
                key={m.name}
                style={{
                  padding: '14px',
                  border: m.isDefault ? '1.5px solid #2563EB' : '1px solid #E7E8EC',
                  borderRadius: 12,
                  background: m.isDefault ? '#EFF6FF' : '#F8F7F3',
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12
                }}
              >
                <div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <span style={{ fontFamily: 'Georgia, serif', fontSize: 16, fontWeight: 700 }}>{m.name}</span>
                    {m.isDefault && <span className="laih-badge default">DEFAULT</span>}
                    {m.isRunning && <span className="laih-badge online">RUNNING</span>}
                    <span className={`laih-badge ${m.suitability.level}`}>{m.suitability.level}</span>
                  </div>
                  <div style={{ fontFamily: '"Courier New", monospace', fontSize: 11.5, color: '#526077' }}>
                    {formatBytes(m.sizeBytes)}
                    {m.parameterSize ? ` · ${m.parameterSize}` : ''}
                    {m.quantizationLevel ? ` · ${m.quantizationLevel}` : ''}
                    {m.contextLength ? ` · ${m.contextLength.toLocaleString()} ctx` : ''}
                    {m.capabilities.length > 0 ? ` · [${m.capabilities.join(', ')}]` : ''}
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {!m.isDefault && (
                    <button type="button" className="ai-btn ai-btn-primary" onClick={() => void handleActivateModel(m.name)}>
                      Set Default
                    </button>
                  )}
                  <button
                    type="button"
                    className="ai-btn"
                    onClick={() => {
                      setPlayModel(m.name);
                      setActiveTab('playground');
                    }}
                  >
                    <Play size={12} aria-hidden="true" />
                    <span>Test</span>
                  </button>
                  {m.isRunning && (
                    <button type="button" className="ai-btn" onClick={() => void handleUnloadModel(m.name)}>
                      <Square size={12} aria-hidden="true" />
                      <span>Unload</span>
                    </button>
                  )}
                  {confirmDeleteModel === m.name ? (
                    <>
                      <button
                        type="button"
                        className="ai-btn"
                        style={{ borderColor: '#FECACA', background: '#FEF2F2', color: '#B91C1C' }}
                        onClick={() => void handleDeleteModel(m.name)}
                      >
                        Confirm Delete
                      </button>
                      <button type="button" className="ai-btn" onClick={() => setConfirmDeleteModel(null)}>
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="ai-btn"
                      disabled={m.isDefault}
                      title={m.isDefault ? 'Select another default model before removing' : 'Delete model from local disk'}
                      onClick={() => setConfirmDeleteModel(m.name)}
                    >
                      <Trash2 size={12} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 4. RUNNING */}
      {activeTab === 'running' && (
        <div className="laih-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="laih-eyebrow">LIVE LOADED MODELS (/api/ps)</div>
          {running.length === 0 ? (
            <div style={{ padding: 16, color: '#526077' }}>
              No models are currently loaded into RAM/VRAM. Models load automatically when inference runs.
            </div>
          ) : (
            running.map((r) => (
              <div
                key={r.name}
                style={{
                  padding: '12px 14px',
                  border: '1px solid #A7F3D0',
                  borderRadius: 10,
                  background: '#ECFDF5',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10
                }}
              >
                <div>
                  <div style={{ fontFamily: 'Georgia, serif', fontWeight: 700, fontSize: 15 }}>{r.name}</div>
                  <div style={{ fontFamily: '"Courier New", monospace', fontSize: 11.5, color: '#0F766E' }}>
                    {formatBytes(r.sizeBytes)} total · {formatBytes(r.sizeVramBytes)} VRAM · {r.processorSummary}
                  </div>
                </div>
                <button type="button" className="ai-btn" onClick={() => void handleUnloadModel(r.name)}>
                  <Square size={12} aria-hidden="true" />
                  <span>Unload</span>
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* 5. DOWNLOADS */}
      {activeTab === 'downloads' && (
        <div className="laih-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="laih-eyebrow">MODEL DOWNLOAD QUEUE</div>
          {downloads.length === 0 ? (
            <div style={{ padding: 16, color: '#526077' }}>
              No downloads started in this session. Open Discover Models to pull a model via Ollama.
            </div>
          ) : (
            downloads.map((job) => (
              <div
                key={job.id}
                style={{
                  padding: '12px 14px',
                  border: '1px solid #E7E8EC',
                  borderRadius: 10,
                  background: '#F8F7F3',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <div>
                    <strong style={{ fontFamily: 'Georgia, serif', fontSize: 15 }}>{job.modelName}</strong>
                    <span className="laih-badge" style={{ marginLeft: 8 }}>{job.status}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {(job.status === 'QUEUED' || job.status === 'DOWNLOADING' || job.status === 'VERIFYING') && (
                      <button type="button" className="ai-btn" onClick={() => void cancelLocalAiDownload(job.id).then(() => loadAll())}>
                        <XCircle size={12} aria-hidden="true" />
                        <span>Cancel</span>
                      </button>
                    )}
                    {(job.status === 'FAILED' || job.status === 'CANCELLED') && (
                      <button type="button" className="ai-btn ai-btn-primary" onClick={() => void retryLocalAiDownload(job.id).then(() => loadAll())}>
                        <RefreshCw size={12} aria-hidden="true" />
                        <span>Retry</span>
                      </button>
                    )}
                  </div>
                </div>
                <div className="laih-progress-track">
                  <div
                    className="laih-progress-fill"
                    style={{ width: job.indeterminate ? '35%' : `${job.percent ?? 0}%` }}
                  />
                </div>
                <div style={{ fontFamily: '"Courier New", monospace', fontSize: 11.5, color: '#526077' }}>
                  {job.phase}
                  {job.percent !== null ? ` · ${job.percent}%` : ' · Progress reported by Ollama stream'}
                  {job.totalBytes ? ` (${formatBytes(job.completedBytes)} / ${formatBytes(job.totalBytes)})` : ''}
                  {` · Started ${new Date(job.startedAt).toLocaleTimeString()}`}
                  {job.completedAt ? ` · Completed ${new Date(job.completedAt).toLocaleTimeString()}` : ''}
                  {job.error ? ` · Error: ${job.error}` : ''}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 6. PLAYGROUND & COMPARE */}
      {activeTab === 'playground' && (
        <div className="laih-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="laih-eyebrow">LOCAL MODEL PLAYGROUND &amp; COMPARISON</div>
          <form onSubmit={(e) => void handleRunPlayground(e)} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
              <select
                aria-label="Playground model"
                className="ai-control-input"
                value={playModel}
                onChange={(e) => setPlayModel(e.target.value)}
              >
                <option value="">-- Select installed model --</option>
                {installed.map((m) => (
                  <option key={m.name} value={m.name}>{m.name}</option>
                ))}
              </select>

              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                <input type="checkbox" checked={playJson} onChange={(e) => setPlayJson(e.target.checked)} />
                <span>Enforce JSON format</span>
              </label>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {PLAYGROUND_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  className="laih-tab"
                  onClick={() => {
                    setPlayPrompt(preset.prompt);
                    setPlayJson(Boolean(preset.json));
                  }}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <textarea
              className="ai-control-input"
              rows={3}
              aria-label="Playground prompt"
              value={playPrompt}
              onChange={(e) => setPlayPrompt(e.target.value)}
              style={{ width: '100%', boxSizing: 'border-box', fontFamily: '"Times New Roman", serif' }}
            />

            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                <span style={{ fontFamily: '"Courier New", monospace', fontSize: 11, color: '#526077' }}>Compare (2+):</span>
                {installed.map((m) => (
                  <label key={m.name} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12 }}>
                    <input
                      type="checkbox"
                      checked={compareModels.includes(m.name)}
                      onChange={(e) =>
                        setCompareModels((prev) =>
                          e.target.checked ? [...prev, m.name].slice(0, 4) : prev.filter((x) => x !== m.name)
                        )
                      }
                    />
                    <span>{m.name}</span>
                  </label>
                ))}
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="ai-btn" disabled={playRunning || compareModels.length < 2} onClick={() => void handleRunCompare()}>
                  Compare Selected
                </button>
                <button type="submit" className="ai-btn ai-btn-primary" disabled={playRunning || !playModel}>
                  <Play size={13} aria-hidden="true" />
                  <span>{playRunning ? 'Running...' : 'Run Test'}</span>
                </button>
              </div>
            </div>
          </form>

          {playResult && (
            <div style={{ padding: 14, borderRadius: 10, border: '1px solid #E7E8EC', background: '#F8F7F3' }}>
              <div style={{ fontFamily: '"Courier New", monospace', fontSize: 11.5, color: '#526077', marginBottom: 8 }}>
                {playResult.model} · {playResult.latencyMs}ms
                {playResult.evalCount !== null ? ` · ${playResult.evalCount} tokens` : ''}
                {playResult.tokensPerSecond !== null ? ` · ${playResult.tokensPerSecond} tok/s` : ''}
                {playResult.validJson !== null ? ` · JSON ${playResult.validJson ? 'Valid' : 'Invalid'}` : ''}
              </div>
              <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: '"Times New Roman", serif', fontSize: 14.5 }}>
                {playResult.error ? `Error: ${playResult.error}` : playResult.response}
              </pre>
            </div>
          )}

          {compareResults && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontFamily: '"Courier New", monospace', fontSize: 11.5, color: '#526077' }}>
                {compareResults.methodologyNote}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
                {compareResults.results.map((r) => (
                  <div key={r.model} style={{ padding: 12, borderRadius: 10, border: '1px solid #E7E8EC', background: '#F8F7F3' }}>
                    <div style={{ fontFamily: 'Georgia, serif', fontWeight: 700, marginBottom: 4 }}>{r.model}</div>
                    <div style={{ fontFamily: '"Courier New", monospace', fontSize: 11, color: '#526077', marginBottom: 8 }}>
                      {r.latencyMs}ms {r.tokensPerSecond ? `· ${r.tokensPerSecond} tok/s` : ''}
                    </div>
                    <div style={{ fontSize: 13.5, whiteSpace: 'pre-wrap' }}>{r.error || r.response}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 7. HARDWARE */}
      {activeTab === 'hardware' && hardware && (
        <div className="laih-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="laih-eyebrow">HARDWARE COMPATIBILITY ADVISOR ({hardware.detectionSource})</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
            <div>
              <div className="laih-kpi-label">OS &amp; ARCH</div>
              <div>{hardware.os} ({hardware.arch})</div>
            </div>
            <div>
              <div className="laih-kpi-label">CPU</div>
              <div>{hardware.cpuModel} ({hardware.cpuCores} cores)</div>
            </div>
            <div>
              <div className="laih-kpi-label">MEMORY &amp; STORAGE</div>
              <div>
                {formatBytes(hardware.totalRamBytes)} RAM ({formatBytes(hardware.freeRamBytes)} free) · {formatBytes(hardware.diskFreeBytes)} disk free
              </div>
            </div>
          </div>

          <ul style={{ margin: 0, paddingLeft: 18, color: '#526077', fontSize: 13.5 }}>
            {hardware.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>

          <div style={{ borderTop: '1px solid #E7E8EC', paddingTop: 12 }}>
            <div className="laih-kpi-label">MANUAL HARDWARE ESTIMATE OVERRIDE</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <input
                type="number"
                className="ai-control-input"
                placeholder="RAM (GB)"
                value={hwRamGb}
                onChange={(e) => setHwRamGb(e.target.value)}
                style={{ width: 110 }}
              />
              <input
                type="number"
                className="ai-control-input"
                placeholder="VRAM (GB)"
                value={hwVramGb}
                onChange={(e) => setHwVramGb(e.target.value)}
                style={{ width: 110 }}
              />
              <input
                type="number"
                className="ai-control-input"
                placeholder="Free Disk (GB)"
                value={hwDiskGb}
                onChange={(e) => setHwDiskGb(e.target.value)}
                style={{ width: 130 }}
              />
              <button
                type="button"
                className="ai-btn ai-btn-primary"
                onClick={() =>
                  void updateLocalAiHardwareOverride({
                    totalRamGb: hwRamGb ? Number(hwRamGb) : undefined,
                    vramGb: hwVramGb ? Number(hwVramGb) : undefined,
                    diskFreeGb: hwDiskGb ? Number(hwDiskGb) : undefined
                  }).then((res) => {
                    setHardware(res);
                    void loadAll();
                  })
                }
              >
                Apply Estimate
              </button>
              <button
                type="button"
                className="ai-btn"
                onClick={() =>
                  void updateLocalAiHardwareOverride({ reset: true }).then((res) => {
                    setHardware(res);
                    setHwRamGb('');
                    setHwVramGb('');
                    setHwDiskGb('');
                    void loadAll();
                  })
                }
              >
                Reset Detected
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
