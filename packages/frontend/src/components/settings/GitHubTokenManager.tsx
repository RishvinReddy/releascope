import React, { useState, useEffect, useCallback } from 'react';
import {
  KeyRound,
  Plus,
  CheckCircle2,
  RefreshCw,
  Trash2,
  Eye,
  EyeOff,
  Layers,
  ExternalLink,
  ShieldCheck,
  AlertTriangle
} from 'lucide-react';
import {
  fetchGitHubTokens,
  saveGitHubToken,
  activateGitHubToken,
  updateGitHubToken,
  verifyGitHubTokenById,
  deleteGitHubToken,
  type GitHubTokensResponse
} from '../../config/api';

export const GITHUB_TOKENS_SYNC_EVENT = 'releascope-github-tokens-changed';

export interface GitHubTokenManagerProps {
  onChanged?: () => void;
}

export const GitHubTokenManager: React.FC<GitHubTokenManagerProps> = ({ onChanged }) => {
  const [data, setData] = useState<GitHubTokensResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [tokenInput, setTokenInput] = useState('');
  const [labelInput, setLabelInput] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [activateOnSave, setActivateOnSave] = useState(true);
  const [multiOnSave, setMultiOnSave] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const loadTokens = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchGitHubTokens();
      setData(res);
    } catch (err: unknown) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to load GitHub token vault.'
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTokens();
  }, [loadTokens]);

  const notifySync = () => {
    window.dispatchEvent(new Event(GITHUB_TOKENS_SYNC_EVENT));
    onChanged?.();
  };

  const handleSaveToken = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = tokenInput.trim();
    if (!raw || saving) return;

    setSaving(true);
    setFeedback(null);
    try {
      const res = await saveGitHubToken({
        token: raw,
        label: labelInput.trim() || undefined,
        activate: activateOnSave,
        multiEnabled: multiOnSave
      });
      setTokenInput('');
      setLabelInput('');
      setShowToken(false);
      setFeedback({
        ok: true,
        text: `Saved & verified "${res.token.label}" (${res.token.maskedPreview}).`
      });
      await loadTokens();
      notifySync();
    } catch (err: unknown) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to verify and save GitHub token.'
      });
    } finally {
      setSaving(false);
    }
  };

  const handleActivate = async (id: string) => {
    setBusyId(id);
    setFeedback(null);
    try {
      const res = await activateGitHubToken(id);
      setFeedback({ ok: true, text: `Switched active GitHub token to "${res.token.label}".` });
      await loadTokens();
      notifySync();
    } catch (err: unknown) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Failed to activate token.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleMulti = async (id: string, nextValue: boolean) => {
    setBusyId(id);
    setFeedback(null);
    try {
      await updateGitHubToken(id, { isMultiEnabled: nextValue });
      await loadTokens();
      notifySync();
    } catch (err: unknown) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Failed to update pool setting.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleVerify = async (id: string) => {
    setBusyId(id);
    setFeedback(null);
    try {
      const res = await verifyGitHubTokenById(id);
      setFeedback({
        ok: res.token.status === 'VALID',
        text:
          res.token.status === 'VALID'
            ? `Verified "${res.token.label}" (@${res.token.githubLogin || 'github'}) · ${res.token.rateLimitRemaining ?? '—'}/${res.token.rateLimitLimit ?? '—'} quota.`
            : `Token "${res.token.label}" status: ${res.token.status} (${res.token.lastError || 'check permissions'}).`
      });
      await loadTokens();
      notifySync();
    } catch (err: unknown) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Failed to verify token.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string, label: string) => {
    setBusyId(id);
    setFeedback(null);
    try {
      await deleteGitHubToken(id);
      setFeedback({ ok: true, text: `Removed "${label}" from token vault.` });
      await loadTokens();
      notifySync();
    } catch (err: unknown) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Failed to delete token.' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Header Summary */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
          padding: '12px 14px',
          background: '#F8F7F3',
          border: '1px solid #E7E8EC',
          borderRadius: 10
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <ShieldCheck size={18} color="#0F9F8A" aria-hidden="true" />
          <div>
            <div style={{ fontFamily: 'Georgia, serif', fontWeight: 700, fontSize: 15, color: '#172033' }}>
              Encrypted Token Vault &amp; Multi-Token Pool
            </div>
            <div style={{ fontFamily: '"Times New Roman", serif', fontSize: 13, color: '#526077' }}>
              Tokens are encrypted with AES-256-GCM on the backend and never exposed back to the browser. Enable multiple tokens for automatic rate-limit failover and multi-account repository discovery.
            </div>
          </div>
        </div>
        <a
          href="https://github.com/settings/personal-access-tokens"
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '7px 12px',
            borderRadius: 8,
            border: '1px solid #D1D5DB',
            background: '#FFFFFF',
            color: '#172033',
            fontFamily: '"Courier New", monospace',
            fontSize: 11.5,
            fontWeight: 700,
            textDecoration: 'none',
            flexShrink: 0
          }}
        >
          <span>Create Fine-Grained PAT</span>
          <ExternalLink size={12} aria-hidden="true" />
        </a>
      </div>

      {/* Add / Save New Token Form */}
      <form
        onSubmit={(e) => void handleSaveToken(e)}
        style={{
          padding: '14px',
          background: '#FFFFFF',
          border: '1px solid #E7E8EC',
          borderRadius: 10,
          display: 'flex',
          flexDirection: 'column',
          gap: 10
        }}
      >
        <div style={{ fontFamily: '"Courier New", monospace', fontSize: 11, fontWeight: 700, color: '#2563EB', textTransform: 'uppercase' }}>
          ADD OR UPDATE GITHUB TOKEN
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: 10 }}>
          <input
            type="text"
            aria-label="Token label"
            placeholder="Label (e.g. Personal Fine-Grained)"
            value={labelInput}
            onChange={(e) => setLabelInput(e.target.value)}
            style={{
              width: '100%',
              boxSizing: 'border-box',
              background: '#F8F7F3',
              border: '1px solid #D1D5DB',
              borderRadius: 8,
              padding: '9px 12px',
              fontSize: 13,
              color: '#172033'
            }}
          />

          <div style={{ display: 'flex', gap: 6 }}>
            <input
              type={showToken ? 'text' : 'password'}
              aria-label="GitHub Personal Access Token"
              placeholder="Paste github_pat_... or ghp_... token"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              autoComplete="off"
              style={{
                flex: 1,
                minWidth: 0,
                background: '#F8F7F3',
                border: '1px solid #D1D5DB',
                borderRadius: 8,
                padding: '9px 12px',
                fontSize: 13,
                color: '#172033',
                fontFamily: '"Courier New", monospace'
              }}
            />
            <button
              type="button"
              aria-label={showToken ? 'Hide token' : 'Show token'}
              onClick={() => setShowToken((v) => !v)}
              title={showToken ? 'Hide token' : 'Show token'}
              style={{
                background: '#FFFFFF',
                border: '1px solid #D1D5DB',
                borderRadius: 8,
                padding: '0 10px',
                color: '#172033',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center'
              }}
            >
              {showToken ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontSize: 13, color: '#172033' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={activateOnSave}
                onChange={(e) => setActivateOnSave(e.target.checked)}
              />
              <span>Set as active primary token</span>
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={multiOnSave}
                onChange={(e) => setMultiOnSave(e.target.checked)}
              />
              <span>Include in multi-token pool</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={saving || tokenInput.trim().length < 10}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '8px 14px',
              borderRadius: 8,
              border: '1px solid #2563EB',
              background: '#2563EB',
              color: '#FFFFFF',
              fontFamily: '"Courier New", monospace',
              fontSize: 12,
              fontWeight: 700,
              cursor: saving || tokenInput.trim().length < 10 ? 'not-allowed' : 'pointer',
              opacity: saving || tokenInput.trim().length < 10 ? 0.5 : 1
            }}
          >
            {saving ? (
              <>
                <RefreshCw size={13} className="spin-icon" aria-hidden="true" />
                <span>Verifying &amp; Saving...</span>
              </>
            ) : (
              <>
                <Plus size={13} aria-hidden="true" />
                <span>Save &amp; Verify Token</span>
              </>
            )}
          </button>
        </div>
      </form>

      {feedback && (
        <div
          role="status"
          style={{
            padding: '10px 12px',
            borderRadius: 8,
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

      {/* Saved Token History & Multi-Token Pool */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontFamily: '"Courier New", monospace', fontSize: 11, fontWeight: 700, color: '#526077', textTransform: 'uppercase' }}>
            TOKEN HISTORY &amp; ACTIVE POOL ({data?.tokens.length || 0} SAVED · {data?.multiPoolCount || 0} IN POOL)
          </span>
          {data?.envTokenConfigured && (
            <span style={{ fontFamily: '"Courier New", monospace', fontSize: 11, color: '#0F766E' }}>
              .env GITHUB_TOKEN fallback configured
            </span>
          )}
        </div>

        {loading && !data ? (
          <div style={{ padding: 14, fontSize: 13, color: '#526077' }}>Loading token vault...</div>
        ) : data && data.tokens.length === 0 ? (
          <div
            style={{
              padding: '16px',
              border: '1px dashed #D1D5DB',
              borderRadius: 10,
              fontSize: 13,
              color: '#526077',
              background: '#F8F7F3'
            }}
          >
            No UI-saved tokens yet. Paste a Fine-Grained or Classic GitHub PAT above to save it in your encrypted local vault and switch between tokens anytime.
          </div>
        ) : (
          data?.tokens.map((tok) => {
            const busy = busyId === tok.id;
            return (
              <div
                key={tok.id}
                style={{
                  padding: '12px 14px',
                  borderRadius: 10,
                  border: tok.isActive ? '1.5px solid #2563EB' : '1px solid #E7E8EC',
                  background: tok.isActive ? '#EFF6FF' : '#FFFFFF',
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                    <KeyRound size={14} color={tok.isActive ? '#2563EB' : '#526077'} aria-hidden="true" />
                    <span style={{ fontFamily: 'Georgia, serif', fontWeight: 700, fontSize: 14, color: '#172033' }}>
                      {tok.label}
                    </span>
                    <span
                      style={{
                        fontFamily: '"Courier New", monospace',
                        fontSize: 11,
                        padding: '2px 7px',
                        borderRadius: 999,
                        background: '#F3F5F8',
                        border: '1px solid #E7E8EC',
                        color: '#172033'
                      }}
                    >
                      {tok.maskedPreview}
                    </span>
                    <span
                      style={{
                        fontFamily: '"Courier New", monospace',
                        fontSize: 10.5,
                        padding: '2px 7px',
                        borderRadius: 999,
                        background: tok.status === 'VALID' ? '#ECFDF5' : '#FEF2F2',
                        color: tok.status === 'VALID' ? '#0F766E' : '#B91C1C',
                        border: `1px solid ${tok.status === 'VALID' ? '#A7F3D0' : '#FECACA'}`
                      }}
                    >
                      {tok.status}
                    </span>
                    {tok.isActive && (
                      <span
                        style={{
                          fontFamily: '"Courier New", monospace',
                          fontSize: 10.5,
                          fontWeight: 700,
                          padding: '2px 7px',
                          borderRadius: 999,
                          background: '#2563EB',
                          color: '#FFFFFF'
                        }}
                      >
                        ACTIVE
                      </span>
                    )}
                  </div>

                  <div style={{ fontFamily: '"Courier New", monospace', fontSize: 11, color: '#526077' }}>
                    {tok.tokenType}
                    {tok.githubLogin ? ` · @${tok.githubLogin}` : ''}
                    {tok.rateLimitRemaining != null ? ` · Quota ${tok.rateLimitRemaining}/${tok.rateLimitLimit ?? 5000}` : ''}
                    {tok.lastUsedAt ? ` · Last used ${new Date(tok.lastUsedAt).toLocaleString()}` : ''}
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
                  {!tok.isActive && (
                    <button
                      type="button"
                      style={{
                        padding: '6px 11px',
                        borderRadius: 7,
                        border: '1px solid #2563EB',
                        background: '#2563EB',
                        color: '#FFFFFF',
                        fontFamily: '"Courier New", monospace',
                        fontSize: 11.5,
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                      disabled={busy}
                      onClick={() => void handleActivate(tok.id)}
                    >
                      Use Token
                    </button>
                  )}

                  <button
                    type="button"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '6px 10px',
                      borderRadius: 7,
                      fontFamily: '"Courier New", monospace',
                      fontSize: 11.5,
                      fontWeight: 700,
                      border: `1px solid ${tok.isMultiEnabled ? '#A7F3D0' : '#D1D5DB'}`,
                      background: tok.isMultiEnabled ? '#ECFDF5' : '#FFFFFF',
                      color: tok.isMultiEnabled ? '#0F766E' : '#526077',
                      cursor: 'pointer'
                    }}
                    disabled={busy}
                    onClick={() => void handleToggleMulti(tok.id, !tok.isMultiEnabled)}
                    title="Enable or disable this token in the multi-token pool"
                  >
                    <Layers size={12} aria-hidden="true" />
                    <span>{tok.isMultiEnabled ? 'Pool On' : 'Pool Off'}</span>
                  </button>

                  <button
                    type="button"
                    style={{
                      padding: '6px 9px',
                      borderRadius: 7,
                      border: '1px solid #D1D5DB',
                      background: '#FFFFFF',
                      color: '#172033',
                      cursor: 'pointer'
                    }}
                    disabled={busy}
                    onClick={() => void handleVerify(tok.id)}
                    title="Verify token against GitHub API"
                  >
                    <RefreshCw size={12} className={busy ? 'spin-icon' : ''} aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    style={{
                      padding: '6px 9px',
                      borderRadius: 7,
                      border: '1px solid #FECACA',
                      background: '#FEF2F2',
                      color: '#B91C1C',
                      cursor: 'pointer'
                    }}
                    disabled={busy}
                    onClick={() => void handleDelete(tok.id, tok.label)}
                    title="Delete token from vault"
                  >
                    <Trash2 size={12} aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
