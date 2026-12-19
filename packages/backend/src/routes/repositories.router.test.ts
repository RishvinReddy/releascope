import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { githubClient } from '../services/github/github.client.js';
import {
  GitHubNotFoundError,
  GitHubRateLimitError,
  GitHubTimeoutError
} from '../services/github/github.errors.js';

describe('Repositories API Routes', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('GET /api/repos/:owner/:repo', () => {
    it('returns 200 and repository metadata for a valid repository', async () => {
      vi.spyOn(githubClient, 'get').mockResolvedValue({
        status: 200,
        rateLimit: { limit: 60, remaining: 55, reset: 1700000000, used: 5 },
        data: {
          name: 'express',
          full_name: 'expressjs/express',
          owner: { login: 'expressjs' },
          description: 'Fast, unopinionated, minimalist web framework',
          default_branch: 'master',
          private: false,
          visibility: 'public',
          html_url: 'https://github.com/expressjs/express',
          language: 'JavaScript',
          stargazers_count: 65000,
          forks_count: 12000,
          open_issues_count: 150,
          created_at: '2010-12-29T19:38:25Z',
          updated_at: '2026-10-30T10:00:00Z'
        }
      });

      const res = await request(app).get('/api/repos/expressjs/express');

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('repo');
      expect(res.body.repo.fullName).toBe('expressjs/express');
      expect(res.body.repo.language).toBe('JavaScript');
      expect(res.body).toHaveProperty('rateLimit');
      expect(res.body.rateLimit.remaining).toBe(55);
    });

    it('returns 400 for invalid owner or repo characters', async () => {
      const res = await request(app).get('/api/repos/bad@owner/invalid*repo');

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
      expect(res.body.error.code).toBe('INVALID_PARAMETER');
    });

    it('returns 404 when repository is not found on GitHub', async () => {
      vi.spyOn(githubClient, 'get').mockRejectedValue(
        new GitHubNotFoundError('GitHub repository', 'nonexistent-org/no-repo')
      );

      const res = await request(app).get('/api/repos/nonexistent-org/no-repo');

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('RESOURCE_NOT_FOUND');
      expect(res.body.error.message).toContain('was not found on GitHub');
    });

    it('returns 429 when GitHub rate limit is exceeded', async () => {
      vi.spyOn(githubClient, 'get').mockRejectedValue(
        new GitHubRateLimitError(1700005000, 60)
      );

      const res = await request(app).get('/api/repos/octocat/Hello-World');

      expect(res.status).toBe(429);
      expect(res.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
      expect(res.body.error.message).toContain('rate limit exceeded');
    });
  });

  describe('GET /api/repos/:owner/:repo/runs', () => {
    it('returns 200 with list of workflow runs and pagination', async () => {
      vi.spyOn(githubClient, 'get').mockResolvedValue({
        status: 200,
        rateLimit: { limit: 60, remaining: 50, reset: 1700000000, used: 10 },
        data: {
          total_count: 2,
          workflow_runs: [
            {
              id: 1001,
              name: 'Build and Test',
              workflow_id: 11,
              status: 'completed',
              conclusion: 'success',
              head_branch: 'main',
              head_sha: '111aaa',
              head_commit: { message: 'feat: add feature', author: { name: 'Alice' } },
              actor: { login: 'alice' },
              event: 'push',
              created_at: '2026-02-01T10:00:00Z',
              updated_at: '2026-02-01T10:05:00Z',
              html_url: 'https://github.com/org/repo/actions/runs/1001',
              run_number: 1
            },
            {
              id: 1002,
              name: 'Deploy',
              workflow_id: 12,
              status: 'completed',
              conclusion: 'failure',
              head_branch: 'main',
              head_sha: '222bbb',
              head_commit: { message: 'fix: broken build', author: { name: 'Bob' } },
              actor: { login: 'bob' },
              event: 'push',
              created_at: '2026-02-01T11:00:00Z',
              updated_at: '2026-02-01T11:03:00Z',
              html_url: 'https://github.com/org/repo/actions/runs/1002',
              run_number: 2
            }
          ]
        }
      });

      const res = await request(app).get('/api/repos/org/repo/runs?page=1&perPage=10');

      expect(res.status).toBe(200);
      expect(res.body.runs).toHaveLength(2);
      expect(res.body.runs[0].conclusion).toBe('success');
      expect(res.body.runs[1].conclusion).toBe('failure');
      expect(res.body.totalCount).toBe(2);
      expect(res.body.page).toBe(1);
    });

    it('returns 400 for an invalid conclusion query parameter', async () => {
      const res = await request(app).get('/api/repos/org/repo/runs?conclusion=bogus_status');

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_PARAMETER');
      expect(res.body.error.message).toContain('Invalid conclusion filter');
    });

    it('returns 504 when upstream GitHub times out', async () => {
      vi.spyOn(githubClient, 'get').mockRejectedValue(new GitHubTimeoutError(10000));

      const res = await request(app).get('/api/repos/org/repo/runs');

      expect(res.status).toBe(504);
      expect(res.body.error.code).toBe('UPSTREAM_TIMEOUT');
    });
  });

  describe('GET /api/repos/:owner/:repo/runs/:runId/jobs', () => {
    it('returns 200 with jobs for a given workflow run', async () => {
      vi.spyOn(githubClient, 'get').mockResolvedValue({
        status: 200,
        rateLimit: { limit: 60, remaining: 48, reset: 1700000000, used: 12 },
        data: {
          total_count: 1,
          jobs: [
            {
              id: 501,
              run_id: 1002,
              name: 'unit-tests',
              status: 'completed',
              conclusion: 'failure',
              started_at: '2026-02-01T11:00:05Z',
              completed_at: '2026-02-01T11:02:15Z',
              html_url: 'https://github.com/org/repo/actions/runs/1002/job/501',
              runner_name: 'ubuntu-latest',
              steps: [
                {
                  name: 'Checkout',
                  status: 'completed',
                  conclusion: 'success',
                  number: 1,
                  started_at: '2026-02-01T11:00:05Z',
                  completed_at: '2026-02-01T11:00:10Z'
                },
                {
                  name: 'Run vitest',
                  status: 'completed',
                  conclusion: 'failure',
                  number: 2,
                  started_at: '2026-02-01T11:00:11Z',
                  completed_at: '2026-02-01T11:02:15Z'
                }
              ]
            }
          ]
        }
      });

      const res = await request(app).get('/api/repos/org/repo/runs/1002/jobs');

      expect(res.status).toBe(200);
      expect(res.body.jobs).toHaveLength(1);
      expect(res.body.jobs[0].name).toBe('unit-tests');
      expect(res.body.jobs[0].conclusion).toBe('failure');
      expect(res.body.jobs[0].steps).toHaveLength(2);
    });

    it('returns 400 for a non-integer or invalid run ID', async () => {
      const res = await request(app).get('/api/repos/org/repo/runs/not-a-number/jobs');

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_PARAMETER');
      expect(res.body.error.message).toContain('Run ID must be a positive integer');
    });
  });
});
