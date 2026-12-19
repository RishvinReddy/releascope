import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import express from 'express';
import request from 'supertest';
import { initDatabase, closeDatabase } from '../database/database.js';
import { createDemoRouter } from './demo.router.js';
import { errorHandler } from '../middleware/errorHandler.js';

describe('Winter Relief Demo Router', () => {
  beforeEach(() => {
    initDatabase(':memory:');
  });

  afterEach(() => {
    closeDatabase();
  });

  it('seeds deterministic Winter Relief Dispatch failure analysis and labels it simulated', async () => {
    const app = express();
    app.use(express.json());
    app.use('/api', createDemoRouter());
    app.use(errorHandler);

    const beforeRes = await request(app).get('/api/demo/winter-relief');
    expect(beforeRes.status).toBe(200);
    expect(beforeRes.body.simulated).toBe(true);
    expect(beforeRes.body.seeded).toBe(false);

    const seedRes = await request(app).post('/api/demo/winter-relief');
    expect(seedRes.status).toBe(201);
    expect(seedRes.body.simulated).toBe(true);
    expect(seedRes.body.regression.expected).toBe('temperature <= 0');
    expect(seedRes.body.regression.introduced).toBe('temperature < 0');
    expect(seedRes.body.releaseGate.decision).toBe('BLOCKED');
    expect(seedRes.body.analysis.repoOwner).toBe('build-bros');
    expect(seedRes.body.analysis.repoName).toBe('winter-relief-dispatch');
    expect(seedRes.body.analysis.failureCategory).toBe('TEST_FAILURE');
    expect(seedRes.body.analysis.evidence.length).toBeGreaterThan(0);

    const afterRes = await request(app).get('/api/demo/winter-relief');
    expect(afterRes.status).toBe(200);
    expect(afterRes.body.seeded).toBe(true);
    expect(afterRes.body.analysisId).toBe(seedRes.body.analysis.id);
  });
});
