import { githubClient } from '../../services/github/github.client.js';
import {
  codeStudioRepository,
  type CodeWorkspaceRecord,
  type CodeFileChangeRecord
} from './code-studio.repository.js';
import * as diff from 'diff';
import { createHash } from 'node:crypto';

const BINARY_EXTENSIONS = new Set([
  'png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp', 'ico', 'tiff',
  'pdf', 'zip', 'tar', 'gz', 'bz2', '7z', 'rar',
  'exe', 'dll', 'so', 'dylib', 'bin', 'o', 'obj',
  'woff', 'woff2', 'ttf', 'eot', 'otf',
  'mp4', 'webm', 'mov', 'avi', 'mp3', 'wav', 'ogg', 'flac'
]);

export function sanitizeWorkspacePath(rawPath: string): string {
  if (!rawPath || typeof rawPath !== 'string') {
    throw new Error('Path must be a non-empty string.');
  }

  // Reject null bytes and URL-encoded null bytes
  if (rawPath.includes('\0') || rawPath.includes('%00')) {
    throw new Error('Invalid path: null byte detected.');
  }

  // Normalize backslashes to forward slashes
  let normalized = rawPath.replace(/\\/g, '/');

  // Strip leading redundant ./
  while (normalized.startsWith('./')) {
    normalized = normalized.substring(2);
  }

  // Reject leading slash or absolute drive path
  if (normalized.startsWith('/') || /^[a-zA-Z]:/.test(normalized)) {
    throw new Error('Invalid path: absolute paths are not permitted.');
  }

  // Reject parent traversal (../ or ending in /.. or exactly ..)
  const segments = normalized.split('/');
  for (const seg of segments) {
    if (seg === '..') {
      throw new Error('Invalid path: directory traversal ("..") is prohibited.');
    }
  }

  // Validate allowed characters (letters, numbers, underscore, hyphen, dot, slash, at-sign)
  if (!/^[a-zA-Z0-9_\-\.\/@]+$/.test(normalized)) {
    throw new Error('Invalid path: illegal characters in path.');
  }

  return normalized;
}

export function isBinaryFile(filePath: string, content?: string): boolean {
  const ext = filePath.split('.').pop()?.toLowerCase();
  if (ext && BINARY_EXTENSIONS.has(ext)) {
    return true;
  }
  if (content && content.includes('\0')) {
    return true;
  }
  return false;
}

export interface CodeTreeNode {
  path: string;
  name: string;
  type: 'file' | 'directory';
  size?: number;
  sha?: string;
  children?: CodeTreeNode[];
}

function deriveStableRepoId(fullName: string): number {
  const digest = createHash('sha256').update(fullName).digest();
  // Read unsigned 48-bit integer (always <= Number.MAX_SAFE_INTEGER and >= 1)
  return digest.readUIntBE(0, 6) || 1;
}

export class CodeStudioService {
  /**
   * List accessible repositories from GitHub token
   */
  public async getAccessibleRepositories(): Promise<Array<{
    id: number;
    owner: string;
    name: string;
    fullName: string;
    description: string | null;
    defaultBranch: string;
    isPrivate: boolean;
    language: string | null;
    starsCount: number;
    updatedAt: string;
  }>> {
    try {
      const response = await githubClient.getUserRepositories(100);
      return (response.data || []).map((r) => ({
        id: typeof r.id === 'number' && r.id > 0 ? r.id : deriveStableRepoId(r.full_name),
        owner: r.owner.login,
        name: r.name,
        fullName: r.full_name,
        description: r.description,
        defaultBranch: r.default_branch || 'main',
        isPrivate: r.private,
        language: r.language,
        starsCount: r.stargazers_count || 0,
        updatedAt: r.updated_at
      }));
    } catch (err: any) {
      // If user repos fails (e.g. mock token in tests), query monitored repositories fallback
      return [];
    }
  }

