import { Router, Request, Response, NextFunction } from 'express';
import { aiChatService, AiChatService } from '../modules/ai/orchestrator/ai-chat.service.js';
import { aiOrchestratorService, AiOrchestratorService } from '../modules/ai/orchestrator/ai-orchestrator.service.js';
import { githubWorkspaceService, GitHubWorkspaceService } from '../modules/ai/orchestrator/github-workspace.service.js';
import { aiWorkspaceRepository, AiWorkspaceRepository } from '../database/repositories/ai-workspace.repository.js';
import { AppError } from '../middleware/errorHandler.js';

export function createAiChatRouter(
  chatService: AiChatService = aiChatService,
  orchestrator: AiOrchestratorService = aiOrchestratorService,
  workspaceService: GitHubWorkspaceService = githubWorkspaceService,
  workspaceRepo: AiWorkspaceRepository = aiWorkspaceRepository
): Router {
  const router = Router();

  router.get('/ai/chat/runtime', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const metrics = await orchestrator.getRuntimeMetrics();
      res.json(metrics);
    } catch (err) {
      next(err);
    }
  });

  router.get('/ai/chat/context-options', (_req: Request, res: Response, next: NextFunction) => {
    try {
      const options = chatService.getContextOptions();
      res.json(options);
    } catch (err) {
      next(err);
    }
  });

  router.get('/ai/chat/conversations', (_req: Request, res: Response, next: NextFunction) => {
    try {
      const conversations = chatService.listConversations();
      res.json({ conversations });
    } catch (err) {
      next(err);
    }
  });

  router.post('/ai/chat/conversations', (req: Request, res: Response, next: NextFunction) => {
    try {
      const conversation = chatService.createConversation({
        title: typeof req.body?.title === 'string' ? req.body.title : undefined,
        contextType: req.body?.contextType,
        contextId: req.body?.contextId ?? null
      });
      res.status(201).json({ conversation });
    } catch (err) {
      next(err);
    }
  });

  router.get('/ai/chat/conversations/:id', (req: Request, res: Response, next: NextFunction) => {
    try {
      const detail = chatService.getConversationWithMessages(req.params.id);
      if (!detail) {
        return next(new AppError(`Conversation '${req.params.id}' not found.`, 404, 'CONVERSATION_NOT_FOUND'));
      }
      res.json(detail);
    } catch (err) {
      next(err);
    }
  });

  router.delete('/ai/chat/conversations/:id', (req: Request, res: Response, next: NextFunction) => {
    try {
      const deleted = chatService.deleteConversation(req.params.id);
      if (!deleted) {
        return next(new AppError(`Conversation '${req.params.id}' not found.`, 404, 'CONVERSATION_NOT_FOUND'));
      }
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  });

  router.post('/ai/chat/conversations/:id/messages', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await chatService.sendMessage(req.params.id, {
        message: req.body?.message,
        contextType: req.body?.contextType,
        contextId: req.body?.contextId,
        scopeMode: req.body?.scopeMode,
        selectedRepos: Array.isArray(req.body?.selectedRepos) ? req.body.selectedRepos : undefined,
        branchByRepo: req.body?.branchByRepo,
        preferences: req.body?.preferences,
        attachments: Array.isArray(req.body?.attachments) ? req.body.attachments : undefined
      });
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/ai/chat/github/inventory', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const page = req.query.page ? parseInt(String(req.query.page), 10) : 1;
      const perPage = req.query.perPage ? parseInt(String(req.query.perPage), 10) : 30;
      const all = req.query.all === 'true' || req.query.all === '1';
      const search = req.query.search ? String(req.query.search) : undefined;
      const visibility = req.query.visibility ? (String(req.query.visibility) as 'all' | 'public' | 'private' | 'internal') : undefined;
      const owner = req.query.owner ? String(req.query.owner) : undefined;
      const archived = req.query.archived ? (String(req.query.archived) as 'all' | 'active' | 'archived') : undefined;

      const inventory = await workspaceService.getInventory({ page, perPage, all, search, visibility, owner, archived });
      res.json(inventory);
    } catch (err) {
      next(err);
    }
  });

  router.get('/ai/chat/workspaces', (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.json({ workspaces: workspaceRepo.list() });
    } catch (err) {
      next(err);
    }
  });

  router.post('/ai/chat/workspaces', (req: Request, res: Response, next: NextFunction) => {
    try {
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      if (!name) {
        return next(new AppError('Workspace name is required.', 400, 'INVALID_WORKSPACE_NAME'));
      }
      const workspace = workspaceRepo.create({
        name,
        scopeMode: req.body?.scopeMode,
        selectedRepos: Array.isArray(req.body?.selectedRepos) ? req.body.selectedRepos : [],
        pinnedRepos: Array.isArray(req.body?.pinnedRepos) ? req.body.pinnedRepos : [],
        branchByRepo: req.body?.branchByRepo || {},
        preferences: req.body?.preferences || {}
      });
      res.status(201).json({ workspace });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/ai/chat/workspaces/:id', (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = workspaceRepo.update(req.params.id, {
        name: typeof req.body?.name === 'string' ? req.body.name : undefined,
        scopeMode: req.body?.scopeMode,
        selectedRepos: Array.isArray(req.body?.selectedRepos) ? req.body.selectedRepos : undefined,
        pinnedRepos: Array.isArray(req.body?.pinnedRepos) ? req.body.pinnedRepos : undefined,
        branchByRepo: req.body?.branchByRepo,
        preferences: req.body?.preferences
      });
      if (!updated) {
        return next(new AppError(`Workspace '${req.params.id}' not found.`, 404, 'WORKSPACE_NOT_FOUND'));
      }
      res.json({ workspace: updated });
    } catch (err) {
      next(err);
    }
  });

  router.post('/ai/chat/workspaces/:id/duplicate', (req: Request, res: Response, next: NextFunction) => {
    try {
      const copy = workspaceRepo.duplicate(req.params.id);
      if (!copy) {
        return next(new AppError(`Workspace '${req.params.id}' not found.`, 404, 'WORKSPACE_NOT_FOUND'));
      }
      res.status(201).json({ workspace: copy });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/ai/chat/workspaces/:id', (req: Request, res: Response, next: NextFunction) => {
    try {
      const deleted = workspaceRepo.delete(req.params.id);
      if (!deleted) {
        return next(new AppError(`Workspace '${req.params.id}' not found.`, 404, 'WORKSPACE_NOT_FOUND'));
      }
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  });

  router.get('/ai/chat/conversations/:id/export', (req: Request, res: Response, next: NextFunction) => {
    try {
      const detail = chatService.getConversationWithMessages(req.params.id);
      if (!detail) {
        return next(new AppError(`Conversation '${req.params.id}' not found.`, 404, 'CONVERSATION_NOT_FOUND'));
      }
      const format = req.query.format === 'markdown' ? 'markdown' : 'json';
      if (format === 'markdown') {
        const md = [
          `# Releascope AI Investigation: ${detail.conversation.title}`,
          `- Context: ${detail.conversation.contextLabel || detail.conversation.contextType}`,
          `- Exported: ${new Date().toISOString()}`,
          '',
          ...detail.messages.map(
            (m) => `## ${m.role.toUpperCase()} (${m.createdAt})\n\n${m.content}\n`
          )
        ].join('\n');
        res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="releascope-investigation-${detail.conversation.id}.md"`);
        return res.send(md);
      }
      res.setHeader('Content-Disposition', `attachment; filename="releascope-investigation-${detail.conversation.id}.json"`);
      res.json(detail);
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export const aiChatRouter = createAiChatRouter();
