import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { s3EvidenceService, S3EvidenceService } from '../services/aws/s3-evidence.service.js';
import { AppError } from '../middleware/errorHandler.js';

const ArchiveEvidenceSchema = z.object({
  kind: z.enum(['ANALYSIS', 'AI_REVIEW', 'RELEASE_DECISION']),
  owner: z.string().min(1).max(100),
  repo: z.string().min(1).max(100),
  ref: z.string().min(1).max(120),
  payload: z.record(z.string(), z.unknown())
});

export function createAwsRouter(service: S3EvidenceService = s3EvidenceService): Router {
  const router = Router();

  /**
   * GET /api/aws/status
   * Returns AWS S3 Evidence Vault configuration and optional live connectivity check (?verify=true).
   */
  router.get('/aws/status', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const verify = req.query.verify === 'true';
      const status = await service.getStatus(verify);
      res.json(status);
    } catch (err) {
      next(err);
    }
  });

  /**
   * POST /api/aws/evidence/archive
   * Archives a release evidence bundle to Amazon S3 (or returns NOT_CONFIGURED if bucket is unset).
   */
  router.post('/aws/evidence/archive', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = ArchiveEvidenceSchema.safeParse(req.body);
      if (!parsed.success) {
        return next(new AppError('Invalid evidence archive payload.', 400, 'INVALID_EVIDENCE_PAYLOAD', parsed.error.issues));
      }

      const result = await service.archiveEvidenceBundle(parsed.data);
      const statusCode = result.status === 'FAILED' ? 502 : 200;
      res.status(statusCode).json(result);
    } catch (err) {
      next(err);
    }
  });

  /**
   * GET /api/aws/evidence/archives
   * Lists recent evidence bundles stored in the configured S3 bucket.
   */
  router.get('/aws/evidence/archives', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const limitParam = req.query.limit ? parseInt(String(req.query.limit), 10) : 20;
      const limit = Number.isFinite(limitParam) ? limitParam : 20;
      const result = await service.listRecentArchives(limit);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export const awsRouter = createAwsRouter();
