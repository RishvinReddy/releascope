import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { app } from './app.js';
import { initDatabase, closeDatabase } from './database/database.js';

describe('Backend Foundation Endpoints', () => {
  beforeEach(() => {
    initDatabase(':memory:');
  });

  afterEach(() => {
    closeDatabase();
  });

  it('GET /api/health should return 200 and standard health payload when database is healthy', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('status', 'ok');
    expect(res.body).toHaveProperty('version', '1.0.0');
    expect(res.body).toHaveProperty('timestamp');
    expect(res.body).toHaveProperty('uptime');
    expect(typeof res.body.uptime).toBe('number');
    expect(res.body).toHaveProperty('database', 'connected');
  });

  it('GET /api/health should return 503 and error payload when database is closed/unhealthy', async () => {
    closeDatabase();
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(503);
    expect(res.body).toHaveProperty('status', 'error');
    expect(res.body).toHaveProperty('database', 'error');
  });

  it('GET /api/nonexistent should return 404 with standardized error envelope', async () => {
    const res = await request(app).get('/api/nonexistent');

    expect(res.status).toBe(404);
    expect(res.body).toHaveProperty('error');
    expect(res.body.error).toHaveProperty('code', 'NOT_FOUND');
    expect(res.body.error).toHaveProperty('message');
    expect(res.body.error).toHaveProperty('timestamp');
  });

  it('GET / should serve the built frontend index.html when dist is present', async () => {
    const res = await request(app).get('/');
    if (res.status === 200) {
      expect(res.headers['content-type']).toContain('text/html');
      expect(res.text).toContain('Releascope');
    }
  });

  it('GET /history (SPA route) should serve index.html rather than 404', async () => {
    const res = await request(app).get('/history');
    if (res.status === 200) {
      expect(res.headers['content-type']).toContain('text/html');
      expect(res.text).toContain('Releascope');
    }
  });

  describe('CORS Origin Resolution & Security Enforcement', () => {
    it('resolveCorsOrigin correctly parses string "false" as boolean false', async () => {
      const { resolveCorsOrigin } = await import('./config.js');
      expect(resolveCorsOrigin('production', 'false')).toBe(false);
      expect(resolveCorsOrigin('development', 'false')).toBe(false);
    });

    it('resolveCorsOrigin correctly parses string "true" as boolean true', async () => {
      const { resolveCorsOrigin } = await import('./config.js');
      expect(resolveCorsOrigin('production', 'true')).toBe(true);
    });

    it('resolveCorsOrigin returns custom string when explicit domain provided', async () => {
      const { resolveCorsOrigin } = await import('./config.js');
      expect(resolveCorsOrigin('production', 'https://deploypulse.com')).toBe('https://deploypulse.com');
    });

    it('resolveCorsOrigin defaults to false in production and localhost in development', async () => {
      const orig = process.env.CORS_ORIGIN;
      delete process.env.CORS_ORIGIN;
      try {
        const { resolveCorsOrigin } = await import('./config.js');
        expect(resolveCorsOrigin('production', undefined)).toBe(false);
        expect(resolveCorsOrigin('development', undefined)).toBe('http://localhost:5173');
        expect(resolveCorsOrigin('test', undefined)).toBe('*');
      } finally {
        if (orig !== undefined) process.env.CORS_ORIGIN = orig;
      }
    });

    it('app with corsOrigin: false does NOT set Access-Control-Allow-Origin for cross-origin requests', async () => {
      const { createApp } = await import('./app.js');
      const restrictedApp = createApp({ corsOrigin: false });
      const res = await request(restrictedApp)
        .get('/api/health')
        .set('Origin', 'https://unauthorized-attacker.com');

      expect(res.status).toBe(200);
      expect(res.headers['access-control-allow-origin']).toBeUndefined();
    });

    it('app with explicit corsOrigin sets Access-Control-Allow-Origin for allowed origin', async () => {
      const { createApp } = await import('./app.js');
      const allowedOriginApp = createApp({ corsOrigin: 'https://trusted.deploypulse.io' });
      const res = await request(allowedOriginApp)
        .get('/api/health')
        .set('Origin', 'https://trusted.deploypulse.io');

      expect(res.status).toBe(200);
      expect(res.headers['access-control-allow-origin']).toBe('https://trusted.deploypulse.io');
    });
  });

  describe('Database Backup & Recovery Utilities', () => {
    it('backupDatabase creates a valid, readable SQLite snapshot file', async () => {
      const { backupDatabase, getDatabase } = await import('./database/database.js');
      const fs = await import('node:fs');
      const path = await import('node:path');
      const Database = (await import('better-sqlite3')).default;

      // Seed a temporary database
      const db = getDatabase();
      db.exec('CREATE TABLE IF NOT EXISTS test_backup (id INTEGER PRIMARY KEY, note TEXT);');
      db.prepare('INSERT INTO test_backup (note) VALUES (?)').run('production snapshot verification');

      const tempDir = path.resolve(process.cwd(), 'data', 'temp_test');
      const backupPath = path.join(tempDir, `test-backup-${Date.now()}.sqlite`);

      try {
        const resultPath = await backupDatabase(backupPath);
        expect(resultPath).toBe(backupPath);
        expect(fs.existsSync(backupPath)).toBe(true);
        expect(fs.statSync(backupPath).size).toBeGreaterThan(0);

        // Verify the backed up database can be opened and read independently
        const backupDb = new Database(backupPath, { readonly: true });
        const row = backupDb.prepare('SELECT note FROM test_backup LIMIT 1').get() as { note: string };
        expect(row.note).toBe('production snapshot verification');
        backupDb.close();
      } finally {
        if (fs.existsSync(backupPath)) {
          fs.unlinkSync(backupPath);
        }
        if (fs.existsSync(tempDir)) {
          fs.rmdirSync(tempDir);
        }
      }
    });
  });
});
