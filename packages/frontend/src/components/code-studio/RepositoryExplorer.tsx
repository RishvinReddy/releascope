import React, { useState, useMemo } from 'react';
import {
  Folder,
  FolderOpen,
  FileCode,
  FileText,
  FileJson,
  Search,
  GitBranch,
  ChevronRight,
  ChevronDown,
  RefreshCw,
  GitFork,
  Star,
  Check
} from 'lucide-react';
import type {
  CodeStudioRepository,
  CodeStudioBranch,
  CodeStudioTreeNode,
  CodeStudioFileChange
} from '../../types/codeStudio';

interface RepositoryExplorerProps {
  repositories: CodeStudioRepository[];
  selectedRepo: CodeStudioRepository | null;
  onSelectRepo: (repo: CodeStudioRepository) => void;
  branches: CodeStudioBranch[];
  selectedBranch: string;
  onSelectBranch: (branch: string) => void;
  tree: CodeStudioTreeNode[];
  loadingTree: boolean;
  onOpenFile: (filePath: string) => void;
  activeFilePath: string | null;
  changes: CodeStudioFileChange[];
  onRefresh: () => void;
}

function getFileIcon(fileName: string) {
  const ext = fileName.split('.').pop()?.toLowerCase();
  switch (ext) {
    case 'ts':
    case 'tsx':
      return <FileCode size={14} color="#2563EB" style={{ flexShrink: 0 }} />;
    case 'js':
    case 'jsx':
      return <FileCode size={14} color="#D97706" style={{ flexShrink: 0 }} />;
    case 'json':
      return <FileJson size={14} color="#EA580C" style={{ flexShrink: 0 }} />;
    case 'md':
    case 'txt':
      return <FileText size={14} color="#7C3AED" style={{ flexShrink: 0 }} />;
    case 'yml':
    case 'yaml':
      return <FileText size={14} color="#DB2777" style={{ flexShrink: 0 }} />;
    case 'py':
      return <FileCode size={14} color="#16A34A" style={{ flexShrink: 0 }} />;
    default:
      return <FileCode size={14} color="#64748B" style={{ flexShrink: 0 }} />;
  }
}

interface TreeNodeItemProps {
  node: CodeStudioTreeNode;
  depth: number;
  onOpenFile: (filePath: string) => void;
  activeFilePath: string | null;
  changedPaths: Set<string>;
  searchQuery: string;
}

