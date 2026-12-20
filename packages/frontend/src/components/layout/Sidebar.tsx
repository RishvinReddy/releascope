import React from 'react';
import { motion } from 'framer-motion';
import {
  LayoutDashboard,
  Radio,
  Sparkles,
  Workflow,
  Archive,
  ShieldCheck,
  Settings,
  CheckCircle2,
  Code2,
  BookOpen,
  BrainCircuit,
  Cpu
} from 'lucide-react';
import { GithubIcon } from '../common/Icons';
import { useRouter } from '../../router/Router';

export type NavTab = 'overview' | 'monitoring' | 'ai' | 'ai-chat' | 'local-ai' | 'code-studio' | 'explorer' | 'history' | 'methodology' | 'settings';

export interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  isOpen?: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, onSelectTab, isOpen = false }) => {
  const { navigate } = useRouter();
  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: React.ReactNode;
    badge?: string;
    badgeVariant?: 'live' | 'neutral' | 'accent';
  }> = [
    {
      id: 'overview',
      label: 'Telemetry Overview',
      icon: <LayoutDashboard size={17} strokeWidth={2} />
    },
    {
      id: 'monitoring',
      label: 'Continuous Monitor',
      icon: <Radio size={17} strokeWidth={2} />,
      badge: 'Live',
      badgeVariant: 'live'
    },
    {
      id: 'code-studio',
      label: 'Code Studio',
      icon: <Code2 size={17} strokeWidth={2} />,
      badge: 'IDE',
      badgeVariant: 'accent'
    },
    {
      id: 'ai',
      label: 'AI Intelligence',
      icon: <Sparkles size={17} strokeWidth={2} />,
      badge: 'Qwen 9B',
      badgeVariant: 'accent'
    },
    {
      id: 'ai-chat',
      label: 'AI Command Center',
      icon: <BrainCircuit size={17} strokeWidth={2} />,
      badge: 'Local',
      badgeVariant: 'accent'
    },
    {
      id: 'local-ai',
      label: 'Local AI Model Hub',
      icon: <Cpu size={17} strokeWidth={2} />,
      badge: 'Ollama',
      badgeVariant: 'accent'
    },
    {
      id: 'explorer',
      label: 'Workflow Explorer',
      icon: <Workflow size={17} strokeWidth={2} />
    },
    {
      id: 'history',
      label: 'Analysis Archive',
      icon: <Archive size={17} strokeWidth={2} />
    },
    {
      id: 'methodology',
      label: 'Diagnostic Rules',
      icon: <ShieldCheck size={17} strokeWidth={2} />
    },
    {
      id: 'settings',
      label: 'Settings & Runtime',
      icon: <Settings size={17} strokeWidth={2} />
    }
  ];

  return (
    <aside
      className={`app-sidebar aurora-glass-sidebar ${isOpen ? 'open' : ''}`}
      role="navigation"
      aria-label="Main Navigation"
    >
      <div className="sidebar-top-section">
        {/* Brand Header */}
        <div
          className="sidebar-brand-block"
          onClick={() => navigate('/')}
          role="button"
          tabIndex={0}
          style={{ cursor: 'pointer' }}
          title="Return to Releascope Product Home"
          aria-label="Return to Releascope Product Home"
        >
          <div className="sidebar-brand-logo" aria-hidden="true">
            <img src="/logo-icon.png" alt="Releascope" className="sidebar-brand-logo-img" />
          </div>
          <div className="sidebar-brand-titles">
            <span className="sidebar-brand-name">Releascope</span>
            <span className="sidebar-brand-pill">AURORA PRECISION</span>
          </div>
        </div>

        {/* Navigation Section */}
        <div className="sidebar-group">
          <span className="sidebar-group-title">COMMAND & TELEMETRY</span>
          <ul className="sidebar-nav-list">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;

              return (
                <li key={item.id} className="sidebar-nav-item">
                  <button
                    type="button"
                    className={`sidebar-nav-btn ${isActive ? 'active' : ''}`}
                    onClick={() => onSelectTab(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    {isActive && (
                      <motion.div
                        layoutId="aurora-sidebar-active-indicator"
                        className="sidebar-active-bg"
                        transition={{
                          type: 'spring',
                          stiffness: 400,
                          damping: 32
                        }}
                      >
                        <span className="sidebar-active-accent-bar" />
                      </motion.div>
                    )}

                    <span className="sidebar-nav-icon" aria-hidden="true">
                      {item.icon}
                    </span>

                    <span className="sidebar-nav-label">{item.label}</span>

                    {item.badge && (
                      <span className={`sidebar-item-badge ${item.badgeVariant === 'live' ? 'badge-live' : ''}`}>
                        {item.badgeVariant === 'live' && <span className="live-dot" />}
                        {item.badge}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Editorial Publications Group */}
        <div className="sidebar-group" style={{ marginTop: 14 }}>
          <span className="sidebar-group-title">PUBLICATIONS</span>
          <ul className="sidebar-nav-list">
            <li className="sidebar-nav-item">
              <button
                type="button"
                className="sidebar-nav-btn"
                onClick={() => navigate('/journal')}
              >
                <span className="sidebar-nav-icon" aria-hidden="true">
                  <BookOpen size={17} strokeWidth={2} />
                </span>
                <span className="sidebar-nav-label">Journal &amp; Publications</span>
              </button>
            </li>
          </ul>
        </div>
      </div>

      {/* Sidebar Footer */}
      <div className="sidebar-footer">
        <div className="sidebar-info-card glass-panel-elevated">
          <div className="sidebar-account-header">
            <span className="status-dot success" />
            <GithubIcon size={14} />
            <span className="sidebar-info-title">Release Assurance</span>
          </div>
          <p className="sidebar-info-text">
            47 deterministic rules · SQLite WAL
          </p>
          <div className="sidebar-security-badge">
            <CheckCircle2 size={12} strokeWidth={2.5} />
            <span>Controlled Network Scope</span>
          </div>
        </div>
      </div>
    </aside>
  );
};