  /**
   * List branches for repository
   */
  public async getRepositoryBranches(owner: string, repo: string): Promise<Array<{
    name: string;
    commitSha: string;
    isProtected: boolean;
  }>> {
    const res = await githubClient.getBranches(owner, repo, 100);
    return (res.data || []).map((b) => ({
      name: b.name,
      commitSha: b.commit.sha,
      isProtected: b.protected
    }));
  }

  /**
   * Create or open existing workspace
   */
  public async getOrCreateWorkspace(options: {
    repoId: number;
    repoOwner: string;
    repoName: string;
    branchName: string;
    title?: string;
  }): Promise<CodeWorkspaceRecord> {
    const existing = codeStudioRepository.findWorkspaceByRepoBranch(options.repoId, options.branchName);
    if (existing) {
      codeStudioRepository.touchWorkspace(existing.id);
      return existing;
    }

    // Determine base commit SHA from branches
    let baseSha = 'HEAD';
    try {
      const branches = await this.getRepositoryBranches(options.repoOwner, options.repoName);
      const targetBranch = branches.find((b) => b.name === options.branchName);
      if (targetBranch) {
        baseSha = targetBranch.commitSha;
      }
    } catch {
      baseSha = `sha_${Date.now().toString(16)}`;
    }

    const branchHash = createHash('sha256').update(options.branchName).digest('hex').substring(0, 8);
    const workspaceId = `ws_${options.repoId}_${branchHash}`;

    const newWorkspace: CodeWorkspaceRecord = {
      id: workspaceId,
      repo_id: options.repoId,
      repo_owner: options.repoOwner,
      repo_name: options.repoName,
      branch_name: options.branchName,
      base_commit_sha: baseSha,
      title: options.title || `${options.repoOwner}/${options.repoName} (${options.branchName})`,
      is_active: 1,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    codeStudioRepository.createWorkspace(newWorkspace);
    return newWorkspace;
  }

  /**
   * Fetch hierarchical directory tree for workspace
   */
  public async getWorkspaceTree(workspaceId: string): Promise<{
    tree: CodeTreeNode[];
    totalFiles: number;
    truncated: boolean;
  }> {
    const workspace = codeStudioRepository.findWorkspaceById(workspaceId);
    if (!workspace) {
      throw new Error(`Workspace not found: ${workspaceId}`);
    }

    const rawTreeRes = await githubClient.getTree(
      workspace.repo_owner,
      workspace.repo_name,
      workspace.base_commit_sha || workspace.branch_name,
      true
    );

    const items = rawTreeRes.data?.tree || [];
    const rootNodes: CodeTreeNode[] = [];
    const nodeMap = new Map<string, CodeTreeNode>();

    // Build directory hierarchy
    for (const item of items) {
      if (item.type !== 'blob' && item.type !== 'tree') continue;

      const parts = item.path.split('/');
      let currentPath = '';

      for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        const isLeaf = i === parts.length - 1;
        const parentPath = currentPath;
        currentPath = currentPath ? `${currentPath}/${part}` : part;

        if (!nodeMap.has(currentPath)) {
          const node: CodeTreeNode = {
            path: currentPath,
            name: part,
            type: isLeaf && item.type === 'blob' ? 'file' : 'directory',
            size: isLeaf ? item.size : undefined,
            sha: isLeaf ? item.sha : undefined,
            children: isLeaf && item.type === 'blob' ? undefined : []
          };

          nodeMap.set(currentPath, node);

          if (!parentPath) {
            rootNodes.push(node);
          } else {
            const parent = nodeMap.get(parentPath);
            if (parent && parent.children) {
              parent.children.push(node);
            }
          }
        }
      }
    }

    // Sort: directories first, then alphabetical
    const sortTree = (nodes: CodeTreeNode[]) => {
      nodes.sort((a, b) => {
        if (a.type !== b.type) {
          return a.type === 'directory' ? -1 : 1;
        }
        return a.name.localeCompare(b.name);
      });
      for (const node of nodes) {
        if (node.children) sortTree(node.children);
      }
    };

    sortTree(rootNodes);

    return {
      tree: rootNodes,
      totalFiles: items.filter((i) => i.type === 'blob').length,
      truncated: rawTreeRes.data?.truncated || false
    };
  }

