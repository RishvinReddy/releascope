import { Router, Request, Response, NextFunction } from 'express';
import type { MonitoredBranchesResponse, AiAnalysisPolicy } from '@deploypulse/shared';
import { repositoryMonitorService } from '../services/monitoring/repository.monitor.service.js';
import { AppError } from '../middleware/errorHandler.js';

export const monitoringRouter = Router();

/**
 * GET /api/monitoring/status
 * Retrieve continuous monitoring health, polling interval, and rate limit status.
 */
monitoringRouter.get('/monitoring/status', (_req: Request, res: Response, next: NextFunction) => {
  try {
    const status = repositoryMonitorService.getStatus();
    res.json(status);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/monitoring/repositories
 * List all accessible repositories and their monitoring configuration.
 */
monitoringRouter.get('/monitoring/repositories', (_req: Request, res: Response, next: NextFunction) => {
  try {
    const repos = repositoryMonitorService.getRepositories();
    res.json(repos);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/monitoring/events
 * Retrieve recently detected monitoring events (commits, pushes) with optional repository and branch filters.
 */
monitoringRouter.get('/monitoring/events', (req: Request, res: Response, next: NextFunction) => {
  try {
    const { repoId, branch, page, perPage } = req.query;

    let parsedRepoId: number | undefined;
    let parsedBranch: string | undefined;
    let parsedPage = 1;
    let parsedPerPage = 30;

    if (repoId !== undefined) {
      if (typeof repoId !== 'string' || !/^\d+$/.test(repoId)) {
        throw new AppError('The "repoId" query parameter must be a numeric integer.', 400, 'INVALID_REPO_ID');
      }
      parsedRepoId = parseInt(repoId, 10);
    }

    if (branch !== undefined) {
      if (typeof branch !== 'string' || branch.trim().length === 0) {
        throw new AppError('The "branch" query parameter must be a non-empty string.', 400, 'INVALID_BRANCH_PARAM');
      }
      parsedBranch = branch.trim();
    }

    if (page !== undefined) {
      if (typeof page !== 'string' || !/^\d+$/.test(page) || parseInt(page, 10) < 1) {
        throw new AppError('The "page" query parameter must be a positive integer.', 400, 'INVALID_PAGINATION_PARAM');
      }
      parsedPage = parseInt(page, 10);
    }

    if (perPage !== undefined) {
      if (typeof perPage !== 'string' || !/^\d+$/.test(perPage) || parseInt(perPage, 10) < 1 || parseInt(perPage, 10) > 100) {
        throw new AppError('The "perPage" query parameter must be an integer between 1 and 100.', 400, 'INVALID_PAGINATION_PARAM');
      }
      parsedPerPage = parseInt(perPage, 10);
    }

    const events = repositoryMonitorService.getEvents({
      repoId: parsedRepoId,
      branch: parsedBranch,
      page: parsedPage,
      perPage: parsedPerPage
    });

    res.json(events);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/monitoring/repositories/:id/branches
 * Retrieve discovered branches and their monitoring lifecycle configuration for a repository.
 */
monitoringRouter.get('/monitoring/repositories/:id/branches', (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    if (!id || typeof id !== 'string') {
      throw new AppError('A valid repository identifier is required.', 400, 'INVALID_REPO_IDENTIFIER');
    }

    const repo = repositoryMonitorService.findRepository(id);
    if (!repo) {
      throw new AppError(`Repository with identifier "${id}" was not found.`, 404, 'REPO_NOT_FOUND');
    }

    const branches = repositoryMonitorService.getBranches(repo.repoId);
    const monitoredBranches = branches.filter((b) => b.isMonitored && b.status === 'ACTIVE').length;

    const response: MonitoredBranchesResponse = {
      repoId: repo.repoId,
      fullName: repo.fullName,
      branches,
      totalBranches: branches.length,
      monitoredBranches,
      isTruncated: Boolean(repo.isBranchDiscoveryTruncated)
    };

    res.json(response);
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/monitoring/repositories/:id/branches/:branchName(*)/toggle
 * Enable or disable monitoring for a specific branch.
 */
monitoringRouter.patch('/monitoring/repositories/:id/branches/:branchName(*)/toggle', (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id, branchName } = req.params;
    if (!id || typeof id !== 'string') {
      throw new AppError('A valid repository identifier is required.', 400, 'INVALID_REPO_IDENTIFIER');
    }

    const trimmedBranchName = (branchName || '').trim();
    if (!trimmedBranchName) {
      throw new AppError('A valid non-empty branch name is required.', 400, 'INVALID_BRANCH_NAME');
    }

    const repo = repositoryMonitorService.findRepository(id);
    if (!repo) {
      throw new AppError(`Repository with identifier "${id}" was not found.`, 404, 'REPO_NOT_FOUND');
    }

    const existingBranch = repositoryMonitorService.getBranch(repo.repoId, trimmedBranchName);
    if (!existingBranch) {
      throw new AppError(`Branch "${trimmedBranchName}" was not found in repository "${repo.fullName}".`, 404, 'BRANCH_NOT_FOUND');
    }

    // Accept isMonitored or enabled from body
    const reqBody = req.body || {};
    let targetEnabled: boolean | undefined;
    if (typeof reqBody.isMonitored === 'boolean') {
      targetEnabled = reqBody.isMonitored;
    } else if (typeof reqBody.enabled === 'boolean') {
      targetEnabled = reqBody.enabled;
    }

    const updated = repositoryMonitorService.toggleBranch(repo.repoId, trimmedBranchName, targetEnabled);
    if (!updated) {
      throw new AppError(`Failed to toggle branch "${trimmedBranchName}".`, 500, 'BRANCH_TOGGLE_FAILED');
    }

    let message = `Monitoring ${updated.isMonitored ? 'enabled' : 'disabled'} for branch "${updated.branchName}".`;
    if (updated.isMonitored && !repo.isMonitored) {
      message += ' Note: Parent repository is currently paused; monitoring will activate when repository is enabled.';
    }

    res.json({
      branch: updated,
      message
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/monitoring/repositories/:id/branches/:branchName(*)/policy
 * Update AI analysis policy for a specific branch (DEFAULT_BRANCH_ONLY | ALL_NEW | MANUAL_ONLY).
 */
monitoringRouter.patch('/monitoring/repositories/:id/branches/:branchName(*)/policy', (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id, branchName } = req.params;
    if (!id || typeof id !== 'string') {
      throw new AppError('A valid repository identifier is required.', 400, 'INVALID_REPO_IDENTIFIER');
    }

    const trimmedBranchName = (branchName || '').trim();
    if (!trimmedBranchName) {
      throw new AppError('A valid non-empty branch name is required.', 400, 'INVALID_BRANCH_NAME');
    }

    const { policy } = req.body || {};
    const VALID_POLICIES: AiAnalysisPolicy[] = ['DEFAULT_BRANCH_ONLY', 'ALL_NEW', 'MANUAL_ONLY'];
    if (!policy || typeof policy !== 'string' || !VALID_POLICIES.includes(policy as AiAnalysisPolicy)) {
      throw new AppError(
        `Invalid AI analysis policy "${policy}". Valid policies are: DEFAULT_BRANCH_ONLY, ALL_NEW, MANUAL_ONLY.`,
        400,
        'INVALID_AI_POLICY'
      );
    }

    const repo = repositoryMonitorService.findRepository(id);
    if (!repo) {
      throw new AppError(`Repository with identifier "${id}" was not found.`, 404, 'REPO_NOT_FOUND');
    }

    const existingBranch = repositoryMonitorService.getBranch(repo.repoId, trimmedBranchName);
    if (!existingBranch) {
      throw new AppError(`Branch "${trimmedBranchName}" was not found in repository "${repo.fullName}".`, 404, 'BRANCH_NOT_FOUND');
    }

    const updated = repositoryMonitorService.setBranchAiPolicy(repo.repoId, trimmedBranchName, policy as AiAnalysisPolicy);
    if (!updated) {
      throw new AppError(`Failed to update AI policy for branch "${trimmedBranchName}".`, 500, 'POLICY_UPDATE_FAILED');
    }

    res.json({
      branch: updated,
      message: `AI analysis policy for branch "${updated.branchName}" updated to ${updated.aiAnalysisPolicy}.`
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/monitoring/repositories/:id/toggle
 * Enable or disable monitoring for a specific repository.
 */
monitoringRouter.patch('/monitoring/repositories/:id/toggle', (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    if (!id || typeof id !== 'string') {
      throw new AppError('A valid repository identifier is required.', 400, 'INVALID_REPO_IDENTIFIER');
    }

    const { enabled } = req.body || {};
    const updated = repositoryMonitorService.toggleRepository(
      id,
      typeof enabled === 'boolean' ? enabled : undefined
    );

    if (!updated) {
      throw new AppError(`Repository with identifier "${id}" was not found.`, 404, 'REPO_NOT_FOUND');
    }

    res.json({
      repository: updated,
      message: `Monitoring ${updated.isMonitored ? 'enabled' : 'disabled'} for ${updated.fullName}.`
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/monitoring/sync
 * Trigger an immediate safe synchronization cycle across all repositories.
 */
monitoringRouter.post('/monitoring/sync', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await repositoryMonitorService.sync();
    res.json(result);
  } catch (err) {
    next(err);
  }
});
