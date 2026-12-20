import React from 'react';
import { ShieldCheck, GitBranch, Terminal, HardDrive } from 'lucide-react';
import type { CodeStudioWorkspace } from '../../types/codeStudio';

interface CodeStudioLayoutProps {
  workspace: CodeStudioWorkspace | null;
  changeCount: number;
  activeModel?: string;
  explorerPanel: React.ReactNode;
  editorPanel: React.ReactNode;
  assistantPanel: React.ReactNode;
  drawerPanel: React.ReactNode;
}

export const CodeStudioLayout: React.FC<CodeStudioLayoutProps> = ({
  workspace,
  changeCount,
  activeModel = 'qwen3.5:9b',
  explorerPanel,
  editorPanel,
  assistantPanel,
  drawerPanel
}) => {
  return (
    <div className="cs-workspace-root">
      {/* Top Workspace Status Bar */}
      <header className="cs-top-toolbar">
        <div className="cs-toolbar-left">
          <div className="cs-toolbar-brand">
            <div className="cs-brand-icon-box">
              <Terminal size={14} />
            </div>
            <span>Code Studio Workspace</span>
          </div>

          {workspace && (
            <div className="cs-repo-crumb-group">
              <span className="cs-crumb-repo">
                {workspace.repo_owner}/{workspace.repo_name}
              </span>
              <span className="cs-crumb-branch">
                <GitBranch size={11} />
                {workspace.branch_name}
              </span>
              <span className="cs-crumb-sha">
                @{workspace.base_commit_sha.substring(0, 7)}
              </span>
            </div>
          )}
        </div>

        <div className="cs-toolbar-right">
          {changeCount > 0 ? (
            <div className="cs-staged-pill">
              <HardDrive size={11} />
              <span>{changeCount} Local Staged Edit{changeCount > 1 ? 's' : ''}</span>
            </div>
          ) : (
            <div className="cs-clean-pill">
              <HardDrive size={11} />
              <span>Working Copy Clean</span>
            </div>
          )}

          <div
            title={`Read-only metadata & source fetch from GitHub. Local ${activeModel} inference via Ollama. All edits & diffs tracked locally in SQLite. Zero remote write operations.`}
            className="cs-trust-pill"
          >
            <ShieldCheck size={13} />
            <span>GitHub Read-Only • Local AI Inference • Local Edits</span>
          </div>
        </div>
      </header>

      {/* Main Workspace Body */}
      <div className="cs-main-body">
        {/* Left Explorer */}
        {explorerPanel}

        {/* Center Editor */}
        {editorPanel}

        {/* Right AI Assistant */}
        {assistantPanel}
      </div>

      {/* Bottom Drawer */}
      {drawerPanel}
    </div>
  );
};
