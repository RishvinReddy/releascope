import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  BrainCircuit,
  Plus,
  Trash2,
  Send,
  Copy,
  Check,
  Sparkles,
  ArrowRight,
  PanelLeft,
  RefreshCw,
  AlertTriangle,
  Pin,
  Download,
  Bookmark,
  Shield,
  Paperclip,
  X,
  FileText,
  Image as ImageIcon
} from 'lucide-react';
import {
  API_BASE_URL,
  fetchAiChatRuntime,
  fetchAiChatContextOptions,
  fetchAiChatConversations,
  createAiChatConversation,
  fetchAiChatConversation,
  deleteAiChatConversation,
  sendAiChatMessage,
  fetchGitHubWorkspaceInventory,
  fetchAiWorkspaces,
  createAiWorkspace,
  deleteAiWorkspace,
  type AiRuntimeMetricsResponse,
  type AiChatContextOptions,
  type AiChatConversation,
  type AiChatMessage,
  type ChatContextType,
  type WorkspaceScopeMode,
  type WorkspacePreferences,
  type GitHubWorkspaceInventory,
  type AiWorkspace,
  type AiChatAttachmentPayload
} from '../../config/api';
import { useRouter } from '../../router/Router';
import { GITHUB_TOKENS_SYNC_EVENT } from '../settings/GitHubTokenManager';
import './ai-chat.css';

const TEXT_EXTENSIONS = new Set([
  'txt', 'md', 'markdown', 'log', 'json', 'yaml', 'yml', 'toml', 'ini', 'conf', 'cfg',
  'env', 'csv', 'tsv', 'xml', 'svg', 'html', 'htm', 'css', 'scss', 'less',
  'js', 'jsx', 'ts', 'tsx', 'mjs', 'cjs', 'py', 'rb', 'go', 'rs', 'java', 'kt',
  'c', 'h', 'cpp', 'hpp', 'cs', 'php', 'sh', 'bash', 'zsh', 'sql', 'graphql', 'gql',
  'dockerfile', 'makefile', 'gitignore', 'diff', 'patch'
]);

const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'ico', 'avif']);

function isImageFile(file: File): boolean {
  if (file.type.startsWith('image/') && file.type !== 'image/svg+xml') return true;
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  return IMAGE_EXTENSIONS.has(ext);
}

function isTextFile(file: File): boolean {
  if (file.type.startsWith('text/') || file.type === 'application/json' || file.type === 'application/xml' || file.type === 'image/svg+xml') {
    return true;
  }
  const lower = file.name.toLowerCase();
  if (lower === 'dockerfile' || lower === 'makefile' || lower.startsWith('.env')) return true;
  const ext = lower.split('.').pop() || '';
  return TEXT_EXTENSIONS.has(ext);
}

interface PendingAttachment extends AiChatAttachmentPayload {
  id: string;
  previewUrl?: string;
}

const SCOPE_MODES: Array<{ id: WorkspaceScopeMode; label: string }> = [
  { id: 'single_repo', label: 'Single Repo' },
  { id: 'multi_repo', label: 'Multi-Repo' },
  { id: 'entire_github', label: 'Entire GitHub' },
  { id: 'workflow_investigation', label: 'Workflow Investigation' },
  { id: 'pr_change_review', label: 'PR / Change Review' }
];

