import React from 'react';
import { motion } from 'framer-motion';
import type { HealthResponse, RateLimitInfo } from '@deploypulse/shared';
import {
  Zap,
  GitBranch,
  Menu,
  X,
  Radio
} from 'lucide-react';
import { GithubIcon } from '../common/Icons';
import { useRouter } from '../../router/Router';
import { OllamaRuntimeControl } from '../ai/OllamaRuntimeControl';
import { GitHubTokenHeaderControl } from '../settings/GitHubTokenHeaderControl';

export interface HeaderProps {
  health: HealthResponse | null;
  healthError: string | null;
  rateLimit: RateLimitInfo | null;
  selectedRepo?: string;
  mobileMenuOpen?: boolean;
  onToggleMobileMenu?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  health,
  healthError,
  rateLimit,
  selectedRepo,
  mobileMenuOpen,
  onToggleMobileMenu
}) => {
  const { navigate } = useRouter();
  const quotaPercent = rateLimit && rateLimit.limit > 0
    ? Math.round((rateLimit.remaining / rateLimit.limit) * 100)
    : 100;

  return (
    <header className="app-header aurora-floating-header" role="banner">
      <div className="header-left">
        {onToggleMobileMenu && (
          <button
            type="button"
            className="mobile-nav-toggle"
            onClick={onToggleMobileMenu}
            aria-label={mobileMenuOpen ? 'Close Navigation Menu' : 'Open Navigation Menu'}
          >
            {mobileMenuOpen ? <X size={18} strokeWidth={2.5} /> : <Menu size={18} strokeWidth={2.5} />}
          </button>
        )}

        {/* Brand Mark */}
        <div
          className="brand-section"
          onClick={() => navigate('/')}
          role="button"
          tabIndex={0}
          style={{ cursor: 'pointer' }}
          title="Return to Releascope Product Home"
          aria-label="Return to Releascope Product Home"
        >
          <div className="brand-logo" aria-hidden="true">
            <img src="/logo-icon.png" alt="Releascope" className="brand-logo-img" />
          </div>
          <div className="brand-title-group">
            <span className="brand-title">Releascope</span>
            <span className="brand-badge">AURORA COMMAND</span>
          </div>
        </div>

        {/* Selected Repo or Account Pill */}
        {selectedRepo ? (
          <div className="current-repo-pill" title={`Active repository: ${selectedRepo}`}>
            <GitBranch size={13} strokeWidth={2} aria-hidden="true" />
            <span className="repo-pill-name">{selectedRepo}</span>
          </div>
        ) : (
          <div className="current-repo-pill account-pill" title="Releascope Workspace">
            <GithubIcon size={14} />
            <span className="repo-pill-name">No repository selected</span>
          </div>
        )}
      </div>

      <div className="header-right">
        {/* GitHub Token Vault Control */}
        <GitHubTokenHeaderControl />

        {/* Local Ollama Runtime Control */}
        <OllamaRuntimeControl compact />

        {/* Rate limit badge with animated quota meter */}
        {rateLimit && (
          <div
            className="rate-limit-badge header-glass-pill"
            title={`GitHub API Quota: ${rateLimit.remaining} remaining of ${rateLimit.limit} total (Resets at ${new Date(rateLimit.reset * 1000).toLocaleTimeString()})`}
          >
            <Zap size={13} strokeWidth={2.5} aria-hidden="true" className="header-accent-icon" />
            <span className="rate-limit-text">Quota: {rateLimit.remaining}/{rateLimit.limit}</span>
            <div className="quota-bar-track">
              <motion.div
                className="quota-bar-fill"
                initial={false}
                animate={{ width: `${Math.min(100, Math.max(5, quotaPercent))}%` }}
                transition={{ type: 'spring', stiffness: 300, damping: 25 }}
                style={{
                  background: quotaPercent > 20 ? 'var(--accent-primary)' : 'var(--status-failure)'
                }}
              />
            </div>
          </div>
        )}

        {/* Poller Engine Cadence Indicator */}
        <div className="engine-cadence-pill header-glass-pill" title="Automated 30-second continuous GitHub monitoring with ETag caching">
          <Radio size={12} strokeWidth={2.5} className="pulse-icon" />
          <span>30s Poller</span>
        </div>

        {/* Health status pill with pulsing indicator */}
        <div
          className={`health-pill header-glass-pill ${health ? 'healthy' : 'degraded'}`}
          title={health ? `Server healthy (v${health.version}) · SQLite WAL Connected` : (healthError || 'Backend disconnected')}
        >
          <span className={`status-dot ${health ? 'success' : 'failure'}`} />
          <span>{health ? 'Engine Active' : 'Offline'}</span>
        </div>
      </div>
    </header>
  );
};
