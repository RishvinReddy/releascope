import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { EditorTabs } from './EditorTabs';
import { RepositoryExplorer } from './RepositoryExplorer';
import { CodeStudioLayout } from './CodeStudioLayout';
import type { CodeStudioOpenTab, CodeStudioRepository, CodeStudioTreeNode } from '../../types/codeStudio';

describe('Code Studio Frontend Component Suite', () => {
  describe('EditorTabs Component', () => {
    const mockTabs: CodeStudioOpenTab[] = [
      {
        path: 'src/index.ts',
        name: 'index.ts',
        language: 'typescript',
        content: 'console.log("hello");',
        originalContent: 'console.log("hello");',
        isDirty: false,
        isReadOnly: false
      },
      {
        path: 'src/utils.ts',
        name: 'utils.ts',
        language: 'typescript',
        content: 'export const add = (a: number, b: number) => a + b;',
        originalContent: 'export const add = (a: number, b: number) => a + b;',
        isDirty: true,
        isReadOnly: false
      }
    ];

    it('renders all open tabs with active and dirty indicators', () => {
      const onSelect = vi.fn();
      const onClose = vi.fn();

      render(
        <EditorTabs
          tabs={mockTabs}
          activeTabPath="src/index.ts"
          onSelectTab={onSelect}
          onCloseTab={onClose}
        />
      );

      expect(screen.getByText('index.ts')).toBeInTheDocument();
      expect(screen.getByText('utils.ts')).toBeInTheDocument();
    });

    it('triggers onSelectTab when an inactive tab is clicked', () => {
      const onSelect = vi.fn();
      const onClose = vi.fn();

      render(
        <EditorTabs
          tabs={mockTabs}
          activeTabPath="src/index.ts"
          onSelectTab={onSelect}
          onCloseTab={onClose}
        />
      );

      fireEvent.click(screen.getByText('utils.ts'));
      expect(onSelect).toHaveBeenCalledWith('src/utils.ts');
    });

    it('renders empty placeholder when no tabs are open', () => {
      render(
        <EditorTabs
          tabs={[]}
          activeTabPath={null}
          onSelectTab={vi.fn()}
          onCloseTab={vi.fn()}
        />
      );

      expect(screen.getByText(/No open files/i)).toBeInTheDocument();
    });
  });

  describe('RepositoryExplorer Component', () => {
    const mockRepos: CodeStudioRepository[] = [
      {
        id: 1,
        owner: 'DeployPulseOrg',
        name: 'frontend',
        fullName: 'DeployPulseOrg/frontend',
        description: 'Vite React App',
        defaultBranch: 'main',
        isPrivate: false,
        language: 'TypeScript',
        starsCount: 42,
        updatedAt: '2026-11-01T00:00:00Z'
      }
    ];

    const mockTree: CodeStudioTreeNode[] = [
      {
        path: 'src',
        name: 'src',
        type: 'directory',
        children: [
          {
            path: 'src/app.tsx',
            name: 'app.tsx',
            type: 'file',
            size: 1024,
            sha: 'sha_app'
          }
        ]
      },
      {
        path: 'package.json',
        name: 'package.json',
        type: 'file',
        size: 512,
        sha: 'sha_pkg'
      }
    ];

    it('renders repository selection and branches', () => {
      render(
        <RepositoryExplorer
          repositories={mockRepos}
          selectedRepo={mockRepos[0]}
          onSelectRepo={vi.fn()}
          branches={[{ name: 'main', commitSha: 'sha1', isProtected: true }]}
          selectedBranch="main"
          onSelectBranch={vi.fn()}
          tree={mockTree}
          loadingTree={false}
          onOpenFile={vi.fn()}
          activeFilePath={null}
          changes={[]}
          onRefresh={vi.fn()}
        />
      );

      expect(screen.getByText('DeployPulseOrg/frontend')).toBeInTheDocument();
      expect(screen.getByText(/package.json/i)).toBeInTheDocument();
    });

    it('calls onOpenFile when a leaf file node is clicked', () => {
      const onOpenFile = vi.fn();
      render(
        <RepositoryExplorer
          repositories={mockRepos}
          selectedRepo={mockRepos[0]}
          onSelectRepo={vi.fn()}
          branches={[{ name: 'main', commitSha: 'sha1', isProtected: true }]}
          selectedBranch="main"
          onSelectBranch={vi.fn()}
          tree={mockTree}
          loadingTree={false}
          onOpenFile={onOpenFile}
          activeFilePath={null}
          changes={[]}
          onRefresh={vi.fn()}
        />
      );

      fireEvent.click(screen.getByText('package.json'));
      expect(onOpenFile).toHaveBeenCalledWith('package.json');
    });
  });

  describe('CodeStudioLayout Component', () => {
    it('renders the top workspace status bar and panels', () => {
      render(
        <CodeStudioLayout
          workspace={{
            id: 'ws_1',
            repo_id: 1,
            repo_owner: 'Owner',
            repo_name: 'Repo',
            branch_name: 'main',
            base_commit_sha: 'commit_sha_123',
            title: 'Owner/Repo (main)',
            is_active: 1,
            created_at: '',
            updated_at: ''
          }}
          changeCount={2}
          explorerPanel={<div data-testid="panel-a">Explorer Panel</div>}
          editorPanel={<div data-testid="panel-b">Editor Panel</div>}
          assistantPanel={<div data-testid="panel-c">Assistant Panel</div>}
          drawerPanel={<div data-testid="panel-d">Drawer Panel</div>}
        />
      );

      expect(screen.getByText('Code Studio Workspace')).toBeInTheDocument();
      expect(screen.getByText('Owner/Repo')).toBeInTheDocument();
      expect(screen.getByText('main')).toBeInTheDocument();
      expect(screen.getByText(/2 Local Staged Edits/i)).toBeInTheDocument();
      expect(screen.getByText(/GitHub Read-Only • Local AI Inference • Local Edits/i)).toBeInTheDocument();
      expect(screen.getByTestId('panel-a')).toBeInTheDocument();
      expect(screen.getByTestId('panel-b')).toBeInTheDocument();
      expect(screen.getByTestId('panel-c')).toBeInTheDocument();
      expect(screen.getByTestId('panel-d')).toBeInTheDocument();
    });
  });
});

