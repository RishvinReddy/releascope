import type { Request, Response } from 'express';
import { config } from '../../config.js';
import { codeStudioService } from './code-studio.service.js';
import { codeStudioRepository } from './code-studio.repository.js';
import { codeStudioAiService } from './code-studio.ai.service.js';
import { codeStudioValidator } from './code-studio.validator.service.js';
import {
  CreateWorkspaceSchema,
  SaveFileChangeSchema,
  RevertFileSchema,
  AiExplainSchema,
  AiAnalyzeSchema,
  AiGeneratePatchSchema,
  ReviewPatchSchema,
  ValidateWorkspaceSchema
} from './code-studio.schemas.js';

function handleAiError(res: Response, err: any, action: string, workspaceId: string, filePath?: string): void {
  const errMsg = err?.message || `${action} failed`;
  console.error(`[CodeStudio AI ${action} Error]`, {
    workspaceId,
    filePath,
    error: errMsg,
    timestamp: new Date().toISOString()
  });

  if (errMsg.includes('unreachable') || errMsg.includes('ECONNREFUSED') || errMsg.includes('fetch failed')) {
    res.status(503).json({
      success: false,
      code: 'OLLAMA_UNAVAILABLE',
      error: 'Local Ollama service is unreachable at http://127.0.0.1:11434. Please verify the Ollama daemon is running.'
    });
    return;
  }

  if (errMsg.includes('timed out') || err?.name === 'AbortError') {
    res.status(504).json({
      success: false,
      code: 'INFERENCE_TIMEOUT',
      error: 'AI inference timed out. Please try selecting a smaller code segment or asking a more focused question.'
    });
    return;
  }

  res.status(500).json({
    success: false,
    code: 'AI_INFERENCE_ERROR',
    error: config.nodeEnv === 'production' ? 'AI inference failed.' : errMsg
  });
}

function handleControllerError(res: Response, err: any, fallbackMessage: string): void {
  const rawMessage = typeof err?.message === 'string' ? err.message : '';
  const lower = rawMessage.toLowerCase();

  if (
    lower.includes('invalid path') ||
    lower.includes('path must be') ||
    lower.includes('exceeds') ||
    lower.includes('binary file') ||
    lower.includes('cannot apply patch')
  ) {
    res.status(400).json({ success: false, error: rawMessage });
    return;
  }

  if (lower.includes('not found')) {
    res.status(404).json({ success: false, error: rawMessage });
    return;
  }

  res.status(500).json({
    success: false,
    error: config.nodeEnv === 'production' ? fallbackMessage : (rawMessage || fallbackMessage)
  });
}

export class CodeStudioController {
  public async getRepositories(_req: Request, res: Response): Promise<void> {
    try {
      const repos = await codeStudioService.getAccessibleRepositories();
      res.json({
        success: true,
        count: repos.length,
        repositories: repos
      });
    } catch (err: any) {
      handleControllerError(res, err, 'Failed to list repositories');
    }
  }

  public async getBranches(req: Request, res: Response): Promise<void> {
    try {
      const { owner, repo } = req.params;
      if (!owner || !repo) {
        res.status(400).json({ success: false, error: 'Repository owner and name are required' });
        return;
      }

      const branches = await codeStudioService.getRepositoryBranches(owner, repo);
      res.json({
        success: true,
        owner,
        repo,
        branches
      });
    } catch (err: any) {
      handleControllerError(res, err, 'Failed to list branches');
    }
  }