const PROMPTS_BY_SCOPE: Record<WorkspaceScopeMode, Array<{ title: string; subtitle: string; prompt: string }>> = {
  single_repo: [
    { title: 'Explain repository health', subtitle: 'CI runs, failures & recent commits', prompt: 'Summarize the delivery health, recent commits, and any CI failures in this repository.' },
    { title: 'Assess release readiness', subtitle: 'Blocking gates & missing checks', prompt: 'Is this repository ready to ship, or what blocking conditions remain?' },
    { title: 'Review recent code changes', subtitle: 'Risk areas & missing tests', prompt: 'Review recent commits and identify potential regression risks or missing tests.' },
    { title: 'Generate release notes', subtitle: 'Grounded in verified commits', prompt: 'Draft technical release notes from the verified recent commits in this repository.' }
  ],
  multi_repo: [
    { title: 'Compare selected repositories', subtitle: 'Cross-repo CI & release health', prompt: 'Compare the CI health, recent failures, and release readiness across the selected repositories.' },
    { title: 'Find recurring CI failures', subtitle: 'Shared failure patterns', prompt: 'Identify recurring CI/CD failure patterns across the selected repositories.' },
    { title: 'Cross-repo risk summary', subtitle: 'Unresolved findings & test gaps', prompt: 'Summarize unresolved findings and change risks across the selected repositories.' },
    { title: 'Portfolio release digest', subtitle: 'Executive engineering summary', prompt: 'Generate a concise engineering delivery summary for the selected repositories.' }
  ],
  entire_github: [
    { title: 'Analyze accessible GitHub account', subtitle: 'Account-wide inventory & health', prompt: 'Analyze my accessible GitHub repositories and summarize CI/CD health and recent activity.' },
    { title: 'Show failing workflows', subtitle: 'Repositories with CI failures', prompt: 'Which accessible repositories currently have failing GitHub Actions workflows?' },
    { title: 'Inactive repositories', subtitle: 'Activity & maintenance review', prompt: 'Which repositories in the accessible scope have had little or no recent activity?' },
    { title: 'Account engineering report', subtitle: 'Coverage-aware portfolio report', prompt: 'Generate an account-wide engineering health report noting any repositories with unavailable permissions.' }
  ],
  workflow_investigation: [
    { title: 'Investigate latest failure', subtitle: 'Correlate logs & 47-rule findings', prompt: 'Why did the latest CI/CD workflow fail and what evidence supports the root cause?' },
    { title: 'Recommend remediation steps', subtitle: 'Actionable fix & verification', prompt: 'What concrete investigation and remediation steps should we take for the failing job?' },
    { title: 'Explain release gate block', subtitle: 'Deterministic policy decision', prompt: 'Explain why the deterministic release gate blocked this workflow run.' },
    { title: 'Draft incident report', subtitle: 'Structured post-failure summary', prompt: 'Draft an incident summary based strictly on the retrieved workflow run and failure analysis.' }
  ],
  pr_change_review: [
    { title: 'Assess change risk', subtitle: 'Security, API & regression risk', prompt: 'Assess the change risk of the selected commits and highlight security-sensitive areas.' },
    { title: 'Recommend regression tests', subtitle: 'Edge cases & boundary checks', prompt: 'What regression tests should we run before merging or releasing these changes?' },
    { title: 'Summarize code changes', subtitle: 'Files & functional impact', prompt: 'Summarize the functional changes and affected components from the retrieved commit evidence.' },
    { title: 'Generate review checklist', subtitle: 'Engineer sign-off items', prompt: 'Create a focused code-review checklist based on the retrieved commit findings.' }
  ]
};

const MessageContent: React.FC<{ content: string }> = ({ content }) => {
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const parts = content.split(/(```[\s\S]*?```)/g);

  const handleCopy = async (code: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1500);
    } catch {
      setCopiedIdx(null);
    }
  };

  return (
    <div className="acc-msg-body">
      {parts.map((part, idx) => {
        if (part.startsWith('```') && part.endsWith('```')) {
          const clean = part.replace(/^```[^\n]*\n?/, '').replace(/```$/, '');
          return (
            <div key={idx} className="acc-code-block">
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 6 }}>
                <button
                  type="button"
                  className="ai-btn"
                  style={{ padding: '3px 8px', fontSize: 10.5 }}
                  onClick={() => void handleCopy(clean, idx)}
                >
                  {copiedIdx === idx ? <Check size={11} /> : <Copy size={11} />}
                  <span>{copiedIdx === idx ? 'Copied' : 'Copy code'}</span>
                </button>
              </div>
              <pre style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{clean}</pre>
            </div>
          );
        }
        return <span key={idx}>{part}</span>;
      })}
    </div>
  );
};