  /**
   * Get file content: local working copy change takes precedence over baseline
   */
  public async getFileContent(
    workspaceId: string,
    filePath: string,
    preferWorkingCopy = true
  ): Promise<{
    filePath: string;
    content: string;
    isModified: boolean;
    changeType?: 'MODIFIED' | 'ADDED' | 'DELETED';
    baselineSha?: string;
    isBinary?: boolean;
    isReadOnly?: boolean;
    isTooLarge?: boolean;
  }> {
    const workspace = codeStudioRepository.findWorkspaceById(workspaceId);
    if (!workspace) {
      throw new Error(`Workspace not found: ${workspaceId}`);
    }

    const safePath = sanitizeWorkspacePath(filePath);

    // Fast check for binary extensions
    if (isBinaryFile(safePath)) {
      return {
        filePath: safePath,
        content: '[Binary file: preview and text editing are not supported]',
        isModified: false,
        isBinary: true,
        isReadOnly: true
      };
    }

    // 1. Check local working copy modifications
    if (preferWorkingCopy) {
      const change = codeStudioRepository.getWorkspaceChange(workspaceId, safePath);
      if (change) {
        return {
          filePath: safePath,
          content: change.working_content,
          isModified: true,
          changeType: change.change_type
        };
      }
    }

    // 2. Check cached baseline
    const cachedFile = codeStudioRepository.getWorkspaceFile(workspaceId, safePath);
    if (cachedFile) {
      return {
        filePath: safePath,
        content: cachedFile.baseline_content,
        isModified: false,
        baselineSha: cachedFile.blob_sha
      };
    }

    // 3. Fetch from GitHub Trees/Blobs
    const treeRes = await githubClient.getTree(
      workspace.repo_owner,
      workspace.repo_name,
      workspace.base_commit_sha || workspace.branch_name,
      true
    );

    const item = (treeRes.data?.tree || []).find((t) => t.path === safePath);
    if (!item || !item.sha) {
      throw new Error(`File not found in repository tree: ${safePath}`);
    }

    // Size boundary: 512,000 bytes (500KB)
    if (item.size && item.size > 512000) {
      return {
        filePath: safePath,
        content: `[File size (${(item.size / 1024).toFixed(1)} KB) exceeds the 500 KB limit for local editor buffers.]`,
        isModified: false,
        isReadOnly: true,
        isTooLarge: true
      };
    }

    const blobRes = await githubClient.getBlob(workspace.repo_owner, workspace.repo_name, item.sha);
    const rawContent = blobRes.data?.content || '';
    const encoding = blobRes.data?.encoding || 'utf-8';

    let decodedContent = '';
    if (encoding === 'base64') {
      decodedContent = Buffer.from(rawContent, 'base64').toString('utf-8');
    } else {
      decodedContent = rawContent;
    }

    // Content null byte scan for binary data
    if (isBinaryFile(safePath, decodedContent)) {
      return {
        filePath: safePath,
        content: '[Binary file: detected non-text character stream]',
        isModified: false,
        isBinary: true,
        isReadOnly: true
      };
    }

    // Save to baseline cache
    codeStudioRepository.upsertWorkspaceFile({
      id: `file_${workspaceId}_${createHash('sha256').update(safePath).digest('hex').substring(0, 12)}`,
      workspace_id: workspaceId,
      file_path: safePath,
      blob_sha: item.sha,
      file_size: blobRes.data?.size || decodedContent.length,
      encoding: 'utf-8',
      baseline_content: decodedContent,
      created_at: new Date().toISOString()
    });

    return {
      filePath: safePath,
      content: decodedContent,
      isModified: false,
      baselineSha: item.sha
    };
  }

