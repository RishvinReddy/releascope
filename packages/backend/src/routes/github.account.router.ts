import { Router, Request, Response, NextFunction } from 'express';
import { githubAccountService } from '../services/github/github.account.service.js';
import { AppError } from '../middleware/errorHandler.js';

export const githubAccountRouter = Router();

/**
 * GET /api/github/connection
 * Verify whether the configured GitHub token is active and valid.
 */
githubAccountRouter.get('/github/connection', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await githubAccountService.verifyConnection();
    res.json(result);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/github/account
 * Retrieve profile metadata for the authenticated GitHub user.
 */
githubAccountRouter.get('/github/account', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await githubAccountService.getAccount();
    res.json(result);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/github/repositories
 * List all repositories accessible under the authenticated account.
 */
githubAccountRouter.get('/github/repositories', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { page, perPage, all } = req.query;

    const fetchAll = all === 'true' || all === '1';
    if (fetchAll) {
      const result = await githubAccountService.getRepositories({ all: true });
      return res.json(result);
    }

    let parsedPage = 1;
    let parsedPerPage = 30;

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

    const result = await githubAccountService.getRepositories({
      page: parsedPage,
      perPage: parsedPerPage
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/github/permissions
 * Inspect token scopes, rate limit allowance, and read-only status.
 */
githubAccountRouter.get('/github/permissions', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await githubAccountService.getPermissions();
    res.json(result);
  } catch (err) {
    next(err);
  }
});
