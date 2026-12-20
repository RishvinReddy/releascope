import type Database from 'better-sqlite3';
import { getDatabase } from '../../database/database.js';
import { config } from '../../config.js';

export interface CodeWorkspaceRecord {
  id: string;
  repo_id: number;
  repo_owner: string;
  repo_name: string;
  branch_name: string;
  base_commit_sha: string;
  title: string;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface CodeWorkspaceFileRecord {
  id: string;
  workspace_id: string;
  file_path: string;
  blob_sha: string;
  file_size: number;
  encoding: string;
  baseline_content: string;
  created_at: string;
}

export interface CodeFileChangeRecord {
  id: string;
  workspace_id: string;
  file_path: string;
  change_type: 'MODIFIED' | 'ADDED' | 'DELETED';
  working_content: string;
  diff_text: string | null;
  is_staged: number;
  created_at: string;
  updated_at: string;
}

export interface CodeAnalysisFindingRecord {
  id: string;
  session_id: string;
  category: string;
  severity: string;
  title: string;
  file_path: string;
  line_start: number | null;
  line_end: number | null;
  evidence: string;
  explanation: string;
  suggested_action: string;
  detection_source: string;
  created_at: string;
}

export interface CodeAiConversationRecord {
  id: string;
  workspace_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  context_file: string | null;
  context_lines: string | null;
  created_at: string;
}

export interface CodeGeneratedPatchRecord {
  id: string;
  workspace_id: string;
  operation: string;
  target_file: string;
  summary: string;
  explanation: string;
  original_content: string;
  modified_content: string;
  patch_diff: string;
  validation_status: 'PENDING' | 'VALID' | 'INVALID';
  validation_details: string | null;
  review_status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
  rejection_reason: string | null;
  created_at: string;
  reviewed_at: string | null;
}

export class CodeStudioRepository {
  private get db(): Database.Database {
    return getDatabase();
  }

  // Workspaces
  public findWorkspaceById(id: string): CodeWorkspaceRecord | null {
    return (this.db.prepare('SELECT * FROM code_workspaces WHERE id = ?').get(id) as CodeWorkspaceRecord) || null;
  }

  public findWorkspaceByRepoBranch(repoId: number, branch: string): CodeWorkspaceRecord | null {
    return (
      (this.db
        .prepare('SELECT * FROM code_workspaces WHERE repo_id = ? AND branch_name = ? AND is_active = 1 ORDER BY updated_at DESC LIMIT 1')
        .get(repoId, branch) as CodeWorkspaceRecord) || null
    );
  }

