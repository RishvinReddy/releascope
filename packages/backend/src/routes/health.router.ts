import { Router } from 'express';
import type { Request, Response } from 'express';
import type { HealthResponse } from '@deploypulse/shared';
import { config } from '../config.js';
import { isDatabaseHealthy } from '../database/database.js';

export const healthRouter = Router();

healthRouter.get('/health', (_req: Request, res: Response) => {
  const dbHealthy = isDatabaseHealthy();

  const healthData: HealthResponse = {
    status: dbHealthy ? 'ok' : 'error',
    version: config.appVersion,
    timestamp: new Date().toISOString(),
    uptime: Math.floor(process.uptime()),
    database: dbHealthy ? 'connected' : 'error'
  };

  const statusCode = dbHealthy ? 200 : 503;
  res.status(statusCode).json(healthData);
});
