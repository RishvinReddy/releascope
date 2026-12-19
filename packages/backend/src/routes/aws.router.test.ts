import { describe, it, expect, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import { createAwsRouter } from './aws.router.js';
import { S3EvidenceService } from '../services/aws/s3-evidence.service.js';
import { errorHandler } from '../middleware/errorHandler.js';
import type { S3Client } from '@aws-sdk/client-s3';

function createTestApp(service: S3EvidenceService) {
  const app = express();
  app.use(express.json());
  app.use('/api', createAwsRouter(service));
  app.use(errorHandler);
  return app;
}

describe('AWS S3 Evidence Vault Router', () => {
  it('GET /api/aws/status returns NOT_CONFIGURED state when bucket is unset', async () => {
    const service = new S3EvidenceService({ bucket: '', region: 'us-east-1' });
    const app = createTestApp(service);

    const res = await request(app).get('/api/aws/status');
    expect(res.status).toBe(200);
    expect(res.body.configured).toBe(false);
    expect(res.body.provider).toBe('aws-s3');
    expect(res.body.bucket).toBeNull();
  });

  it('POST /api/aws/evidence/archive validates payload and returns 400 on invalid input', async () => {
    const service = new S3EvidenceService({ bucket: 'test-bucket', region: 'us-east-1' });
    const app = createTestApp(service);

    const res = await request(app)
      .post('/api/aws/evidence/archive')
      .send({ kind: 'INVALID_KIND' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_EVIDENCE_PAYLOAD');
  });

  it('POST /api/aws/evidence/archive uploads bundle when configured', async () => {
    const sendMock = vi.fn().mockResolvedValue({ ETag: '"abc"' });
    const service = new S3EvidenceService({
      bucket: 'releascope-vault',
      region: 'us-east-1',
      client: { send: sendMock } as unknown as S3Client
    });
    const app = createTestApp(service);

    const res = await request(app)
      .post('/api/aws/evidence/archive')
      .send({
        kind: 'RELEASE_DECISION',
        owner: 'build-bros',
        repo: 'winter-relief-dispatch',
        ref: 'v1.0.0',
        payload: { decision: 'APPROVED', approver: 'lead-engineer' }
      });

    expect(res.status).toBe(200);
    expect(res.body.archived).toBe(true);
    expect(res.body.status).toBe('ARCHIVED');
    expect(res.body.bucket).toBe('releascope-vault');
  });
});
