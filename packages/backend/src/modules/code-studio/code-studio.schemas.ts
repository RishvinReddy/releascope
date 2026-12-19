import { z } from 'zod';

export const RepositoryParamsSchema = z.object({
  owner: z.string().min(1).max(100).regex(/^[a-zA-Z0-9_\-\.]+$/),
  repo: z.string().min(1).max(100).regex(/^[a-zA-Z0-9_\-\.]+$/)
});

export const CreateWorkspaceSchema = z.object({
  repoOwner: z.string().min(1).max(100),
  repoName: z.string().min(1).max(100),
  repoId: z.number().int().positive(),
  branchName: z.string().min(1).max(255),
  title: z.string().min(1).max(255).optional()
});

export const SaveFileChangeSchema = z.object({
  path: z.string().min(1).max(1024),
  content: z.string(),
  changeType: z.enum(['MODIFIED', 'ADDED', 'DELETED']).default('MODIFIED')
});

export const RevertFileSchema = z.object({
  path: z.string().min(1).max(1024).optional(),
  all: z.boolean().optional()
});

export const AiExplainSchema = z.object({
  path: z.string().min(1),
  code: z.string().max(100000),
  selectedLines: z.object({
    start: z.number().int().positive(),
    end: z.number().int().positive()
  }).optional(),
  instruction: z.string().max(2000).optional()
});

export const AiAnalyzeSchema = z.object({
  path: z.string().min(1),
  code: z.string().max(100000),
  scope: z.enum(['FILE', 'FUNCTION', 'SECURITY', 'PERFORMANCE']).default('FILE')
});

export const CodeStudioPatchFileSchema = z.object({
  path: z.string().min(1),
  action: z.enum(['MODIFY', 'CREATE', 'DELETE']),
  originalContent: z.string().optional(),
  modifiedContent: z.string(),
  unifiedDiff: z.string(),
  reason: z.string().min(5),
  evidence: z.string().optional(),
  startLine: z.number().int().positive().optional(),
  endLine: z.number().int().positive().optional()
});

export const CodeStudioPatchProposalSchema = z.object({
  operation: z.enum(['FIX', 'REFACTOR', 'OPTIMIZE', 'TEST_GEN', 'DOCUMENTATION', 'SECURITY']),
  summary: z.string().min(5),
  explanation: z.string().min(10),
  files: z.array(CodeStudioPatchFileSchema).min(1).max(10),
  risks: z.array(z.string()).default([]),
  limitations: z.array(z.string()).default([]),
  requiresValidation: z.boolean().default(true)
});

export const AiGeneratePatchSchema = z.object({
  path: z.string().min(1),
  code: z.string().max(100000),
  prompt: z.string().min(3).max(4000),
  operation: z.enum(['FIX', 'REFACTOR', 'OPTIMIZE', 'TEST_GEN', 'DOCUMENTATION', 'SECURITY']).default('FIX'),
  selectedLines: z.object({
    start: z.number().int().positive(),
    end: z.number().int().positive()
  }).optional()
});

export const ReviewPatchSchema = z.object({
  action: z.enum(['ACCEPT', 'REJECT']),
  rejectionReason: z.string().max(1000).optional()
});

export const ValidateWorkspaceSchema = z.object({
  paths: z.array(z.string()).optional()
});

