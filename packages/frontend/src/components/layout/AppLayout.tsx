import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { HealthResponse, RateLimitInfo } from '@deploypulse/shared';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import type { NavTab } from './Sidebar';

export interface AppLayoutProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  health: HealthResponse | null;
  healthError: string | null;
  rateLimit: RateLimitInfo | null;
  selectedRepo?: string;
  children: React.ReactNode;
}

export const AppLayout: React.FC<AppLayoutProps> = ({
  activeTab,
  onSelectTab,
  health,
  healthError,
  rateLimit,
  selectedRepo,
  children
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSelectTab = (tab: NavTab) => {
    onSelectTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <div className="app-shell aurora-canvas">
      <Header
        health={health}
        healthError={healthError}
        rateLimit={rateLimit}
        selectedRepo={selectedRepo}
        mobileMenuOpen={mobileMenuOpen}
        onToggleMobileMenu={() => setMobileMenuOpen(!mobileMenuOpen)}
      />

      <div className="app-main-layout">
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="sidebar-backdrop"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
          )}
        </AnimatePresence>

        <Sidebar
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          isOpen={mobileMenuOpen}
        />

        <main className={`app-workspace-content ${activeTab === 'code-studio' ? 'has-code-studio' : ''}`} role="main">
          {children}
        </main>
      </div>
    </div>
  );
};
