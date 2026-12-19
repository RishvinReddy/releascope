import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { closeDatabase, initDatabase } from '../database/database.js';
import { analysisPersistenceService } from '../services/analysis/analysis.persistence.service.js';

describe('Backend Reliability & Request Validation Suite', () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    initDatabase(':memory:');
    app = createApp();
  });

  afterEach(() => {
    closeDatabase();
    vi.restoreAllMocks();
  });

  describe('Route Parameter Validation', () => {
    it('returns 400 for invalid characters or excessively long repository owner', async () => {
      const res = await request(app).get('/api/repos/invalid!owner/my-repo');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_PARAMETER');
      expect(res.body.error.message).toContain('Invalid repository owner');
      expect(res.body.error.stack).toBeUndefined();
    });

    it('returns 400 for invalid characters in repository name', async () => {
      const res = await request(app).get('/api/repos/valid-owner/invalid$repo');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_PARAMETER');
      expect(res.body.error.message).toContain('Invalid repository name');
    });

    it('returns 400 for non-numeric run ID with string suffix (e.g., 1002abc)', async () => {
      const res = await request(app).get('/api/repos/octocat/hello-world/runs/1002abc/jobs');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_PARAMETER');
      expect(res.body.error.message).toContain('Run ID must be a positive integer');
    });

    it('returns 400 for negative or zero run ID', async () => {
      const resZero = await request(app).get('/api/repos/octocat/hello-world/runs/0/jobs');
      expect(resZero.status).toBe(400);
      expect(resZero.body.error.code).toBe('INVALID_PARAMETER');

      const resNeg = await request(app).get('/api/repos/octocat/hello-world/runs/-42/jobs');
      expect(resNeg.status).toBe(400);
      expect(resNeg.body.error.code).toBe('INVALID_PARAMETER');
    });

    it('returns 400 for malformed analysis ID (non-alphanumeric special characters)', async () => {
      const res = await request(app).get('/api/analyses/an_malicious<script>');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_PARAMETER');
      expect(res.body.error.message).toContain('Invalid analysis ID format');
    });
  });

  describe('Pagination & Filter Parameter Validation', () => {
    it('returns 400 for negative or zero page parameter', async () => {
      const res = await request(app).get('/api/analyses?page=0');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_PARAMETER');
    });

    it('returns 400 for non-numeric page parameter (e.g., page=abc)', async () => {
      const res = await request(app).get('/api/analyses?page=abc');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_PARAMETER');
    });

    it('returns 400 for excessively large perPage (> 100)', async () => {
      const res = await request(app).get('/api/analyses?perPage=101');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_PARAMETER');
    });

    it('returns 400 for non-numeric perPage parameter (e.g., perPage=20xyz)', async () => {
      const res = await request(app).get('/api/analyses?perPage=20xyz');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_PARAMETER');
    });

    it('returns 400 for unsupported failureCategory filter value', async () => {
      const res = await request(app).get('/api/analyses?failureCategory=UNKNOWN_RANDOM_CAT');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_PARAMETER');
      expect(res.body.error.message).toContain('Unsupported failureCategory filter value');
    });

    it('returns 400 for unsupported severity filter value', async () => {
      const res = await request(app).get('/api/analyses?severity=EXTREME_DANGER');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_PARAMETER');
      expect(res.body.error.message).toContain('Unsupported severity filter value');
    });

    it('returns 400 for unsupported sort order', async () => {
      const res = await request(app).get('/api/analyses?sort=random_sort');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_PARAMETER');
      expect(res.body.error.message).toContain('Sort must be either "newest" or "oldest"');
    });

    it('returns 400 for invalid repoOwner or repoName query filters', async () => {
      const resOwner = await request(app).get('/api/analyses?repoOwner=invalid@owner');
      expect(resOwner.status).toBe(400);
      expect(resOwner.body.error.code).toBe('INVALID_PARAMETER');

      const resRepo = await request(app).get('/api/analyses?repoName=invalid*name');
      expect(resRepo.status).toBe(400);
      expect(resRepo.body.error.code).toBe('INVALID_PARAMETER');
    });

    it('returns 400 for unsupported conclusion parameter in workflow runs', async () => {
      const res = await request(app).get('/api/repos/octocat/hello-world/runs?conclusion=bogus_status');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_PARAMETER');
    });
  });

  describe('Request Body Validation', () => {
    it('returns 400 for malformed JSON request bodies', async () => {
      const res = await request(app)
        .post('/api/repos/octocat/hello-world/runs/1001/analyze')
        .set('Content-Type', 'application/json')
        .send('{"jobId": 1234, broken_json');

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_JSON');
      expect(res.body.error.message).toContain('Malformed JSON payload');
    });

    it('returns 400 when request body is a JSON array instead of an object', async () => {
      const res = await request(app)
        .post('/api/repos/octocat/hello-world/runs/1001/analyze')
        .set('Content-Type', 'application/json')
        .send('[1, 2, 3]');

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_PARAMETER');
      expect(res.body.error.message).toContain('Invalid request body. Expected a JSON object.');
    });

    it('returns 400 when jobId in request body is not a positive integer', async () => {
      const res = await request(app)
        .post('/api/repos/octocat/hello-world/runs/1001/analyze')
        .set('Content-Type', 'application/json')
        .send({ jobId: 'not-a-number' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_PARAMETER');
    });
  });

  describe('Error Handling & Information Leakage Prevention', () => {
    it('catches unexpected service errors and returns formatted 500 without stack trace', async () => {
      vi.spyOn(analysisPersistenceService, 'listAnalyses').mockImplementation(() => {
        throw new Error('Simulated critical unexpected service crash');
      });

      const res = await request(app).get('/api/analyses');
      expect(res.status).toBe(500);
      expect(res.body.error.code).toBe('INTERNAL_ERROR');
      expect(res.body.error.stack).toBeUndefined();
      expect(res.body.error.timestamp).toBeDefined();
    });

    it('returns 404 for nonexistent endpoints in standardized JSON envelope', async () => {
      const res = await request(app).get('/api/nonexistent-route-404');
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
      expect(res.body.error.message).toContain('endpoint was not found');
      expect(res.body.error.stack).toBeUndefined();
    });
  });
});
