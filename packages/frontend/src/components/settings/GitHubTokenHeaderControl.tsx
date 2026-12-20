import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { KeyRound, XCircle } from 'lucide-react';
import { fetchGitHubTokens, type GitHubTokensResponse } from '../../config/api';
import { GitHubTokenManager, GITHUB_TOKENS_SYNC_EVENT } from './GitHubTokenManager';
import '../ai/ai-intelligence.css';

export const GitHubTokenHeaderControl: React.FC = () => {
  const [summary, setSummary] = useState<GitHubTokensResponse | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const loadSummary = useCallback(async () => {
    try {
      const res = await fetchGitHubTokens();
      setSummary(res);
    } catch {
      // Non-fatal in header
    }
  }, []);

  useEffect(() => {
    void loadSummary();
    const onSync = () => {
      void loadSummary();
    };
    window.addEventListener(GITHUB_TOKENS_SYNC_EVENT, onSync);
    return () => window.removeEventListener(GITHUB_TOKENS_SYNC_EVENT, onSync);
  }, [loadSummary]);

  const activeTok = summary?.tokens.find((t) => t.isActive);
  const poolCount = summary?.multiPoolCount || 0;
  const label = activeTok
    ? `${activeTok.githubLogin ? `@${activeTok.githubLogin}` : activeTok.label}${poolCount > 1 ? ` · ${poolCount} Pool` : ''}`
    : poolCount > 0
      ? `Tokens (${poolCount})`
      : 'Add GitHub Token';

  const modalNode =
    isOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 9999,
              background: 'rgba(15, 23, 42, 0.52)',
              backdropFilter: 'blur(4px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 20
            }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="github-token-modal-heading"
            onClick={() => setIsOpen(false)}
          >
            <div
              style={{
                background: '#FFFFFF',
                border: '1px solid #E7E8EC',
                borderRadius: 16,
                boxShadow: '0 24px 64px rgba(15, 23, 42, 0.24)',
                padding: '22px 24px',
                maxWidth: 780,
                width: '92vw',
                maxHeight: '88vh',
                overflowY: 'auto',
                color: '#172033',
                fontFamily: '"Times New Roman", Times, serif'
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: 12,
                  paddingBottom: 14,
                  marginBottom: 16,
                  borderBottom: '1px solid #E7E8EC'
                }}
              >
                <div>
                  <div
                    style={{
                      fontFamily: '"Courier New", Courier, monospace',
                      fontSize: 11,
                      fontWeight: 700,
                      letterSpacing: '0.08em',
                      color: '#2563EB',
                      marginBottom: 4
                    }}
                  >
                    GITHUB CREDENTIAL VAULT
                  </div>
                  <h2
                    id="github-token-modal-heading"
                    style={{
                      fontFamily: 'Georgia, "Times New Roman", serif',
                      fontSize: 22,
                      fontWeight: 700,
                      color: '#172033',
                      margin: 0
                    }}
                  >
                    GitHub Access Tokens &amp; Multi-Token Pool
                  </h2>
                </div>
                <button
                  type="button"
                  aria-label="Close GitHub Token modal"
                  onClick={() => setIsOpen(false)}
                  style={{
                    background: '#F3F5F8',
                    border: '1px solid #E7E8EC',
                    borderRadius: 8,
                    padding: 6,
                    color: '#526077',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <XCircle size={18} />
                </button>
              </div>

              <GitHubTokenManager onChanged={() => void loadSummary()} />
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        type="button"
        className="header-glass-pill"
        style={{
          borderColor: poolCount > 0 ? '#BFDBFE' : '#FDE68A',
          color: poolCount > 0 ? '#1D4ED8' : '#B45309',
          background: poolCount > 0 ? '#EFF6FF' : '#FFFBEB',
          fontFamily: '"Courier New", Courier, monospace',
          fontSize: 11.5,
          fontWeight: 600,
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6
        }}
        onClick={() => setIsOpen(true)}
        title="Manage GitHub Fine-Grained & Classic PATs, switch tokens, and configure multi-token pool"
      >
        <KeyRound size={12} aria-hidden="true" />
        <span>{label}</span>
      </button>
      {modalNode}
    </>
  );
};
