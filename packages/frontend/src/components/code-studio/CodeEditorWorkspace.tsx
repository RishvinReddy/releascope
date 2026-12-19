import React, { useCallback } from 'react';
import Editor, { OnMount } from '@monaco-editor/react';
import {
  Save,
  RotateCcw,
  Lock,
  Edit3,
  FileCode,
  Code
} from 'lucide-react';
import { EditorTabs } from './EditorTabs';
import type { CodeStudioOpenTab } from '../../types/codeStudio';

interface CodeEditorWorkspaceProps {
  tabs: CodeStudioOpenTab[];
  activeTab: CodeStudioOpenTab | null;
  onSelectTab: (path: string) => void;
  onCloseTab: (path: string) => void;
  onChangeContent: (path: string, newContent: string) => void;
  onSaveFile: (path: string) => void;
  onRevertFile: (path: string) => void;
  onToggleReadOnly: (path: string) => void;
  saving: boolean;
}

function detectMonacoLanguage(filePath: string): string {
  const ext = filePath.split('.').pop()?.toLowerCase();
  switch (ext) {
    case 'ts':
    case 'tsx':
      return 'typescript';
    case 'js':
    case 'jsx':
    case 'mjs':
    case 'cjs':
      return 'javascript';
    case 'py':
      return 'python';
    case 'json':
      return 'json';
    case 'yaml':
    case 'yml':
      return 'yaml';
    case 'md':
      return 'markdown';
    case 'css':
      return 'css';
    case 'html':
      return 'html';
    case 'sql':
      return 'sql';
    case 'go':
      return 'go';
    case 'rs':
      return 'rust';
    case 'sh':
      return 'shell';
    default:
      return 'plaintext';
  }
}

export const CodeEditorWorkspace: React.FC<CodeEditorWorkspaceProps> = ({
  tabs,
  activeTab,
  onSelectTab,
  onCloseTab,
  onChangeContent,
  onSaveFile,
  onRevertFile,
  onToggleReadOnly,
  saving
}) => {
  const handleEditorMount: OnMount = useCallback(
    (editor, monaco) => {
      // Register keyboard shortcut Ctrl+S / Cmd+S
      editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
        if (activeTab && activeTab.isDirty) {
          onSaveFile(activeTab.path);
        }
      });
    },
    [activeTab, onSaveFile]
  );

  return (
    <main className="cs-editor-panel">
      {/* 1. Multi-Tab Strip */}
      <EditorTabs
        tabs={tabs}
        activeTabPath={activeTab?.path || null}
        onSelectTab={onSelectTab}
        onCloseTab={onCloseTab}
      />

      {activeTab ? (
        <>
          {/* 2. Editor Utility Toolbar */}
          <div className="cs-editor-subtoolbar">
            {/* Breadcrumb Path */}
            <div className="cs-editor-breadcrumbs">
              <FileCode size={13} color="#315EFB" style={{ flexShrink: 0 }} />
              <span className="cs-breadcrumb-active">{activeTab.path}</span>
              {activeTab.isDirty && (
                <span style={{ fontSize: '10px', padding: '1px 6px', borderRadius: '4px', background: 'rgba(49, 94, 251, 0.1)', color: '#315EFB', fontWeight: 600 }}>
                  Unsaved Local Edit
                </span>
              )}
            </div>

            {/* Action Bar */}
            <div className="cs-editor-actions">
              {/* Language pill */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '10px', fontFamily: 'monospace', color: '#64748B', padding: '2px 6px', background: '#F1F5FC', borderRadius: '4px' }}>
                <Code size={11} />
                <span>{detectMonacoLanguage(activeTab.path)}</span>
              </div>

              {/* Mode Toggle Button */}
              <button
                type="button"
                onClick={() => onToggleReadOnly(activeTab.path)}
                className="cs-btn-action"
                title={
                  activeTab.isReadOnly
                    ? 'Currently in Read-Only Mode. Click to enable Local Editing.'
                    : 'Currently in Local Edit Mode. Click to switch to Read-Only.'
                }
              >
                {activeTab.isReadOnly ? <Lock size={12} /> : <Edit3 size={12} color="#315EFB" />}
                <span>{activeTab.isReadOnly ? 'Read-Only' : 'Edit Mode'}</span>
              </button>

              {/* Revert Button (only if modified/dirty) */}
              {activeTab.isDirty && (
                <button
                  type="button"
                  onClick={() => onRevertFile(activeTab.path)}
                  className="cs-btn-action"
                  style={{ color: '#DC2626', borderColor: '#FECACA', background: '#FEF2F2' }}
                  title="Discard local edits and revert to repository baseline"
                >
                  <RotateCcw size={12} />
                  <span>Revert</span>
                </button>
              )}

              {/* Save Button */}
              <button
                type="button"
                onClick={() => onSaveFile(activeTab.path)}
                disabled={!activeTab.isDirty || saving}
                className={`cs-btn-action ${activeTab.isDirty ? 'primary save-dirty' : ''}`}
                title="Save changes to local working copy (Ctrl+S)"
              >
                {saving ? (
                  <span className="animate-spin">●</span>
                ) : (
                  <Save size={12} />
                )}
                <span>Save Local</span>
              </button>
            </div>
          </div>

          {/* 3. Monaco Editor Core */}
          <div className="cs-monaco-container">
            <Editor
              height="100%"
              language={detectMonacoLanguage(activeTab.path)}
              value={activeTab.content}
              theme="vs"
              options={{
                readOnly: activeTab.isReadOnly,
                minimap: { enabled: true, maxColumn: 80 },
                fontSize: 13,
                fontFamily: "'IBM Plex Mono', 'Cascadia Code', Consolas, monospace",
                lineNumbers: 'on',
                scrollBeyondLastLine: false,
                wordWrap: 'off',
                automaticLayout: true,
                tabSize: 2,
                cursorBlinking: 'smooth',
                renderWhitespace: 'selection',
                bracketPairColorization: { enabled: true }
              }}
              onChange={(value) => {
                if (value !== undefined) {
                  onChangeContent(activeTab.path, value);
                }
              }}
              onMount={handleEditorMount}
            />
          </div>
        </>
      ) : (
        /* Empty State */
        <div className="cs-editor-empty-state">
          <div className="cs-empty-icon-card">
            <Code size={30} />
          </div>
          <h2 className="cs-empty-title">Code Studio Editor</h2>
          <p className="cs-empty-desc">
            Select any source file in the left repository tree to inspect, edit locally, and run AI code analysis with Qwen2.5-Coder.
          </p>
          <div className="cs-empty-shortcuts">
            <span>Ctrl + S: Save</span>
            <span>•</span>
            <span>Ctrl + F: Find</span>
            <span>•</span>
            <span>Local Edits & AI Inference</span>
          </div>
        </div>
      )}
    </main>
  );
};
