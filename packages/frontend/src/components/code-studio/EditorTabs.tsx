import React from 'react';
import { X, FileCode, Circle } from 'lucide-react';
import type { CodeStudioOpenTab } from '../../types/codeStudio';

interface EditorTabsProps {
  tabs: CodeStudioOpenTab[];
  activeTabPath: string | null;
  onSelectTab: (path: string) => void;
  onCloseTab: (path: string) => void;
}

export const EditorTabs: React.FC<EditorTabsProps> = ({
  tabs,
  activeTabPath,
  onSelectTab,
  onCloseTab
}) => {
  if (tabs.length === 0) {
    return (
      <div className="cs-tabs-strip" style={{ padding: '0 16px', color: '#94A3B8', fontSize: '12px' }}>
        No open files. Select a file from the repository explorer to edit.
      </div>
    );
  }

  return (
    <div className="cs-tabs-strip">
      {tabs.map((tab) => {
        const isActive = tab.path === activeTabPath;
        return (
          <div
            key={tab.path}
            onClick={() => onSelectTab(tab.path)}
            className={`cs-tab-item ${isActive ? 'active' : ''}`}
            title={tab.path}
          >
            <FileCode size={14} color={isActive ? '#315EFB' : '#64748B'} style={{ flexShrink: 0 }} />
            <span style={{ maxWidth: '160px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {tab.name}
            </span>

            {/* Dirty or Close indicator */}
            {tab.isDirty ? (
              <span
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseTab(tab.path);
                }}
                title="Unsaved modifications. Click to close."
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#315EFB' }}
              >
                <Circle size={7} fill="currentColor" />
              </span>
            ) : (
              <button
                type="button"
                className="cs-tab-close-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseTab(tab.path);
                }}
                aria-label={`Close ${tab.name}`}
              >
                <X size={12} />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
};