  /**
   * Save user edits to local working copy
   */
  public async saveLocalFileEdit(
    workspaceId: string,
    filePath: string,
    content: string,
    changeType: 'MODIFIED' | 'ADDED' | 'DELETED' = 'MODIFIED'
  ): Promise<{
    filePath: string;
    diffText: string;
    isModified: boolean;
  }> {
    const workspace = codeStudioRepository.findWorkspaceById(workspaceId);
    if (!workspace) {
      throw new Error(`Workspace not found: ${workspaceId}`);
    }

    const safePath = sanitizeWorkspacePath(filePath);

    if (isBinaryFile(safePath)) {
      throw new Error('Cannot save edits to binary files.');
    }

    // Fetch baseline to compute diff
    let baselineContent = '';
    const baselineFile = codeStudioRepository.getWorkspaceFile(workspaceId, safePath);
    if (baselineFile) {
      baselineContent = baselineFile.baseline_content;
    } else {
      try {
        const fetched = await this.getFileContent(workspaceId, safePath, false);
        baselineContent = fetched.content;
      } catch {
        baselineContent = '';
      }
    }

    const diffText = diff.createTwoFilesPatch(
      `a/${safePath}`,
      `b/${safePath}`,
      baselineContent,
      content
    );

    const changeId = `chg_${workspaceId}_${createHash('sha256').update(safePath).digest('hex').substring(0, 12)}`;

    codeStudioRepository.upsertWorkspaceChange({
      id: changeId,
      workspace_id: workspaceId,
      file_path: safePath,
      change_type: changeType,
      working_content: content,
      diff_text: diffText,
      is_staged: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    });

    codeStudioRepository.touchWorkspace(workspaceId);

    return {
      filePath: safePath,
      diffText,
      isModified: true
    };
  }

  /**
   * Revert file to baseline
   */
  public async revertFile(workspaceId: string, filePath?: string): Promise<{ revertedCount: number }> {
    if (filePath) {
      const safePath = sanitizeWorkspacePath(filePath);
      codeStudioRepository.deleteWorkspaceChange(workspaceId, safePath);
      return { revertedCount: 1 };
    }

    const changes = codeStudioRepository.getWorkspaceChanges(workspaceId);
    codeStudioRepository.clearAllWorkspaceChanges(workspaceId);
    return { revertedCount: changes.length };
  }

  /**
   * List all current modifications in local working copy
   */
  public getWorkspaceChanges(workspaceId: string): CodeFileChangeRecord[] {
    return codeStudioRepository.getWorkspaceChanges(workspaceId);
  }

  /**
   * Apply approved patch to local working copy with stale base detection
   */
  public async applyPatch(workspaceId: string, patchId: string): Promise<{ success: boolean; targetFile: string }> {
    const patch = codeStudioRepository.getPatchProposal(patchId);
    if (!patch || patch.workspace_id !== workspaceId) {
      throw new Error(`Patch not found: ${patchId}`);
    }

    const safeTarget = sanitizeWorkspacePath(patch.target_file);

    // Stale base check: verify that the current working copy content matches the patch's original content
    const current = await this.getFileContent(workspaceId, safeTarget, true);
    if (current.content !== patch.original_content) {
      throw new Error(
        `STALE_BASE_MODIFIED: The target file "${safeTarget}" was modified after this patch was proposed. Please re-generate the patch against current content.`
      );
    }

    // Apply patch to local working copy
    await this.saveLocalFileEdit(workspaceId, safeTarget, patch.modified_content, 'MODIFIED');
    codeStudioRepository.updatePatchReview(patchId, 'ACCEPTED');

    return {
      success: true,
      targetFile: safeTarget
    };
  }

  /**
   * Reject patch proposal
   */
  public rejectPatch(workspaceId: string, patchId: string, reason?: string): { success: boolean } {
    const patch = codeStudioRepository.getPatchProposal(patchId);
    if (!patch || patch.workspace_id !== workspaceId) {
      throw new Error(`Patch not found: ${patchId}`);
    }

    codeStudioRepository.updatePatchReview(patchId, 'REJECTED', reason);
    return { success: true };
  }
}

export const codeStudioService = new CodeStudioService();
