export interface CodeStudioRepository {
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
}

export interface CodeStudioBranch {
  name: string;
  commitSha: string;
  isProtected: boolean;
}

export interface CodeStudioTreeNode {
  path: string;
  name: string;
  type: 'file' | 'directory';
  size?: number;
  sha?: string;
  children?: CodeStudioTreeNode[];
}

export interface CodeStudioWorkspace {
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

export interface CodeStudioOpenTab {
  path: string;
  name: string;
  language: string;
  content: string;
  originalContent: string;
  isDirty: boolean;
  isReadOnly: boolean;
}

export interface CodeStudioFileChange {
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

export interface CodeStudioFinding {
  id: string;
  category: 'CORRECTNESS' | 'SECURITY' | 'PERFORMANCE' | 'MAINTAINABILITY' | 'ARCHITECTURE' | 'TESTING';
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  title: string;
  filePath: string;
  lineStart?: number;
  lineEnd?: number;
  evidence: string;
  explanation: string;
  suggestedAction: string;
  detectionSource: 'STATIC_ANALYZER' | 'QWEN_INTERPRETATION';
}

export interface CodeStudioPatch {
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
  review_status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
  rejection_reason: string | null;
  created_at: string;
}

export interface CodeStudioValidationCheck {
  checkName: string;
  category: string;
  status: 'PASS' | 'FAIL' | 'SKIPPED';
  message: string;
  line?: number;
  column?: number;
}

export interface CodeStudioValidationReport {
  filePath: string;
  overallStatus: 'PASS' | 'FAIL';
  checks: CodeStudioValidationCheck[];
  validatedAt: string;
}

