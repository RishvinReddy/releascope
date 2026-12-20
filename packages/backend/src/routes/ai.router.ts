import { Router, Request, Response, NextFunction } from 'express';
import { aiService, AiService } from '../modules/ai/ai.service.js';
import { aiQueueService, AiQueueService } from '../modules/ai/ai-queue.service.js';
import { ollamaRuntimeService, OllamaRuntimeService } from '../modules/ai/ollama-runtime.service.js';
import { aiLifecycleService, AiLifecycleService } from '../modules/ai/orchestrator/ai-lifecycle.service.js';
import { aiOrchestratorService, AiOrchestratorService } from '../modules/ai/orchestrator/ai-orchestrator.service.js';
import { AppError } from '../middleware/errorHandler.js';

export function createAiRouter(
  service: AiService = aiService,
  queue: AiQueueService = aiQueueService,
  runtime: OllamaRuntimeService = ollamaRuntimeService,
  lifecycle: AiLifecycleService = aiLifecycleService,
  orchestrator: AiOrchestratorService = aiOrchestratorService
): Router {
  const router = Router();

  /**
   * GET /api/ai/status
   * Get operational status of the local LLM inference engine, queue depth, and metrics
   */
  router.get('/ai/status', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const status = await service.getStatus();
      res.json(status);
    } catch (err) {
      next(err);
    }
  });

  /**
   * GET /api/ai/analyses
   * List paginated commit analyses with optional filters
   */
  router.get('/ai/analyses', (req: Request, res: Response, next: NextFunction) => {
    try {
      const { repoOwner, repoName, page, perPage } = req.query;

      const result = service.listAnalyses({
        repoOwner: repoOwner ? String(repoOwner) : undefined,
        repoName: repoName ? String(repoName) : undefined,
        page: page ? parseInt(String(page), 10) : 1,
        perPage: perPage ? parseInt(String(perPage), 10) : 20
      });

      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  /**
   * GET /api/ai/analyses/:analysisId
   * Retrieve a single analysis record with all findings
   */
  router.get('/ai/analyses/:analysisId', (req: Request, res: Response, next: NextFunction) => {
    try {
      const { analysisId } = req.params;
      const analysis = service.getAnalysisById(analysisId);

      if (!analysis) {
        return next(new AppError(`AI commit analysis '${analysisId}' not found.`, 404, 'NOT_FOUND'));
      }

      res.json(analysis);
    } catch (err) {
      next(err);
    }
  });

  /**
   * GET /api/ai/commits/:owner/:repo/:sha
   * Retrieve analysis for a specific commit SHA
   */
  router.get('/ai/commits/:owner/:repo/:sha', (req: Request, res: Response, next: NextFunction) => {
    try {
      const { owner, repo, sha } = req.params;
      const analysis = service.getAnalysisByRepoAndSha(owner, repo, sha);

      if (!analysis) {
        return next(new AppError(`No AI analysis found for commit ${sha} in ${owner}/${repo}.`, 404, 'NOT_FOUND'));
      }

      res.json(analysis);
    } catch (err) {
      next(err);
    }
  });

  /**
   * POST /api/ai/commits/:owner/:repo/:sha/analyze
   * Trigger commit intelligence analysis (synchronous or queued)
   */
  router.post('/ai/commits/:owner/:repo/:sha/analyze', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { owner, repo, sha } = req.params;
      const sync = req.query.sync === 'true' || req.body?.sync === true;
      const forceRefresh = req.query.forceRefresh === 'true' || req.body?.forceRefresh === true;

      if (sync) {
        // Run synchronously and return complete analysis
        const analysis = await service.analyzeCommitDirect({
          owner,
          repo,
          sha,
          branch: req.body?.branch,
          repoId: req.body?.repoId,
          forceRefresh
        });
        return res.status(200).json({ status: 'COMPLETED', analysis });
      }

      // Enqueue job asynchronously
      const job = await service.enqueueCommit({
        repoId: req.body?.repoId || 0,
        repoOwner: owner,
        repoName: repo,
        commitSha: sha,
        branch: req.body?.branch
      });

      res.status(202).json({
        status: 'ACCEPTED',
        job,
        message: `Commit ${sha.slice(0, 7)} enqueued for AI intelligence review`
      });
    } catch (err) {
      next(err);
    }
  });

  /**
   * POST /api/ai/analyses/:analysisId/retry
   * Retry a failed analysis
   */
  router.post('/ai/analyses/:analysisId/retry', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { analysisId } = req.params;
      const success = await service.retryJob(analysisId);

      if (!success) {
        return next(new AppError(`Analysis job '${analysisId}' could not be retried.`, 404, 'NOT_FOUND'));
      }

      res.json({ success: true, message: `Analysis '${analysisId}' re-enqueued for processing.` });
    } catch (err) {
      next(err);
    }
  });

  /**
   * GET /api/ai/queue
   * Get queue status
   */
  router.get('/ai/queue', (_req: Request, res: Response) => {
    const status = queue.getStatus();
    res.json(status);
  });

  /**
   * GET /api/ai/findings
   * Query findings across repositories with severity and category filters
   */
  router.get('/ai/findings', (req: Request, res: Response, next: NextFunction) => {
    try {
      const { analysisId, severity, category, limit } = req.query;

      const findings = service.listFindings({
        analysisId: analysisId ? String(analysisId) : undefined,
        severity: severity ? String(severity) : undefined,
        category: category ? String(category) : undefined,
        limit: limit ? parseInt(String(limit), 10) : 50
      });

      res.json({ findings, total: findings.length });
    } catch (err) {
      next(err);
    }
  });

  /**
   * GET /api/ai/ollama/check
   * Check local Ollama binary, daemon state, and installed models
   */
  router.get('/ai/ollama/check', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await runtime.checkAndDiscover();
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  /**
   * POST /api/ai/ollama/start
   * Start Ollama (if needed) and load the selected local model
   */
  router.post('/ai/ollama/start', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const model = typeof req.body?.model === 'string' ? req.body.model.trim() : '';
      if (!model) {
        return next(new AppError('A target model name is required.', 400, 'MODEL_REQUIRED'));
      }
      const result = await runtime.startModel(model);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  /**
   * POST /api/ai/ollama/stop
   * Unload active model and stop the local Ollama runtime
   */
  router.post('/ai/ollama/stop', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await runtime.stopRuntime();
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  /**
   * GET /api/ai/intelligence/runtime
   * Extended local AI runtime diagnostics (availability, latency, timeouts, queue)
   */
  router.get('/ai/intelligence/runtime', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const metrics = await orchestrator.getRuntimeMetrics();
      res.json(metrics);
    } catch (err) {
      next(err);
    }
  });

  /**
   * POST /api/ai/intelligence/incident
   * AI Incident Intelligence advisory for failed workflow runs
   */
  router.post('/ai/intelligence/incident', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await lifecycle.investigateIncident(req.body || {});
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  /**
   * POST /api/ai/intelligence/change-risk
   * AI Change Risk Assessment advisory for commit diffs
   */
  router.post('/ai/intelligence/change-risk', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await lifecycle.assessChangeRisk(req.body || {});
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  /**
   * POST /api/ai/intelligence/release-readiness
   * AI Release Readiness Advisor explaining verified checks and blocking gates
   */
  router.post('/ai/intelligence/release-readiness', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await lifecycle.adviseReleaseReadiness(req.body || {});
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  /**
   * POST /api/ai/intelligence/release-notes
   * Editable AI Release Notes Generator grounded in verified commits/reviews
   */
  router.post('/ai/intelligence/release-notes', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await lifecycle.generateReleaseNotes(req.body || {});
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  /**
   * POST /api/ai/intelligence/repository-qa
   * Grounded Repository Intelligence Q&A
   */
  router.post('/api/ai/intelligence/repository-qa', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await lifecycle.answerRepositoryQuestion(req.body || {});
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export const aiRouter = createAiRouter();