export const AiCommandCenterPage: React.FC = () => {
  const { navigate } = useRouter();
  const [runtime, setRuntime] = useState<AiRuntimeMetricsResponse | null>(null);
  const [contextOptions, setContextOptions] = useState<AiChatContextOptions>({
    repositories: [],
    analyses: [],
    commits: []
  });
  const [conversations, setConversations] = useState<AiChatConversation[]>([]);
  const [workspaces, setWorkspaces] = useState<AiWorkspace[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AiChatMessage[]>([]);

  // Workspace & Scope State
  const [scopeMode, setScopeMode] = useState<WorkspaceScopeMode>('single_repo');
  const [selectedRepos, setSelectedRepos] = useState<string[]>([]);
  const [pinnedRepos, setPinnedRepos] = useState<string[]>([]);
  const [preferences, setPreferences] = useState<WorkspacePreferences>({
    contextDepth: 'workflows',
    timeRange: '7d',
    analysisFocus: 'general',
    evidenceMode: 'detailed'
  });

  // GitHub Inventory State
  const [inventory, setInventory] = useState<GitHubWorkspaceInventory | null>(null);
  const [repoSearch, setRepoSearch] = useState('');
  const [visibilityFilter, setVisibilityFilter] = useState<'all' | 'public' | 'private'>('all');
  const [invPage, setInvPage] = useState(1);
  const [invLoading, setInvLoading] = useState(false);

  // Legacy single context fallback
  const [contextType, setContextType] = useState<ChatContextType>('general');
  const [contextId, setContextId] = useState<string>('');
  const [workspaceNameInput, setWorkspaceNameInput] = useState('');

  const [inputText, setInputText] = useState('');
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [sending, setSending] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const skipNextFetchIdRef = useRef<string | null>(null);

  const loadInventory = useCallback(async (pageNum = 1, append = false) => {
    setInvLoading(true);
    try {
      const inv = await fetchGitHubWorkspaceInventory({
        page: pageNum,
        perPage: 20,
        search: repoSearch || undefined,
        visibility: visibilityFilter
      });
      setInventory((prev) =>
        append && prev
          ? { ...inv, repositories: [...prev.repositories, ...inv.repositories] }
          : inv
      );
      setInvPage(pageNum);
    } catch {
      // Keep previous inventory if transient failure
    } finally {
      setInvLoading(false);
    }
  }, [repoSearch, visibilityFilter]);

  const loadBootstrap = useCallback(async () => {
    const [rt, opts, convRes, wsRes] = await Promise.all([
      fetchAiChatRuntime().catch(() => null),
      fetchAiChatContextOptions().catch(() => ({ repositories: [], analyses: [], commits: [] })),
      fetchAiChatConversations().catch(() => ({ conversations: [] })),
      fetchAiWorkspaces().catch(() => ({ workspaces: [] }))
    ]);
    if (rt) setRuntime(rt);
    setContextOptions(opts);
    setConversations(convRes.conversations);
    setWorkspaces(wsRes.workspaces);
  }, []);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  useEffect(() => {
    void loadInventory(1, false);
  }, [loadInventory]);

  useEffect(() => {
    const onTokenSync = () => {
      void loadInventory(1, false);
    };
    window.addEventListener(GITHUB_TOKENS_SYNC_EVENT, onTokenSync);
    return () => window.removeEventListener(GITHUB_TOKENS_SYNC_EVENT, onTokenSync);
  }, [loadInventory]);

  useEffect(() => {
    if (!activeConvId) {
      setMessages([]);
      return;
    }
    if (skipNextFetchIdRef.current === activeConvId) {
      skipNextFetchIdRef.current = null;
      return;
    }
    let cancelled = false;
    fetchAiChatConversation(activeConvId)
      .then((res) => {
        if (!cancelled) {
          setMessages(res.messages);
          setContextType(res.conversation.contextType);
          setContextId(res.conversation.contextId || '');
        }
      })
      .catch(() => {
        if (!cancelled) setMessages([]);
      });
    return () => {
      cancelled = true;
    };
  }, [activeConvId]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleToggleRepo = (fullName: string) => {
    if (scopeMode === 'single_repo' || scopeMode === 'workflow_investigation' || scopeMode === 'pr_change_review') {
      setSelectedRepos([fullName]);
    } else {
      setSelectedRepos((prev) =>
        prev.includes(fullName) ? prev.filter((r) => r !== fullName) : [...prev, fullName]
      );
    }
  };

  const handleTogglePin = (fullName: string) => {
    setPinnedRepos((prev) =>
      prev.includes(fullName) ? prev.filter((r) => r !== fullName) : [...prev, fullName]
    );
  };

  const handleSaveWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspaceNameInput.trim()) return;
    try {
      const res = await createAiWorkspace({
        name: workspaceNameInput.trim(),
        scopeMode,
        selectedRepos,
        pinnedRepos,
        preferences
      });
      setWorkspaces((prev) => [res.workspace, ...prev]);
      setWorkspaceNameInput('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save workspace.');
    }
  };

  const handleLoadWorkspace = (ws: AiWorkspace) => {
    setScopeMode(ws.scopeMode);
    setSelectedRepos(ws.selectedRepos);
    setPinnedRepos(ws.pinnedRepos);
    setPreferences(ws.preferences);
  };

  const handleNewConversation = () => {
    setError(null);
    setActiveConvId(null);
    setMessages([]);
    setMobileHistoryOpen(false);
  };

  const handleDeleteConversation = async (id: string) => {
    try {
      await deleteAiChatConversation(id);
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeConvId === id) {
        setActiveConvId(null);
        setMessages([]);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete conversation.');
    }
  };

  const processAttachedFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).slice(0, Math.max(0, 5 - attachments.length));
    if (files.length === 0) return;

    const loaded: PendingAttachment[] = [];
    for (const file of files) {
      if (file.size > 5 * 1024 * 1024) {
        setError(`File "${file.name}" exceeds the 5 MB attachment limit.`);
        continue;
      }

      if (isImageFile(file)) {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
          reader.onerror = () => reject(new Error('Failed to read image file'));
          reader.readAsDataURL(file);
        });
        if (dataUrl) {
          loaded.push({
            id: `${file.name}-${Date.now()}-${Math.random()}`,
            name: file.name,
            mimeType: file.type || 'image/png',
            kind: 'image',
            sizeBytes: file.size,
            content: dataUrl,
            previewUrl: dataUrl
          });
        }
      } else if (isTextFile(file)) {
        const textContent = await file.text();
        loaded.push({
          id: `${file.name}-${Date.now()}-${Math.random()}`,
          name: file.name,
          mimeType: file.type || 'text/plain',
          kind: 'text',
          sizeBytes: file.size,
          content: textContent.slice(0, 24000)
        });
      } else {
        loaded.push({
          id: `${file.name}-${Date.now()}-${Math.random()}`,
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          kind: 'binary',
          sizeBytes: file.size,
          content: ''
        });
      }
    }

    if (loaded.length > 0) {
      setAttachments((prev) => [...prev, ...loaded].slice(0, 5));
    }
  };

  const handleSendMessage = async (textOverride?: string) => {
    const rawContent = (textOverride ?? inputText).trim();
    const pendingAttachments = attachments;
    const content = rawContent || (pendingAttachments.length > 0 ? 'Analyze the attached file(s).' : '');
    if (!content || sending) return;

    setSending(true);
    setError(null);
    try {
      let targetConvId = activeConvId;
      if (!targetConvId) {
        const created = await createAiChatConversation({
          title: content.slice(0, 60),
          contextType: selectedRepos.length > 0 || scopeMode === 'entire_github' ? 'general' : contextType,
          contextId: selectedRepos.length > 0 || scopeMode === 'entire_github' ? null : (contextType === 'general' ? null : contextId)
        });
        targetConvId = created.conversation.id;
        skipNextFetchIdRef.current = targetConvId;
        setConversations((prev) => [created.conversation, ...prev]);
        setActiveConvId(targetConvId);
      }

      const res = await sendAiChatMessage(targetConvId, {
        message: content,
        contextType,
        contextId: contextType === 'general' ? null : contextId,
        scopeMode,
        selectedRepos,
        preferences,
        attachments:
          pendingAttachments.length > 0
            ? pendingAttachments.map(({ name, mimeType, kind, sizeBytes, content: fileContent }) => ({
                name,
                mimeType,
                kind,
                sizeBytes,
                content: fileContent
              }))
            : undefined
      });

      setMessages((prev) => [...prev, res.userMessage, res.assistantMessage]);
      setAttachments([]);
      setConversations((prev) =>
        prev.map((c) => (c.id === res.conversation.id ? res.conversation : c))
      );
      if (!textOverride) setInputText('');
      void fetchAiChatRuntime().then(setRuntime).catch(() => null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSendMessage();
    }
  };

  const activePrompts = PROMPTS_BY_SCOPE[scopeMode] || PROMPTS_BY_SCOPE.single_repo;

  return (
    <div className="acc-shell" role="main" aria-label="Releascope AI Command Center">
      {/* Left: Saved Workspaces & Conversation History */}
      <aside className={`acc-sidebar${mobileHistoryOpen ? ' mobile-open' : ''}`} aria-label="Conversation history">
        <div className="acc-sidebar-top">
          <span className="ai-eyebrow" style={{ margin: 0 }}>CONVERSATIONS</span>
          <button
            type="button"
            className="ai-btn ai-btn-primary"
            style={{ padding: '6px 10px', fontSize: 11.5 }}
            onClick={handleNewConversation}
          >
            <Plus size={13} aria-hidden="true" />
            <span>New</span>
          </button>
        </div>

        <div className="acc-conv-list">
          {conversations.length === 0 ? (
            <div style={{ padding: '12px 6px', fontSize: 13, color: '#526077', textAlign: 'center' }}>
              No saved conversations yet.
            </div>
          ) : (
            conversations.map((conv) => (
              <div
                key={conv.id}
                className={`acc-conv-row${activeConvId === conv.id ? ' active' : ''}`}
              >
                <button
                  type="button"
                  className="acc-conv-btn"
                  onClick={() => {
                    setActiveConvId(conv.id);
                    setMobileHistoryOpen(false);
                  }}
                >
                  <span className="acc-conv-title">{conv.title}</span>
                  <span className="acc-conv-meta">{conv.contextLabel || conv.contextType}</span>
                </button>
                <button
                  type="button"
                  className="acc-del-btn"
                  aria-label={`Delete conversation ${conv.title}`}
                  onClick={() => void handleDeleteConversation(conv.id)}
                >
                  <Trash2 size={13} aria-hidden="true" />
                </button>
              </div>
            ))
          )}
        </div>

        {/* Saved Workspaces */}
        <div style={{ borderTop: '1px solid #E7E8EC', paddingTop: 12 }}>
          <div className="ai-eyebrow" style={{ marginBottom: 8 }}>SAVED WORKSPACES</div>
          {workspaces.length === 0 ? (
            <div style={{ fontSize: 12.5, color: '#526077' }}>Save a repository selection on the right.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {workspaces.map((ws) => (
                <div key={ws.id} className="acc-conv-row">
                  <button
                    type="button"
                    className="acc-conv-btn"
                    onClick={() => handleLoadWorkspace(ws)}
                  >
                    <span className="acc-conv-title">{ws.name}</span>
                    <span className="acc-conv-meta">
                      {ws.scopeMode} · {ws.selectedRepos.length} repo(s)
                    </span>
                  </button>
                  <button
                    type="button"
                    className="acc-del-btn"
                    aria-label={`Delete workspace ${ws.name}`}
                    onClick={() => void deleteAiWorkspace(ws.id).then(() => setWorkspaces((p) => p.filter((x) => x.id !== ws.id)))}
                  >
                    <Trash2 size={12} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>

      {/* Center: Conversational Engineering Panel */}
      <section className="acc-main">
        <header className="acc-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              className="ai-btn acc-mobile-hist-btn"
              aria-label="Toggle conversation history"
              onClick={() => setMobileHistoryOpen((v) => !v)}
            >
              <PanelLeft size={14} aria-hidden="true" />
            </button>
            <BrainCircuit size={22} color="#2563EB" aria-hidden="true" />
            <div>
              <div className="acc-eyebrow">RELEASCOPE ENGINEERING INTELLIGENCE</div>
              <h1 className="acc-title">Releascope AI</h1>
            </div>
          </div>

          <div className="acc-header-right">
            <span className={`acc-chip ${inventory?.connected ? 'online' : 'offline'}`}>
              GitHub: {inventory?.authenticatedUser || 'Not connected'}
            </span>
            <span className={`acc-chip ${runtime?.daemonAvailable ? 'online' : 'offline'}`}>
              {runtime?.daemonAvailable ? 'Ollama Online' : 'Ollama Offline'}
            </span>
            <span className="acc-chip">{runtime?.modelName || 'qwen3.5:9b'}</span>
            {activeConvId && (
              <a
                href={`${API_BASE_URL}/ai/chat/conversations/${encodeURIComponent(activeConvId)}/export?format=markdown`}
                download={`releascope-investigation-${activeConvId}.md`}
                className="ai-btn"
                style={{ padding: '5px 10px', fontSize: 11.5, textDecoration: 'none' }}
              >
                <Download size={12} aria-hidden="true" />
                <span>Export MD</span>
              </a>
            )}
          </div>
        </header>

        {/* 5 Operating Scopes */}
        <div className="acc-scope-tabs" role="tablist" aria-label="AI operating scopes">
          {SCOPE_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={scopeMode === m.id}
              className={`acc-scope-btn${scopeMode === m.id ? ' active' : ''}`}
              onClick={() => setScopeMode(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Active Context Summary */}
        <div className="acc-context-bar" aria-label="Investigation context summary">
          <span className="ai-eyebrow" style={{ margin: 0 }}>ACTIVE SCOPE:</span>
          <span className="acc-chip">
            {scopeMode === 'entire_github'
              ? `Entire Accessible GitHub (${inventory?.totalCount ?? 0} repos)`
              : selectedRepos.length > 0
                ? `${selectedRepos.length} repo(s): ${selectedRepos.slice(0, 2).join(', ')}${selectedRepos.length > 2 ? '...' : ''}`
                : 'General / Local Records'}
          </span>

          {selectedRepos.length === 0 && scopeMode !== 'entire_github' && (
            <select
              aria-label="Fallback record context"
              className="acc-select"
              value={contextType === 'general' ? 'general' : `${contextType}:${contextId}`}
              onChange={(e) => {
                const val = e.target.value;
                if (val === 'general') {
                  setContextType('general');
                  setContextId('');
                } else {
                  const [ct, cid] = val.split(':');
                  setContextType(ct as ChatContextType);
                  setContextId(cid);
                }
              }}
            >
              <option value="general">General Engineering</option>
              {contextOptions.analyses.map((a) => (
                <option key={a.id} value={`analysis:${a.id}`}>Analysis: {a.label}</option>
              ))}
              {contextOptions.commits.map((c) => (
                <option key={c.sha} value={`commit:${c.sha}`}>Commit: {c.repoFullName}@{c.sha.slice(0, 7)}</option>
              ))}
            </select>
          )}
        </div>

        {/* Conversation Thread */}
        <div className="acc-thread">
          {messages.length === 0 ? (
            <div className="acc-empty">
              <h2 className="acc-empty-title">Engineering intelligence, in conversation.</h2>
              <p className="acc-empty-desc">
                Investigate delivery failures, understand code changes, evaluate release readiness and explore your repositories using local AI.
              </p>

              <div className="acc-prompts-grid">
                {activePrompts.map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    className="acc-prompt-btn"
                    onClick={() => void handleSendMessage(item.prompt)}
                  >
                    <div className="acc-prompt-title">{item.title}</div>
                    <div className="acc-prompt-sub">{item.subtitle}</div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <article key={msg.id} className={`acc-msg ${msg.role}`}>
                <div className="acc-msg-top">
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                    <strong>{msg.role === 'user' ? 'ENGINEER' : 'RELEASCOPE AI'}</strong>
                    {msg.role === 'assistant' && (
                      <>
                        <span className="acc-chip" style={{ padding: '2px 8px', fontSize: 10 }}>
                          <Sparkles size={10} aria-hidden="true" /> AI-GENERATED ADVISORY
                        </span>
                        <span className="acc-chip" style={{ padding: '2px 8px', fontSize: 10 }}>
                          {msg.metadata?.groundingMode === 'repository_evidence'
                            ? 'Repository Evidence'
                            : 'General Knowledge'}
                        </span>
                        {msg.metadata?.coverage && (
                          <span className="acc-chip" style={{ padding: '2px 8px', fontSize: 10 }}>
                            Coverage: {msg.metadata.coverage.analyzedRepos}/{msg.metadata.coverage.discoveredRepos} repos
                          </span>
                        )}
                      </>
                    )}
                  </div>
                  <span>
                    {msg.model ? `${msg.model} · ` : ''}
                    {new Date(msg.createdAt).toLocaleTimeString()}
                  </span>
                </div>

                {msg.status !== 'COMPLETED' && msg.role === 'assistant' ? (
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, color: '#92400E', fontSize: 14.5 }}>
                    <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                    <span>{msg.content}</span>
                  </div>
                ) : (
                  <MessageContent content={msg.content} />
                )}

                {msg.metadata?.attachments && msg.metadata.attachments.length > 0 && (
                  <div className="acc-refs-row">
                    <span style={{ fontFamily: '"Courier New", Courier, monospace', fontSize: 11, color: '#526077' }}>
                      ATTACHED:
                    </span>
                    {msg.metadata.attachments.map((att, idx) => (
                      <span key={`${att.name}-${idx}`} className="acc-ref-pill">
                        {att.name} ({att.kind})
                      </span>
                    ))}
                  </div>
                )}

                {msg.metadata?.evidenceReferences && msg.metadata.evidenceReferences.length > 0 && (
                  <div className="acc-refs-row">
                    <span style={{ fontFamily: '"Courier New", Courier, monospace', fontSize: 11, color: '#526077' }}>
                      EVIDENCE:
                    </span>
                    {msg.metadata.evidenceReferences.map((ref) => (
                      <span key={ref} className="acc-ref-pill">{ref}</span>
                    ))}
                  </div>
                )}

                {msg.metadata?.suggestedActions && msg.metadata.suggestedActions.length > 0 && (
                  <div className="acc-actions-row">
                    {msg.metadata.suggestedActions.map((act) => (
                      <button
                        key={`${act.route}-${act.label}`}
                        type="button"
                        className="ai-btn"
                        style={{ padding: '5px 10px', fontSize: 11.5 }}
                        onClick={() => navigate(act.route)}
                      >
                        <span>{act.label}</span>
                        <ArrowRight size={12} aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                )}
              </article>
            ))
          )}
          <div ref={threadEndRef} />
        </div>

        {/* Composer */}
        <footer
          className="acc-composer"
          onDragOver={(e) => {
            e.preventDefault();
          }}
          onDrop={(e) => {
            e.preventDefault();
            if (e.dataTransfer?.files?.length) {
              void processAttachedFiles(e.dataTransfer.files);
            }
          }}
        >
          {error && (
            <div className="sc-feedback-err" role="alert" style={{ marginBottom: 10 }}>
              {error}
            </div>
          )}

          {attachments.length > 0 && (
            <div className="acc-attachments-bar">
              {attachments.map((att) => (
                <div key={att.id} className="acc-attachment-chip">
                  {att.previewUrl ? (
                    <img src={att.previewUrl} alt={att.name} className="acc-attachment-thumb" />
                  ) : att.kind === 'image' ? (
                    <ImageIcon size={13} aria-hidden="true" />
                  ) : (
                    <FileText size={13} aria-hidden="true" />
                  )}
                  <span className="acc-attachment-name" title={att.name}>{att.name}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${att.name}`}
                    className="acc-attachment-remove"
                    onClick={() => setAttachments((prev) => prev.filter((item) => item.id !== att.id))}
                  >
                    <X size={12} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="*/*"
            aria-label="Attach files or images"
            style={{ display: 'none' }}
            onChange={(e) => {
              if (e.target.files?.length) {
                void processAttachedFiles(e.target.files);
                e.target.value = '';
              }
            }}
          />

          <div className="acc-composer-row">
            <button
              type="button"
              className="ai-btn"
              style={{ height: 48, padding: '0 12px', flexShrink: 0 }}
              title="Attach any file (PNG, JPG, WebP, SVG, logs, code, JSON, YAML, PDF, etc.)"
              aria-label="Attach files or images"
              disabled={sending || attachments.length >= 5}
              onClick={() => fileInputRef.current?.click()}
            >
              <Paperclip size={15} aria-hidden="true" />
            </button>
            <textarea
              className="acc-textarea"
              aria-label="Ask Releascope AI"
              placeholder="Ask Releascope AI, or paste / drop PNGs, logs, code, or any file..."
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              onPaste={(e) => {
                const items = e.clipboardData?.files;
                if (items && items.length > 0) {
                  void processAttachedFiles(items);
                }
              }}
              disabled={sending}
            />
            <button
              type="button"
              className="ai-btn ai-btn-primary"
              style={{ height: 48, padding: '0 18px' }}
              disabled={sending || (!inputText.trim() && attachments.length === 0)}
              onClick={() => void handleSendMessage()}
            >
              {sending ? (
                <>
                  <RefreshCw size={14} className="spin-icon" aria-hidden="true" />
                  <span>Thinking...</span>
                </>
              ) : (
                <>
                  <Send size={14} aria-hidden="true" />
                  <span>Send</span>
                </>
              )}
            </button>
          </div>
        </footer>
      </section>

      {/* Right: GitHub Workspace Selector, Permissions & Advanced Controls */}
      <aside className="acc-right-panel" aria-label="GitHub Workspace Selector">
        <div>
          <div className="ai-eyebrow" style={{ marginBottom: 6 }}>GITHUB WORKSPACE SELECTOR</div>
          <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
            <input
              type="search"
              className="ai-control-input"
              style={{ flex: 1, minWidth: 0 }}
              aria-label="Search GitHub repositories"
              placeholder="Search owner/repo..."
              value={repoSearch}
              onChange={(e) => setRepoSearch(e.target.value)}
            />
            <select
              className="acc-select"
              aria-label="Filter repository visibility"
              value={visibilityFilter}
              onChange={(e) => setVisibilityFilter(e.target.value as 'all' | 'public' | 'private')}
            >
              <option value="all">All</option>
              <option value="public">Public</option>
              <option value="private">Private</option>
            </select>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, fontFamily: '"Courier New", Courier, monospace', fontSize: 11, color: '#526077' }}>
            <span>{inventory?.repositories.length || 0} shown ({inventory?.totalCount || 0} total)</span>
            <div style={{ display: 'flex', gap: 6 }}>
              {scopeMode === 'multi_repo' && inventory && inventory.repositories.length > 0 && (
                <button
                  type="button"
                  className="ai-btn"
                  style={{ padding: '2px 7px', fontSize: 10.5 }}
                  onClick={() => setSelectedRepos(inventory.repositories.map((r) => r.fullName))}
                >
                  Select All
                </button>
              )}
              {selectedRepos.length > 0 && (
                <button
                  type="button"
                  className="ai-btn"
                  style={{ padding: '2px 7px', fontSize: 10.5 }}
                  onClick={() => setSelectedRepos([])}
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 220, overflowY: 'auto' }}>
            {invLoading && (!inventory || inventory.repositories.length === 0) ? (
              <div style={{ fontSize: 12, color: '#526077' }}>Loading repositories...</div>
            ) : !inventory || inventory.repositories.length === 0 ? (
              <div style={{ fontSize: 12.5, color: '#526077' }}>
                No repositories found. Connect GitHub in Settings or sync in Continuous Monitor.
              </div>
            ) : (
              inventory.repositories.map((r) => {
                const isSelected = selectedRepos.includes(r.fullName);
                const isPinned = pinnedRepos.includes(r.fullName);
                return (
                  <div key={r.id} className={`acc-repo-item${isSelected ? ' selected' : ''}`}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', flex: 1, minWidth: 0 }}>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleToggleRepo(r.fullName)}
                      />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {r.fullName}
                      </span>
                    </label>
                    <button
                      type="button"
                      className="acc-del-btn"
                      aria-label={`Pin ${r.fullName}`}
                      onClick={() => handleTogglePin(r.fullName)}
                      style={{ color: isPinned ? '#2563EB' : '#94A3B8' }}
                    >
                      <Pin size={12} aria-hidden="true" />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {inventory?.hasNextPage && (
            <button
              type="button"
              className="ai-btn"
              style={{ width: '100%', marginTop: 8, padding: '6px' }}
              onClick={() => void loadInventory(invPage + 1, true)}
              disabled={invLoading}
            >
              Load More Repositories
            </button>
          )}
        </div>

        {/* Advanced Context Controls */}
        <div style={{ borderTop: '1px solid #E7E8EC', paddingTop: 12 }}>
          <div className="ai-eyebrow" style={{ marginBottom: 8 }}>ANALYSIS CONTROLS</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <span style={{ fontFamily: '"Courier New", Courier, monospace', fontSize: 10, color: '#526077', textTransform: 'uppercase' }}>Context</span>
              <select
                aria-label="Context depth"
                className="acc-select"
                value={preferences.contextDepth}
                onChange={(e) => setPreferences((p) => ({ ...p, contextDepth: e.target.value as WorkspacePreferences['contextDepth'] }))}
              >
                <option value="metadata">Metadata Only</option>
                <option value="workflows">Workflows</option>
                <option value="commits_prs">Commits &amp; PRs</option>
                <option value="expanded">Expanded</option>
              </select>
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <span style={{ fontFamily: '"Courier New", Courier, monospace', fontSize: 10, color: '#526077', textTransform: 'uppercase' }}>Window</span>
              <select
                aria-label="Analysis time range"
                className="acc-select"
                value={preferences.timeRange}
                onChange={(e) => setPreferences((p) => ({ ...p, timeRange: e.target.value as WorkspacePreferences['timeRange'] }))}
              >
                <option value="24h">Last 24h</option>
                <option value="7d">Last 7 days</option>
                <option value="30d">Last 30 days</option>
                <option value="90d">Last 90 days</option>
              </select>
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <span style={{ fontFamily: '"Courier New", Courier, monospace', fontSize: 10, color: '#526077', textTransform: 'uppercase' }}>Focus</span>
              <select
                aria-label="Analysis focus"
                className="acc-select"
                value={preferences.analysisFocus}
                onChange={(e) => setPreferences((p) => ({ ...p, analysisFocus: e.target.value as WorkspacePreferences['analysisFocus'] }))}
              >
                <option value="general">General</option>
                <option value="reliability">Reliability</option>
                <option value="security">Security</option>
                <option value="ci_cd">CI/CD</option>
                <option value="release_readiness">Readiness</option>
              </select>
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <span style={{ fontFamily: '"Courier New", Courier, monospace', fontSize: 10, color: '#526077', textTransform: 'uppercase' }}>Detail</span>
              <select
                aria-label="Evidence detail"
                className="acc-select"
                value={preferences.evidenceMode}
                onChange={(e) => setPreferences((p) => ({ ...p, evidenceMode: e.target.value as WorkspacePreferences['evidenceMode'] }))}
              >
                <option value="concise">Concise</option>
                <option value="detailed">Detailed</option>
                <option value="report">Full Report</option>
              </select>
            </label>
          </div>
        </div>

        {/* Save Workspace */}
        <form onSubmit={(e) => void handleSaveWorkspace(e)} style={{ borderTop: '1px solid #E7E8EC', paddingTop: 12 }}>
          <div className="ai-eyebrow" style={{ marginBottom: 6 }}>SAVE WORKSPACE</div>
          <div style={{ display: 'flex', gap: 6 }}>
            <input
              type="text"
              className="ai-control-input"
              style={{ flex: 1, minWidth: 0 }}
              aria-label="Workspace name"
              placeholder="e.g. Winter Release"
              value={workspaceNameInput}
              onChange={(e) => setWorkspaceNameInput(e.target.value)}
            />
            <button type="submit" className="ai-btn ai-btn-primary" style={{ padding: '6px 10px' }} disabled={!workspaceNameInput.trim()}>
              <Bookmark size={12} aria-hidden="true" />
              <span>Save</span>
            </button>
          </div>
        </form>

        {/* Permission Matrix */}
        {inventory && (
          <div style={{ borderTop: '1px solid #E7E8EC', paddingTop: 12 }}>
            <div className="ai-eyebrow" style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 6 }}>
              <Shield size={11} aria-hidden="true" />
              <span>GITHUB PERMISSIONS</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {inventory.capabilities.map((cap) => (
                <div key={cap.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: '"Courier New", Courier, monospace', fontSize: 11 }}>
                  <span style={{ color: '#172033' }}>{cap.requiredPermission}</span>
                  <span style={{ color: cap.status === 'AVAILABLE' ? '#0F766E' : '#B45309', fontWeight: 700 }}>
                    {cap.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};
