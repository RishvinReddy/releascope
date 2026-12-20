import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { getDatabase, isDatabaseHealthy } from '../database/database.js';
import { repositoryMonitorService } from '../services/monitoring/repository.monitor.service.js';
import { aiService } from '../modules/ai/ai.service.js';
import { s3EvidenceService } from '../services/aws/s3-evidence.service.js';
import { ALL_ANALYSIS_RULES } from '../services/analyzer/rules/index.js';
import { githubTokenVaultService } from '../services/github/github-token-vault.service.js';
import { AppError } from '../middleware/errorHandler.js';

const UpdateMonitoringSettingsSchema = z.object({
  pollIntervalSeconds: z.number().int().min(10).max(3600)
});

function sanitizeUrlWithoutCredentials(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    parsed.username = '';
    parsed.password = '';
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return 'configured';
  }
}

function getSettingValue(key: string): string | null {
  try {
    const db = getDatabase();
    const row = db.prepare('SELECT value FROM app_settings WHERE key = ?').get(key) as { value: string } | undefined;
    return row ? row.value : null;
  } catch {
    return null;
  }
}

function upsertSettingValue(key: string, value: string): string {
  const updatedAt = new Date().toISOString();
  const db = getDatabase();
  db.prepare(
    `INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  ).run(key, value, updatedAt);
  return updatedAt;
}

function getTableCount(tableName: string): number {
  try {
    const db = getDatabase();
    const row = db.prepare(`SELECT COUNT(*) as count FROM ${tableName}`).get() as { count: number } | undefined;
    return row?.count ?? 0;
  } catch {
    return 0;
  }
}

export function createSettingsRouter(): Router {
  const router = Router();

  router.get('/settings/overview', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const dbHealthy = isDatabaseHealthy();
      const monitorStatus = repositoryMonitorService.getStatus();
      const aiStatus = await aiService.getStatus();
      const awsStatus = await s3EvidenceService.getStatus(false);
      const savedPoll = getSettingValue('monitoring.pollIntervalSeconds');
      const pollIntervalSeconds = savedPoll ? parseInt(savedPoll, 10) : repositoryMonitorService.getPollIntervalSeconds();

      res.json({
        checkedAt: new Date().toISOString(),
        runtime: {
          version: config.appVersion,
          nodeVersion: process.version,
          environment: config.nodeEnv,
          uptimeSeconds: Math.floor(process.uptime())
        },
        database: {
          healthy: dbHealthy,
          type: 'SQLite',
          journalMode: 'WAL'
        },
        github: {
          tokenConfigured: Boolean(githubTokenVaultService.getActivePlaintextToken()),
          configuredUsername: config.githubUsername || null
        },
        monitoring: {
          running: monitorStatus.isRunning,
          pollIntervalSeconds,
          lastSyncAt: monitorStatus.lastSyncAt,
          etagEnabled: true,
          monitoredReposCount: monitorStatus.monitoredCount
        },
        ai: {
          enabled: config.ollamaEnabled,
          runtimeAvailable: aiStatus.runtimeAvailable,
          modelAvailable: aiStatus.modelAvailable,
          modelName: aiStatus.modelName,
          baseUrl: sanitizeUrlWithoutCredentials(config.ollamaBaseUrl),
          queue: aiStatus.queue
        },
        diagnostics: {
          registeredRulesCount: ALL_ANALYSIS_RULES.length
        },
        storage: {
          awsConfigured: awsStatus.configured,
          awsRegion: awsStatus.region,
          awsBucketConfigured: Boolean(awsStatus.bucket),
          awsPrefix: awsStatus.prefix,
          awsArchivedCount: awsStatus.archivedCount,
          awsLastArchiveAt: awsStatus.lastArchiveAt
        }
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/settings/monitoring', (_req: Request, res: Response, next: NextFunction) => {
    try {
      const status = repositoryMonitorService.getStatus();
      const savedPoll = getSettingValue('monitoring.pollIntervalSeconds');
      const pollIntervalSeconds = savedPoll ? parseInt(savedPoll, 10) : repositoryMonitorService.getPollIntervalSeconds();

      res.json({
        running: status.isRunning,
        pollIntervalSeconds,
        minPollIntervalSeconds: 10,
        maxPollIntervalSeconds: 3600,
        etagConditionalRequests: true,
        lastSyncAt: status.lastSyncAt,
        monitoredReposCount: status.monitoredCount,
        totalReposCount: status.totalRepositories,
        tokenConfigured: Boolean(githubTokenVaultService.getActivePlaintextToken())
      });
    } catch (err) {
      next(err);
    }
  });

  router.put('/settings/monitoring', (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = UpdateMonitoringSettingsSchema.safeParse(req.body);
      if (!parsed.success) {
        return next(new AppError('pollIntervalSeconds must be an integer between 10 and 3600.', 400, 'INVALID_MONITORING_SETTINGS', parsed.error.issues));
      }

      const updatedAt = upsertSettingValue('monitoring.pollIntervalSeconds', String(parsed.data.pollIntervalSeconds));
      repositoryMonitorService.setPollIntervalSeconds(parsed.data.pollIntervalSeconds);

      res.json({
        success: true,
        pollIntervalSeconds: repositoryMonitorService.getPollIntervalSeconds(),
        updatedAt
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/settings/diagnostics/rules', (_req: Request, res: Response) => {
    const rules = ALL_ANALYSIS_RULES.map((r) => ({
      id: r.id,
      category: r.category,
      name: r.name,
      description: r.description,
      specificity: r.specificity,
      matchStrength: r.severity,
      patternsCount: r.patterns.length,
      active: true,
      recommendations: r.defaultRecommendations
    }));

    const byCategory: Record<string, number> = {};
    for (const rule of rules) {
      byCategory[rule.category] = (byCategory[rule.category] || 0) + 1;
    }

    res.json({
      totalRules: rules.length,
      activeRules: rules.length,
      mutable: false,
      byCategory,
      rules
    });
  });

  router.get('/settings/security', (_req: Request, res: Response) => {
    res.json({
      controls: [
        {
          id: 'secret-redaction',
          name: 'CI Log & Prompt Secret Redaction',
          status: 'IMPLEMENTED',
          detail: 'Multi-pattern redaction strips GitHub tokens, AWS keys, Bearer headers, and private keys before persistence or LLM prompts.'
        },
        {
          id: 'input-validation',
          name: 'Schema & Path Validation',
          status: 'IMPLEMENTED',
          detail: 'Zod request validation and Code Studio path-traversal checks reject malformed inputs.'
        },
        {
          id: 'error-masking',
          name: 'Production Error Masking',
          status: 'IMPLEMENTED',
          detail: 'Centralized error handler suppresses raw internal stack traces in production mode.'
        },
        {
          id: 'multi-user-auth',
          name: 'Multi-User Authentication & Authorization',
          status: 'NOT_IMPLEMENTED',
          detail: 'Releascope targets single-team or controlled-network deployments.'
        },
        {
          id: 'os-sandboxing',
          name: 'OS-Level Code Studio Sandboxing',
          status: 'NOT_IMPLEMENTED',
          detail: 'Code Studio relies on path validation and AST/JSON/YAML checks rather than OS container isolation.'
        },
        {
          id: 's3-worm',
          name: 'S3 Object Lock / WORM Retention',
          status: 'NOT_IMPLEMENTED',
          detail: 'S3 archival generates SHA-256 digests with AES256 SSE-S3 encryption; retrieval-side hash verification and WORM retention are not configured.'
        }
      ],
      credentialsExposedToClient: false
    });
  });

  router.get('/settings/notifications', (_req: Request, res: Response) => {
    res.json({
      implemented: false,
      channels: [
        { id: 'email', label: 'Email Alerts', status: 'NOT_IMPLEMENTED' },
        { id: 'slack', label: 'Slack Webhook', status: 'NOT_IMPLEMENTED' },
        { id: 'webhook', label: 'Generic Webhook', status: 'NOT_IMPLEMENTED' }
      ],
      message: 'Outbound notification delivery channels are not implemented in this release.'
    });
  });

  router.get('/settings/data', (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.json({
        databaseHealthy: isDatabaseHealthy(),
        storageType: 'SQLite (WAL)',
        counts: {
          analyses: getTableCount('analyses'),
          monitoredRepositories: getTableCount('monitored_repositories'),
          monitoredBranches: getTableCount('monitored_branches'),
          aiCommitAnalyses: getTableCount('ai_commit_analyses'),
          codeWorkspaces: getTableCount('code_workspaces')
        },
        exportSupported: true,
        bulkClearSupported: false
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/settings/data/export', (_req: Request, res: Response, next: NextFunction) => {
    try {
      const db = getDatabase();
      const rows = db.prepare(
        `SELECT id, repo_owner, repo_name, run_id, job_id, workflow_name, branch, commit_sha,
                job_name, failure_category, severity, match_strength, summary, created_at
         FROM analyses
         ORDER BY created_at DESC
         LIMIT 500`
      ).all();

      const payload = {
        exportedAt: new Date().toISOString(),
        schema: 'releascope.analyses.export.v1',
        count: rows.length,
        analyses: rows
      };

      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', 'attachment; filename="releascope-analyses-export.json"');
      res.send(JSON.stringify(payload, null, 2));
    } catch (err) {
      next(err);
    }
  });

  router.get('/settings/diagnostics', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const dbHealthy = isDatabaseHealthy();
      const aiStatus = await aiService.getStatus();
      const awsStatus = await s3EvidenceService.getStatus(false);
      const monitorStatus = repositoryMonitorService.getStatus();

      res.json({
        generatedAt: new Date().toISOString(),
        application: 'Releascope',
        version: config.appVersion,
        nodeVersion: process.version,
        environment: config.nodeEnv,
        checks: {
          database: dbHealthy ? 'HEALTHY' : 'ERROR',
          githubTokenConfigured: Boolean(githubTokenVaultService.getActivePlaintextToken()),
          monitoringRunning: monitorStatus.isRunning,
          ollamaRuntime: aiStatus.runtimeAvailable ? 'HEALTHY' : 'UNAVAILABLE',
          ollamaModel: aiStatus.modelAvailable ? 'HEALTHY' : 'UNAVAILABLE',
          awsS3Configured: awsStatus.configured
        },
        registeredRulesCount: ALL_ANALYSIS_RULES.length
      });
    } catch (err) {
      next(err);
    }
  });

  // GitHub Token Vault — Encrypted Frontend Token Placement, History, Switching & Multi-Token Pool
  router.get('/settings/github-tokens', (_req: Request, res: Response, next: NextFunction) => {
    try {
      const tokens = githubTokenVaultService.listTokens();
      res.json({
        tokens,
        envTokenConfigured: Boolean(config.githubToken),
        activeTokenId: tokens.find((t) => t.isActive)?.id || (config.githubToken ? 'env_fallback' : null),
        multiPoolCount: tokens.filter((t) => t.isMultiEnabled && t.status !== 'INVALID').length + (config.githubToken ? 1 : 0)
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/settings/github-tokens', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const token = await githubTokenVaultService.saveToken({
        token: req.body?.token,
        label: req.body?.label,
        activate: req.body?.activate,
        multiEnabled: req.body?.multiEnabled
      });
      res.status(201).json({ token });
    } catch (err) {
      next(err);
    }
  });

  router.post('/settings/github-tokens/:id/activate', (req: Request, res: Response, next: NextFunction) => {
    try {
      const token = githubTokenVaultService.activateToken(req.params.id);
      res.json({ token });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/settings/github-tokens/:id', (req: Request, res: Response, next: NextFunction) => {
    try {
      const token = githubTokenVaultService.updateToken(req.params.id, {
        label: req.body?.label,
        isMultiEnabled: req.body?.isMultiEnabled
      });
      res.json({ token });
    } catch (err) {
      next(err);
    }
  });

  router.post('/settings/github-tokens/:id/verify', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const token = await githubTokenVaultService.verifySavedToken(req.params.id);
      res.json({ token });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/settings/github-tokens/:id', (req: Request, res: Response, next: NextFunction) => {
    try {
      const deleted = githubTokenVaultService.deleteToken(req.params.id);
      if (!deleted) {
        return next(new AppError(`Token '${req.params.id}' not found.`, 404, 'TOKEN_NOT_FOUND'));
      }
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export const settingsRouter = createSettingsRouter();