  public createWorkspace(workspace: CodeWorkspaceRecord): void {
    const stmt = this.db.prepare(`
      INSERT INTO code_workspaces (id, repo_id, repo_owner, repo_name, branch_name, base_commit_sha, title, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      workspace.id,
      workspace.repo_id,
      workspace.repo_owner,
      workspace.repo_name,
      workspace.branch_name,
      workspace.base_commit_sha,
      workspace.title,
      workspace.is_active,
      workspace.created_at,
      workspace.updated_at
    );
  }

  public touchWorkspace(id: string): void {
    this.db.prepare('UPDATE code_workspaces SET updated_at = ? WHERE id = ?').run(new Date().toISOString(), id);
  }

  // Workspace Files (Baseline snapshot)
  public getWorkspaceFile(workspaceId: string, filePath: string): CodeWorkspaceFileRecord | null {
    return (
      (this.db
        .prepare('SELECT * FROM code_workspace_files WHERE workspace_id = ? AND file_path = ?')
        .get(workspaceId, filePath) as CodeWorkspaceFileRecord) || null
    );
  }

  public upsertWorkspaceFile(file: CodeWorkspaceFileRecord): void {
    const stmt = this.db.prepare(`
      INSERT INTO code_workspace_files (id, workspace_id, file_path, blob_sha, file_size, encoding, baseline_content, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(workspace_id, file_path) DO UPDATE SET
        blob_sha = excluded.blob_sha,
        file_size = excluded.file_size,
        encoding = excluded.encoding,
        baseline_content = excluded.baseline_content
    `);
    stmt.run(
      file.id,
      file.workspace_id,
      file.file_path,
      file.blob_sha,
      file.file_size,
      file.encoding,
      file.baseline_content,
      file.created_at
    );
  }

  // File Changes (Local Working Copy)
  public getWorkspaceChanges(workspaceId: string): CodeFileChangeRecord[] {
    return this.db
      .prepare('SELECT * FROM code_file_changes WHERE workspace_id = ? ORDER BY updated_at DESC')
      .all(workspaceId) as CodeFileChangeRecord[];
  }

  public getWorkspaceChange(workspaceId: string, filePath: string): CodeFileChangeRecord | null {
    return (
      (this.db
        .prepare('SELECT * FROM code_file_changes WHERE workspace_id = ? AND file_path = ?')
        .get(workspaceId, filePath) as CodeFileChangeRecord) || null
    );
  }

  public upsertWorkspaceChange(change: CodeFileChangeRecord): void {
    const stmt = this.db.prepare(`
      INSERT INTO code_file_changes (id, workspace_id, file_path, change_type, working_content, diff_text, is_staged, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(workspace_id, file_path) DO UPDATE SET
        change_type = excluded.change_type,
        working_content = excluded.working_content,
        diff_text = excluded.diff_text,
        is_staged = excluded.is_staged,
        updated_at = excluded.updated_at
    `);
    stmt.run(
      change.id,
      change.workspace_id,
      change.file_path,
      change.change_type,
      change.working_content,
      change.diff_text,
      change.is_staged,
      change.created_at,
      change.updated_at
    );
  }

  public deleteWorkspaceChange(workspaceId: string, filePath: string): void {
    this.db.prepare('DELETE FROM code_file_changes WHERE workspace_id = ? AND file_path = ?').run(workspaceId, filePath);
  }

  public clearAllWorkspaceChanges(workspaceId: string): void {
    this.db.prepare('DELETE FROM code_file_changes WHERE workspace_id = ?').run(workspaceId);
  }

  // Analysis Sessions & Findings
  public createAnalysisSession(
    id: string,
    workspaceId: string,
    sessionType: string,
    targetFile: string | null,
    summary: string,
    findingsCount: number,
    modelName?: string
  ): void {
    this.db
      .prepare(
        'INSERT INTO code_analysis_sessions (id, workspace_id, session_type, target_file, model_name, status, summary, findings_count, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .run(
        id,
        workspaceId,
        sessionType,
        targetFile,
        modelName || config.ollamaModel || 'qwen3.5:9b',
        'COMPLETED',
        summary,
        findingsCount,
        new Date().toISOString()
      );
  }

  public saveAnalysisFindings(findings: CodeAnalysisFindingRecord[]): void {
    if (findings.length === 0) return;
    const stmt = this.db.prepare(`
      INSERT INTO code_analysis_findings (
        id, session_id, category, severity, title, file_path, line_start, line_end,
        evidence, explanation, suggested_action, detection_source, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertMany = this.db.transaction((items: CodeAnalysisFindingRecord[]) => {
      for (const item of items) {
        stmt.run(
          item.id,
          item.session_id,
          item.category,
          item.severity,
          item.title,
          item.file_path,
          item.line_start,
          item.line_end,
          item.evidence,
          item.explanation,
          item.suggested_action,
          item.detection_source,
          item.created_at
        );
      }
    });

    insertMany(findings);
  }

  public getFindingsByWorkspace(workspaceId: string): CodeAnalysisFindingRecord[] {
    return this.db
      .prepare(`
        SELECT f.* FROM code_analysis_findings f
        JOIN code_analysis_sessions s ON f.session_id = s.id
        WHERE s.workspace_id = ?
        ORDER BY f.created_at DESC
        LIMIT 100
      `)
      .all(workspaceId) as CodeAnalysisFindingRecord[];
  }

  // AI Conversations
  public saveAiConversation(conv: CodeAiConversationRecord): void {
    this.db
      .prepare(
        'INSERT INTO code_ai_conversations (id, workspace_id, role, content, context_file, context_lines, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
      )
      .run(conv.id, conv.workspace_id, conv.role, conv.content, conv.context_file, conv.context_lines, conv.created_at);
  }

  public getAiConversations(workspaceId: string, limit = 50): CodeAiConversationRecord[] {
    return this.db
      .prepare('SELECT * FROM code_ai_conversations WHERE workspace_id = ? ORDER BY created_at ASC LIMIT ?')
      .all(workspaceId, limit) as CodeAiConversationRecord[];
  }

  // Generated Patches
  public savePatchProposal(patch: CodeGeneratedPatchRecord): void {
    const stmt = this.db.prepare(`
      INSERT INTO code_generated_patches (
        id, workspace_id, operation, target_file, summary, explanation,
        original_content, modified_content, patch_diff, validation_status,
        validation_details, review_status, rejection_reason, created_at, reviewed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      patch.id,
      patch.workspace_id,
      patch.operation,
      patch.target_file,
      patch.summary,
      patch.explanation,
      patch.original_content,
      patch.modified_content,
      patch.patch_diff,
      patch.validation_status,
      patch.validation_details,
      patch.review_status,
      patch.rejection_reason,
      patch.created_at,
      patch.reviewed_at
    );
  }

  public getPatchProposal(patchId: string): CodeGeneratedPatchRecord | null {
    return (this.db.prepare('SELECT * FROM code_generated_patches WHERE id = ?').get(patchId) as CodeGeneratedPatchRecord) || null;
  }

  public listPatches(workspaceId: string): CodeGeneratedPatchRecord[] {
    return this.db
      .prepare('SELECT * FROM code_generated_patches WHERE workspace_id = ? ORDER BY created_at DESC')
      .all(workspaceId) as CodeGeneratedPatchRecord[];
  }

  public updatePatchReview(patchId: string, status: 'ACCEPTED' | 'REJECTED', reason?: string): void {
    this.db
      .prepare('UPDATE code_generated_patches SET review_status = ?, rejection_reason = ?, reviewed_at = ? WHERE id = ?')
      .run(status, reason || null, new Date().toISOString(), patchId);
  }
}

export const codeStudioRepository = new CodeStudioRepository();
