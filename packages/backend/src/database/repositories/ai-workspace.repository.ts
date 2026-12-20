import { randomUUID } from 'node:crypto';
import type Database from 'better-sqlite3';
import { getDatabase } from '../database.js';

export type WorkspaceScopeMode =
  | 'single_repo'
  | 'multi_repo'
  | 'entire_github'
  | 'workflow_investigation'
  | 'pr_change_review';

export interface WorkspacePreferences {
  contextDepth: 'metadata' | 'workflows' | 'commits_prs' | 'expanded';
  timeRange: '24h' | '7d' | '30d' | '90d';
  analysisFocus: 'reliability' | 'security' | 'code_quality' | 'ci_cd' | 'release_readiness' | 'general';
  evidenceMode: 'concise' | 'detailed' | 'report';
  selectedModel?: string;
}

export interface AiWorkspaceRecord {
  id: string;
  name: string;
  scopeMode: WorkspaceScopeMode;
  selectedRepos: string[];
  pinnedRepos: string[];
  branchByRepo: Record<string, string>;
  preferences: WorkspacePreferences;
  createdAt: string;
  updatedAt: string;
  lastUsedAt: string;
}

interface WorkspaceRow {
  id: string;
  name: string;
  scope_mode: string;
  selected_repos_json: string;
  pinned_repos_json: string;
  branch_by_repo_json: string;
  preferences_json: string;
  created_at: string;
  updated_at: string;
  last_used_at: string;
}

const DEFAULT_PREFERENCES: WorkspacePreferences = {
  contextDepth: 'workflows',
  timeRange: '7d',
  analysisFocus: 'general',
  evidenceMode: 'detailed'
};

function safeJsonParse<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function mapWorkspace(row: WorkspaceRow): AiWorkspaceRecord {
  return {
    id: row.id,
    name: row.name,
    scopeMode: (row.scope_mode as WorkspaceScopeMode) || 'single_repo',
    selectedRepos: safeJsonParse<string[]>(row.selected_repos_json, []),
    pinnedRepos: safeJsonParse<string[]>(row.pinned_repos_json, []),
    branchByRepo: safeJsonParse<Record<string, string>>(row.branch_by_repo_json, {}),
    preferences: { ...DEFAULT_PREFERENCES, ...safeJsonParse<Partial<WorkspacePreferences>>(row.preferences_json, {}) },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastUsedAt: row.last_used_at
  };
}

export class AiWorkspaceRepository {
  constructor(private readonly dbProvider: () => Database.Database = getDatabase) {}

  private get db(): Database.Database {
    return this.dbProvider();
  }

  public list(): AiWorkspaceRecord[] {
    const rows = this.db
      .prepare('SELECT * FROM ai_chat_workspaces ORDER BY last_used_at DESC')
      .all() as WorkspaceRow[];
    return rows.map(mapWorkspace);
  }

  public getById(id: string): AiWorkspaceRecord | null {
    const row = this.db
      .prepare('SELECT * FROM ai_chat_workspaces WHERE id = ?')
      .get(id) as WorkspaceRow | undefined;
    return row ? mapWorkspace(row) : null;
  }

  public create(input: {
    name: string;
    scopeMode?: WorkspaceScopeMode;
    selectedRepos?: string[];
    pinnedRepos?: string[];
    branchByRepo?: Record<string, string>;
    preferences?: Partial<WorkspacePreferences>;
  }): AiWorkspaceRecord {
    const id = `ws_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
    const now = new Date().toISOString();
    const scopeMode: WorkspaceScopeMode = input.scopeMode || 'single_repo';
    const selectedRepos = input.selectedRepos || [];
    const pinnedRepos = input.pinnedRepos || [];
    const branchByRepo = input.branchByRepo || {};
    const preferences: WorkspacePreferences = { ...DEFAULT_PREFERENCES, ...(input.preferences || {}) };
    const cleanName = input.name.trim() || 'Untitled Workspace';

    this.db
      .prepare(
        `INSERT INTO ai_chat_workspaces (
          id, name, scope_mode, selected_repos_json, pinned_repos_json,
          branch_by_repo_json, preferences_json, created_at, updated_at, last_used_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        cleanName,
        scopeMode,
        JSON.stringify(selectedRepos),
        JSON.stringify(pinnedRepos),
        JSON.stringify(branchByRepo),
        JSON.stringify(preferences),
        now,
        now,
        now
      );

    return {
      id,
      name: cleanName,
      scopeMode,
      selectedRepos,
      pinnedRepos,
      branchByRepo,
      preferences,
      createdAt: now,
      updatedAt: now,
      lastUsedAt: now
    };
  }

  public update(
    id: string,
    patch: {
      name?: string;
      scopeMode?: WorkspaceScopeMode;
      selectedRepos?: string[];
      pinnedRepos?: string[];
      branchByRepo?: Record<string, string>;
      preferences?: Partial<WorkspacePreferences>;
    }
  ): AiWorkspaceRecord | null {
    const existing = this.getById(id);
    if (!existing) return null;

    const now = new Date().toISOString();
    const updated: AiWorkspaceRecord = {
      ...existing,
      name: patch.name !== undefined ? patch.name.trim() || existing.name : existing.name,
      scopeMode: patch.scopeMode ?? existing.scopeMode,
      selectedRepos: patch.selectedRepos ?? existing.selectedRepos,
      pinnedRepos: patch.pinnedRepos ?? existing.pinnedRepos,
      branchByRepo: patch.branchByRepo ?? existing.branchByRepo,
      preferences: { ...existing.preferences, ...(patch.preferences || {}) },
      updatedAt: now,
      lastUsedAt: now
    };

    this.db
      .prepare(
        `UPDATE ai_chat_workspaces
         SET name = ?, scope_mode = ?, selected_repos_json = ?, pinned_repos_json = ?,
             branch_by_repo_json = ?, preferences_json = ?, updated_at = ?, last_used_at = ?
         WHERE id = ?`
      )
      .run(
        updated.name,
        updated.scopeMode,
        JSON.stringify(updated.selectedRepos),
        JSON.stringify(updated.pinnedRepos),
        JSON.stringify(updated.branchByRepo),
        JSON.stringify(updated.preferences),
        updated.updatedAt,
        updated.lastUsedAt,
        id
      );

    return updated;
  }

  public duplicate(id: string): AiWorkspaceRecord | null {
    const existing = this.getById(id);
    if (!existing) return null;
    return this.create({
      name: `${existing.name} (Copy)`,
      scopeMode: existing.scopeMode,
      selectedRepos: existing.selectedRepos,
      pinnedRepos: existing.pinnedRepos,
      branchByRepo: existing.branchByRepo,
      preferences: existing.preferences
    });
  }

  public delete(id: string): boolean {
    const info = this.db.prepare('DELETE FROM ai_chat_workspaces WHERE id = ?').run(id);
    return info.changes > 0;
  }
}

export const aiWorkspaceRepository = new AiWorkspaceRepository();