  public async createWorkspace(req: Request, res: Response): Promise<void> {
    try {
      const parsed = CreateWorkspaceSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ success: false, error: parsed.error.issues });
        return;
      }

      const workspace = await codeStudioService.getOrCreateWorkspace(parsed.data);
      res.json({
        success: true,
        workspace
      });
    } catch (err: any) {
      handleControllerError(res, err, 'Failed to create workspace');
    }
  }

  public async getWorkspace(req: Request, res: Response): Promise<void> {
    try {
      const { workspaceId } = req.params;
      const workspace = codeStudioRepository.findWorkspaceById(workspaceId);
      if (!workspace) {
        res.status(404).json({ success: false, error: `Workspace not found: ${workspaceId}` });
        return;
      }

      const changes = codeStudioService.getWorkspaceChanges(workspaceId);
      res.json({
        success: true,
        workspace,
        changeCount: changes.length
      });
    } catch (err: any) {
      handleControllerError(res, err, 'Failed to get workspace');
    }
  }

  public async getTree(req: Request, res: Response): Promise<void> {
    try {
      const { workspaceId } = req.params;
      const treeData = await codeStudioService.getWorkspaceTree(workspaceId);
      res.json({
        success: true,
        ...treeData
      });
    } catch (err: any) {
      handleControllerError(res, err, 'Failed to get directory tree');
    }
  }

  public async getFile(req: Request, res: Response): Promise<void> {
    try {
      const { workspaceId } = req.params;
      const filePath = req.query.path as string;

      if (!filePath) {
        res.status(400).json({ success: false, error: 'File path query parameter (?path=...) is required' });
        return;
      }

      const fileData = await codeStudioService.getFileContent(workspaceId, filePath);
      res.json({
        success: true,
        ...fileData
      });
    } catch (err: any) {
      handleControllerError(res, err, 'Failed to load file content');
    }
  }

  public async saveFile(req: Request, res: Response): Promise<void> {
    try {
      const { workspaceId } = req.params;
      const parsed = SaveFileChangeSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ success: false, error: parsed.error.issues });
        return;
      }

      const result = await codeStudioService.saveLocalFileEdit(
        workspaceId,
        parsed.data.path,
        parsed.data.content,
        parsed.data.changeType
      );

      res.json({
        success: true,
        ...result
      });
    } catch (err: any) {
      handleControllerError(res, err, 'Failed to save local file modification');
    }
  }

  public async revertFile(req: Request, res: Response): Promise<void> {
    try {
      const { workspaceId } = req.params;
      const parsed = RevertFileSchema.safeParse(req.body);
      const targetPath = parsed.success ? parsed.data.path : undefined;

      const result = await codeStudioService.revertFile(workspaceId, targetPath);
      res.json({
        success: true,
        ...result
      });
    } catch (err: any) {
      handleControllerError(res, err, 'Failed to revert file changes');
    }
  }

  public async getChanges(req: Request, res: Response): Promise<void> {
    try {
      const { workspaceId } = req.params;
      const changes = codeStudioService.getWorkspaceChanges(workspaceId);
      res.json({
        success: true,
        count: changes.length,
        changes
      });
    } catch (err: any) {
      handleControllerError(res, err, 'Failed to list workspace changes');
    }
  }

  public async aiExplain(req: Request, res: Response): Promise<void> {
    try {
      const { workspaceId } = req.params;
      const parsed = AiExplainSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ success: false, error: parsed.error.issues });
        return;
      }

      const result = await codeStudioAiService.explainCode({
        filePath: parsed.data.path,
        code: parsed.data.code,
        selectedLines: parsed.data.selectedLines,
        instruction: parsed.data.instruction
      });

      // Save conversation record
      codeStudioRepository.saveAiConversation({
        id: `conv_${Date.now()}`,
        workspace_id: workspaceId,
        role: 'assistant',
        content: result.answer,
        context_file: parsed.data.path,
        context_lines: parsed.data.selectedLines ? `${parsed.data.selectedLines.start}-${parsed.data.selectedLines.end}` : null,
        created_at: new Date().toISOString()
      });

      res.json({
        success: true,
        ...result
      });
    } catch (err: any) {
      handleAiError(res, err, 'Explain', req.params.workspaceId, req.body?.path);
    }
  }

  public async aiAnalyze(req: Request, res: Response): Promise<void> {
    try {
      const { workspaceId } = req.params;
      const parsed = AiAnalyzeSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ success: false, error: parsed.error.issues });
        return;
      }

      const result = await codeStudioAiService.analyzeCode({
        filePath: parsed.data.path,
        code: parsed.data.code,
        scope: parsed.data.scope
      });

      const sessionId = `ses_${Date.now()}`;
      codeStudioRepository.createAnalysisSession(
        sessionId,
        workspaceId,
        parsed.data.scope,
        parsed.data.path,
        result.summary,
        result.findings.length
      );

      const records = result.findings.map((f) => ({
        id: f.id,
        session_id: sessionId,
        category: f.category,
        severity: f.severity,
        title: f.title,
        file_path: f.filePath,
        line_start: f.lineStart || null,
        line_end: f.lineEnd || null,
        evidence: f.evidence,
        explanation: f.explanation,
        suggested_action: f.suggestedAction,
        detection_source: f.detectionSource,
        created_at: new Date().toISOString()
      }));

      codeStudioRepository.saveAnalysisFindings(records);

      res.json({
        success: true,
        sessionId,
        summary: result.summary,
        findings: result.findings
      });
    } catch (err: any) {
      handleAiError(res, err, 'Analyze', req.params.workspaceId, req.body?.path);
    }
  }

  public async aiGeneratePatch(req: Request, res: Response): Promise<void> {
    try {
      const { workspaceId } = req.params;
      const parsed = AiGeneratePatchSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ success: false, error: parsed.error.issues });
        return;
      }

      const result = await codeStudioAiService.generatePatch({
        filePath: parsed.data.path,
        originalContent: parsed.data.code,
        prompt: parsed.data.prompt,
        operation: parsed.data.operation
      });

      const patchId = `patch_${Date.now()}`;
      const patchProposal = result.patchProposal;
      const targetFile = patchProposal.files[0];

      // Static validation of diff and patch application
      const diffCheck = codeStudioValidator.checkUnifiedDiff(result.diffText);
      const patchCheck = codeStudioValidator.checkPatchApplication(parsed.data.code, result.diffText);
      const isValid = diffCheck.status === 'PASS' && patchCheck.status === 'PASS';

      codeStudioRepository.savePatchProposal({
        id: patchId,
        workspace_id: workspaceId,
        operation: patchProposal.operation,
        target_file: parsed.data.path,
        summary: patchProposal.summary,
        explanation: patchProposal.explanation,
        original_content: parsed.data.code,
        modified_content: targetFile.modifiedContent,
        patch_diff: result.diffText,
        validation_status: isValid ? 'VALID' : 'INVALID',
        validation_details: JSON.stringify({ diffCheck, patchCheck }),
        review_status: 'PENDING',
        rejection_reason: null,
        created_at: new Date().toISOString(),
        reviewed_at: null
      });

      res.json({
        success: true,
        patchId,
        patch: patchProposal,
        diffText: result.diffText,
        validation: {
          isValid,
          diffCheck,
          patchCheck
        }
      });
    } catch (err: any) {
      handleAiError(res, err, 'GeneratePatch', req.params.workspaceId, req.body?.path);
    }
  }

  public async getPatches(req: Request, res: Response): Promise<void> {
    try {
      const { workspaceId } = req.params;
      const patches = codeStudioRepository.listPatches(workspaceId);
      res.json({
        success: true,
        count: patches.length,
        patches
      });
    } catch (err: any) {
      handleControllerError(res, err, 'Failed to list patches');
    }
  }

  public async reviewPatch(req: Request, res: Response): Promise<void> {
    try {
      const { workspaceId, patchId } = req.params;
      const parsed = ReviewPatchSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ success: false, error: parsed.error.issues });
        return;
      }

      if (parsed.data.action === 'ACCEPT') {
        const result = await codeStudioService.applyPatch(workspaceId, patchId);
        res.json({
          action: 'ACCEPTED',
          ...result
        });
      } else {
        const result = codeStudioService.rejectPatch(workspaceId, patchId, parsed.data.rejectionReason);
        res.json({
          action: 'REJECTED',
          ...result
        });
      }
    } catch (err: any) {
      handleControllerError(res, err, 'Failed to review patch');
    }
  }

  public async validateWorkspace(req: Request, res: Response): Promise<void> {
    try {
      const { workspaceId } = req.params;
      const parsed = ValidateWorkspaceSchema.safeParse(req.body);
      const targetPaths = parsed.success ? parsed.data?.paths : undefined;

      const changes = codeStudioService.getWorkspaceChanges(workspaceId);
      const reports = [];

      for (const change of changes) {
        if (targetPaths && !targetPaths.includes(change.file_path)) continue;

        const report = codeStudioValidator.validateFile(change.file_path, change.working_content);
        reports.push(report);
      }

      const allPassed = reports.every((r) => r.overallStatus === 'PASS');

      res.json({
        success: true,
        allPassed,
        validatedFilesCount: reports.length,
        reports
      });
    } catch (err: any) {
      handleControllerError(res, err, 'Validation failed');
    }
  }
}

export const codeStudioController = new CodeStudioController();
