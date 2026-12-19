import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import express from 'express';
import request from 'supertest';
import { initDatabase, closeDatabase } from '../database/database.js';
import { createSettingsRouter } from './settings.router.js';
import { errorHandler } from '../middleware/errorHandler.js';

function createTestApp() {
  const app = express();
  app.use(express.json());
  app.use('/api', createSettingsRouter());
  app.use(errorHandler);
  return app;
}

describe('Settings & Administration Router', () => {
  beforeEach(() => {
    initDatabase(':memory:');
  });

  afterEach(() => {
    closeDatabase();
  });

  it('GET /api/settings/overview returns runtime, database, and rule count without secrets', async () => {
    const app = createTestApp();
    const res = await request(app).get('/api/settings/overview');

    expect(res.status).toBe(200);
    expect(res.body.database.healthy).toBe(true);
    expect(res.body.database.journalMode).toBe('WAL');
    expect(res.body.diagnostics.registeredRulesCount).toBeGreaterThanOrEqual(40);
    expect(JSON.stringify(res.body)).not.toContain('github_pat_');
  });

  it('PUT /api/settings/monitoring validates pollIntervalSeconds and persists changes', async () => {
    const app = createTestApp();

    const invalidRes = await request(app)
      .put('/api/settings/monitoring')
      .send({ pollIntervalSeconds: 2 });
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.error.code).toBe('INVALID_MONITORING_SETTINGS');

    const validRes = await request(app)
      .put('/api/settings/monitoring')
      .send({ pollIntervalSeconds: 60 });
    expect(validRes.status).toBe(200);
    expect(validRes.body.pollIntervalSeconds).toBe(60);

    const getRes = await request(app).get('/api/settings/monitoring');
    expect(getRes.status).toBe(200);
    expect(getRes.body.pollIntervalSeconds).toBe(60);
  });

  it('GET /api/settings/diagnostics/rules returns actual registered rules as read-only', async () => {
    const app = createTestApp();
    const res = await request(app).get('/api/settings/diagnostics/rules');

    expect(res.status).toBe(200);
    expect(res.body.mutable).toBe(false);
    expect(res.body.totalRules).toBe(res.body.rules.length);
    expect(res.body.rules[0]).toHaveProperty('id');
    expect(res.body.rules[0]).toHaveProperty('category');
  });

  it('GET /api/settings/security and /notifications report honest boundaries', async () => {
    const app = createTestApp();

    const secRes = await request(app).get('/api/settings/security');
    expect(secRes.status).toBe(200);
    expect(secRes.body.credentialsExposedToClient).toBe(false);
    expect(secRes.body.controls.some((c: any) => c.id === 'multi-user-auth' && c.status === 'NOT_IMPLEMENTED')).toBe(true);

    const notifRes = await request(app).get('/api/settings/notifications');
    expect(notifRes.status).toBe(200);
    expect(notifRes.body.implemented).toBe(false);
  });

  it('GET /api/settings/data/export returns downloadable sanitized JSON', async () => {
    const app = createTestApp();
    const res = await request(app).get('/api/settings/data/export');

    expect(res.status).toBe(200);
    expect(res.headers['content-disposition']).toContain('releascope-analyses-export.json');
    const parsed = JSON.parse(res.text);
    expect(parsed.schema).toBe('releascope.analyses.export.v1');
    expect(Array.isArray(parsed.analyses)).toBe(true);
  });
});