const TreeNodeItem: React.FC<TreeNodeItemProps> = ({
  node,
  depth,
  onOpenFile,
  activeFilePath,
  changedPaths,
  searchQuery
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(depth < 1); // Expand top-level by default
  const isDirectory = node.type === 'directory';
  const isActive = node.path === activeFilePath;
  const isModified = changedPaths.has(node.path);

  // Filter visibility if search active
  const matchesSearch = useMemo(() => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    const checkMatch = (n: CodeStudioTreeNode): boolean => {
      if (n.name.toLowerCase().includes(query) || n.path.toLowerCase().includes(query)) return true;
      if (n.children) {
        return n.children.some(checkMatch);
      }
      return false;
    };
    return checkMatch(node);
  }, [node, searchQuery]);

  if (!matchesSearch) return null;

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isDirectory) {
      setIsOpen(!isOpen);
    } else {
      onOpenFile(node.path);
    }
  };

  return (
    <div>
      <div
        onClick={handleClick}
        className={`cs-tree-item ${isActive ? 'active' : ''} ${isModified ? 'modified' : ''}`}
        style={{ paddingLeft: `${depth * 14 + 8}px` }}
        title={node.path}
      >
        <span className="cs-tree-icon">
          {isDirectory ? (
            isOpen ? (
              <ChevronDown size={13} color="#94A3B8" />
            ) : (
              <ChevronRight size={13} color="#94A3B8" />
            )
          ) : (
            <span style={{ width: 13, display: 'inline-block' }} />
          )}
        </span>

        <span className="cs-tree-icon">
          {isDirectory ? (
            isOpen ? (
              <FolderOpen size={14} color="#3B82F6" />
            ) : (
              <Folder size={14} color="#3B82F6" />
            )
          ) : (
            getFileIcon(node.name)
          )}
        </span>

        <span className="cs-tree-label">{node.name}</span>

        {isModified && <span className="cs-modified-dot" title="Modified locally" />}
      </div>

      {isDirectory && isOpen && node.children && (
        <div>
          {node.children.map((child) => (
            <TreeNodeItem
              key={child.path}
              node={child}
              depth={depth + 1}
              onOpenFile={onOpenFile}
              activeFilePath={activeFilePath}
              changedPaths={changedPaths}
              searchQuery={searchQuery}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export const RepositoryExplorer: React.FC<RepositoryExplorerProps> = ({
  repositories,
  selectedRepo,
  onSelectRepo,
  branches,
  selectedBranch,
  onSelectBranch,
  tree,
  loadingTree,
  onOpenFile,
  activeFilePath,
  changes,
  onRefresh
}) => {
  const [repoDropdownOpen, setRepoDropdownOpen] = useState(false);
  const [repoFilter, setRepoFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const changedPaths = useMemo(() => new Set(changes.map((c) => c.file_path)), [changes]);

  const filteredRepos = useMemo(() => {
    if (!repoFilter) return repositories;
    return repositories.filter(
      (r) =>
        r.fullName.toLowerCase().includes(repoFilter.toLowerCase()) ||
        r.name.toLowerCase().includes(repoFilter.toLowerCase()) ||
        r.owner.toLowerCase().includes(repoFilter.toLowerCase())
    );
  }, [repositories, repoFilter]);

  return (
    <aside className="cs-explorer-panel">
      {/* 1. Header & Repository Dropdown */}
      <div className="cs-explorer-header">
        <div className="cs-explorer-title-row">
          <span className="cs-explorer-title">Repository Explorer</span>
          <button
            type="button"
            onClick={onRefresh}
            className="cs-icon-btn"
            title="Refresh repository tree"
            aria-label="Refresh repository tree"
          >
            <RefreshCw size={13} className={loadingTree ? 'animate-spin' : ''} />
          </button>
        </div>

        {/* Custom Repo Selector */}
        <div style={{ position: 'relative' }}>
          <button
            type="button"
            onClick={() => setRepoDropdownOpen(!repoDropdownOpen)}
            className="cs-repo-selector-btn"
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden' }}>
              <GitFork size={13} color="#315EFB" style={{ flexShrink: 0 }} />
              <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {selectedRepo ? selectedRepo.fullName : 'Select Repository...'}
              </span>
            </div>
            <ChevronDown size={13} color="#94A3B8" style={{ flexShrink: 0 }} />
          </button>

          {repoDropdownOpen && (
            <div className="cs-repo-dropdown-menu">
              <div className="cs-repo-dropdown-search">
                <input
                  type="text"
                  placeholder="Filter repositories..."
                  value={repoFilter}
                  onChange={(e) => setRepoFilter(e.target.value)}
                  className="cs-input-styled"
                  autoFocus
                />
              </div>

              <div className="cs-repo-dropdown-list">
                {filteredRepos.length === 0 ? (
                  <div style={{ padding: '12px', fontSize: '11px', textAlign: 'center', color: '#94A3B8' }}>
                    No repositories found
                  </div>
                ) : (
                  filteredRepos.map((repo) => {
                    const isSelected = selectedRepo?.id === repo.id;
                    return (
                      <div
                        key={repo.id}
                        onClick={() => {
                          onSelectRepo(repo);
                          setRepoDropdownOpen(false);
                          setRepoFilter('');
                        }}
                        className={`cs-repo-dropdown-item ${isSelected ? 'active' : ''}`}
                      >
                        <div style={{ overflow: 'hidden' }}>
                          <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {repo.fullName}
                          </div>
                          <div style={{ fontSize: '10px', color: '#64748B', display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}>
                            {repo.language && <span>{repo.language}</span>}
                            <span>•</span>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
                              <Star size={10} />
                              {repo.starsCount}
                            </span>
                          </div>
                        </div>
                        {isSelected && <Check size={14} color="#315EFB" />}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Branch Selector */}
        <div className="cs-branch-control-row">
          <GitBranch size={13} color="#7C3AED" style={{ flexShrink: 0 }} />
          <select
            value={selectedBranch}
            onChange={(e) => onSelectBranch(e.target.value)}
            disabled={branches.length === 0}
            className="cs-select-styled"
          >
            {branches.map((b) => (
              <option key={b.name} value={b.name}>
                {b.name} {b.name === selectedRepo?.defaultBranch ? '(default)' : ''}
              </option>
            ))}
          </select>
        </div>

        {/* Tree Search Input */}
        <div className="cs-search-input-wrapper">
          <Search size={13} className="cs-search-icon" />
          <input
            type="text"
            placeholder="Search files (fuzzy)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="cs-search-input"
          />
        </div>
      </div>

      {/* 2. File Tree Explorer */}
      <div className="cs-tree-scroll-container">
        {loadingTree ? (
          <div style={{ padding: '24px 12px', textAlign: 'center', fontSize: '12px', color: '#64748B', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
            <RefreshCw size={16} className="animate-spin" color="#315EFB" />
            Loading repository tree...
          </div>
        ) : tree.length === 0 ? (
          <div style={{ padding: '24px 12px', textAlign: 'center', fontSize: '12px', color: '#64748B' }}>
            No files available in this branch or repository.
          </div>
        ) : (
          <div>
            {tree.map((node) => (
              <TreeNodeItem
                key={node.path}
                node={node}
                depth={0}
                onOpenFile={onOpenFile}
                activeFilePath={activeFilePath}
                changedPaths={changedPaths}
                searchQuery={searchQuery}
              />
            ))}
          </div>
        )}
      </div>

      {/* 3. Footer Stats */}
      <div className="cs-explorer-footer">
        <span>Files: {tree.length > 0 ? 'Loaded' : '0'}</span>
        {changes.length > 0 && (
          <span style={{ color: '#0284C7', fontWeight: 600 }}>{changes.length} modified locally</span>
        )}
      </div>
    </aside>
  );
};
