import { Router } from 'express';
import { codeStudioController } from './code-studio.controller.js';

export const codeStudioRouter = Router();

// 1. Repositories & Branches
codeStudioRouter.get('/repositories', (req, res) => codeStudioController.getRepositories(req, res));
codeStudioRouter.get('/repositories/:owner/:repo/branches', (req, res) => codeStudioController.getBranches(req, res));

// 2. Workspaces
codeStudioRouter.post('/workspaces', (req, res) => codeStudioController.createWorkspace(req, res));
codeStudioRouter.get('/workspaces/:workspaceId', (req, res) => codeStudioController.getWorkspace(req, res));
codeStudioRouter.get('/workspaces/:workspaceId/tree', (req, res) => codeStudioController.getTree(req, res));
codeStudioRouter.get('/workspaces/:workspaceId/file', (req, res) => codeStudioController.getFile(req, res));
codeStudioRouter.put('/workspaces/:workspaceId/file', (req, res) => codeStudioController.saveFile(req, res));
codeStudioRouter.post('/workspaces/:workspaceId/revert', (req, res) => codeStudioController.revertFile(req, res));
codeStudioRouter.get('/workspaces/:workspaceId/changes', (req, res) => codeStudioController.getChanges(req, res));

// 3. AI Code Assistant & Patch Proposals
codeStudioRouter.post('/workspaces/:workspaceId/ai/explain', (req, res) => codeStudioController.aiExplain(req, res));
codeStudioRouter.post('/workspaces/:workspaceId/ai/analyze', (req, res) => codeStudioController.aiAnalyze(req, res));
codeStudioRouter.post('/workspaces/:workspaceId/ai/generate-patch', (req, res) => codeStudioController.aiGeneratePatch(req, res));

// 4. Patches & Reviews
codeStudioRouter.get('/workspaces/:workspaceId/patches', (req, res) => codeStudioController.getPatches(req, res));
codeStudioRouter.post('/workspaces/:workspaceId/patches/:patchId/review', (req, res) => codeStudioController.reviewPatch(req, res));

// 5. Static Validation Lab
codeStudioRouter.post('/workspaces/:workspaceId/validate', (req, res) => codeStudioController.validateWorkspace(req, res));

