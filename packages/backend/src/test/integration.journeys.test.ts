import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { initDatabase, closeDatabase } from '../database/database.js';
import { githubRepositoryService } from '../services/github/github.repository.service.js';
import { githubWorkflowService } from '../services/github/github.workflow.service.js';
import { githubJobService } from '../services/github/github.job.service.js';
import { logProcessor } from '../services/logs/log.processor.js';
import { analysisRepository } from '../database/repositories/analysis.repository.js';
import { GitHubApiError } from '../services/github/github.errors.js';
import { LogDownloadTimeoutError } from '../services/logs/log.errors.js';

describe('End-to-End API Integration Journeys (A through E)', () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    initDatabase(':memory:');
    app = createApp();
  });

  afterEach(() => {
    closeDatabase();
    vi.restoreAllMocks();
  });

  describe('Journey A — Repository Exploration', () => {
    it('executes full exploration: metadata -> runs -> jobs -> job details', async () => {
      // 1. Repository metadata
      vi.spyOn(githubRepositoryService, 'getRepository').mockResolvedValueOnce({
        repo: {
          owner: 'actions',
          name: 'toolkit',
          fullName: 'actions/toolkit',
          description: 'The GitHub ToolKit for developing GitHub Actions.',
          starsCount: 5800,
          forksCount: 1400,
          openIssuesCount: 85,
          defaultBranch: 'main',
          visibility: 'public',
          isPrivate: false,
          htmlUrl: 'https://github.com/actions/toolkit',
          language: 'TypeScript',
          createdAt: '2020-01-01T00:00:00Z',
          updatedAt: '2026-10-30T10:00:00Z'
        },
        rateLimit: { limit: 5000, remaining: 4995, reset: 1700000000, used: 5 }
      });

      const repoRes = await request(app).get('/api/repos/actions/toolkit');
      expect(repoRes.status).toBe(200);
      expect(repoRes.body.repo.fullName).toBe('actions/toolkit');

      // 2. Workflow runs
      vi.spyOn(githubWorkflowService, 'getWorkflowRuns').mockResolvedValueOnce({
        runs: [
          {
            id: 40107921601,
            name: 'toolkit-ci',
            branch: 'main',
            commitSha: 'abc1234567890',
            commitMessage: 'feat: update core utilities',
            author: 'actions',
            event: 'push',
            status: 'completed',
            conclusion: 'failure',
            workflowId: 999,
            htmlUrl: 'https://github.com/actions/toolkit/actions/runs/40107921601',
            createdAt: '2026-10-30T11:00:00Z',
            updatedAt: '2026-10-30T11:05:00Z',
            runStartedAt: '2026-10-30T11:00:00Z',
            durationSeconds: 300,
            runNumber: 123
          }
        ],
        totalCount: 1,
        page: 1,
        perPage: 20,
        totalPages: 1,
        rateLimit: { limit: 5000, remaining: 4994, reset: 1700000000, used: 6 }
      });

      const runsRes = await request(app).get('/api/repos/actions/toolkit/runs?conclusion=failure');
      expect(runsRes.status).toBe(200);
      expect(runsRes.body.runs).toHaveLength(1);
      expect(runsRes.body.runs[0].conclusion).toBe('failure');

      // 3. Workflow jobs
      vi.spyOn(githubJobService, 'getWorkflowJobs').mockResolvedValueOnce({
        jobs: [
          {
            id: 120913369258,
            runId: 40107921601,
            name: 'Audit Packages',
            status: 'completed',
            conclusion: 'failure',
            startedAt: '2026-10-30T11:00:00Z',
            completedAt: '2026-10-30T11:02:00Z',
            durationSeconds: 120,
            htmlUrl: 'https://github.com/actions/toolkit/actions/runs/40107921601/job/120913369258',
            runnerName: 'GitHub Actions 4',
            runnerGroupName: 'GitHub-hosted',
            steps: [
              { name: 'Set up Node.js', status: 'completed', conclusion: 'success', number: 1, startedAt: '2026-10-30T11:00:00Z', completedAt: '2026-10-30T11:00:10Z' },
              { name: 'Run npm audit', status: 'completed', conclusion: 'failure', number: 2, startedAt: '2026-10-30T11:00:11Z', completedAt: '2026-10-30T11:02:00Z' }
            ]
          }
        ],
        totalCount: 1,
        rateLimit: { limit: 5000, remaining: 4993, reset: 1700000000, used: 7 }
      });

      const jobsRes = await request(app).get('/api/repos/actions/toolkit/runs/40107921601/jobs');
      expect(jobsRes.status).toBe(200);
      expect(jobsRes.body.jobs[0].name).toBe('Audit Packages');
      expect(jobsRes.body.jobs[0].steps).toHaveLength(2);
      expect(jobsRes.body.jobs[0].steps[1].conclusion).toBe('failure');
    });
  });

  describe('Journey B & C — Failure Analysis, Persistence & Duplicate Caching', () => {
    it('executes analysis, persists to SQLite, returns cached on repeat, and upserts on force=true', async () => {
      // Mock job service to return 1 failed job
      vi.spyOn(githubJobService, 'getWorkflowJobs').mockResolvedValue({
        jobs: [
          {
            id: 991122,
            runId: 882233,
            name: 'Unit Tests',
            status: 'completed',
            conclusion: 'failure',
            startedAt: '2026-10-30T12:00:00Z',
            completedAt: '2026-10-30T12:02:00Z',
            durationSeconds: 120,
            htmlUrl: 'https://github.com/octocat/hello-world/runs/882233/job/991122',
            runnerName: 'ubuntu-latest',
            runnerGroupName: 'GitHub-hosted',
            steps: []
          }
        ],
        totalCount: 1,
        rateLimit: { limit: 5000, remaining: 4990, reset: 1700000000, used: 10 }
      });

      // Mock run details
      vi.spyOn(githubWorkflowService, 'getWorkflowRuns').mockResolvedValue({
        runs: [
          {
            id: 882233,
            name: 'test-suite',
            branch: 'feature/auth',
            commitSha: 'f00ba1234',
            commitMessage: 'fix: auth tokens',
            author: 'octocat',
            event: 'pull_request',
            status: 'completed',
            conclusion: 'failure',
            workflowId: 1,
            htmlUrl: 'https://github.com/octocat/hello-world/runs/882233',
            createdAt: '2026-10-30T12:00:00Z',
            updatedAt: '2026-10-30T12:02:00Z',
            runStartedAt: '2026-10-30T12:00:00Z',
            durationSeconds: 120,
            runNumber: 42
          }
        ],
        totalCount: 1,
        page: 1,
        perPage: 100,
        totalPages: 1,
        rateLimit: { limit: 5000, remaining: 4990, reset: 1700000000, used: 10 }
      });

      // Mock log processor to return sanitized log
      const logProcessorSpy = vi.spyOn(logProcessor, 'processFailedJobLog').mockResolvedValue({
        repoOwner: 'octocat',
        repoName: 'hello-world',
        runId: 882233,
        jobId: 991122,
        jobName: 'Unit Tests',
        conclusion: 'failure',
        sanitizedContent: 'FAIL test/auth.test.ts\nAssertionError: expected status 200 to be 201',
        linesCount: 2,
        processedSizeBytes: 70,
        originalSizeBytes: 70,
        isTruncated: false,
        redactionCount: 0,
        redactionsByPattern: {},
        processedAt: new Date().toISOString()
      });

      // 1. First analysis request
      const analyzeRes1 = await request(app).post('/api/repos/octocat/hello-world/runs/882233/analyze');
      expect(analyzeRes1.status).toBe(200);
      expect(analyzeRes1.body.analyses).toHaveLength(1);
      const analysis1 = analyzeRes1.body.analyses[0];
      expect(analysis1.failureCategory).toBe('TEST_FAILURE');
      expect(analysis1.matchStrength).toBe('HIGH');
      expect(analysis1.branch).toBe('feature/auth');
      expect(logProcessorSpy).toHaveBeenCalledTimes(1);

      // Verify stored directly in SQLite
      const stored = analysisRepository.findById(analysis1.id);
      expect(stored).not.toBeNull();
      expect(stored?.failure_category).toBe('TEST_FAILURE');

      // 2. Second request without force=true -> Should hit cache and NOT re-process logs
      const analyzeRes2 = await request(app).post('/api/repos/octocat/hello-world/runs/882233/analyze');
      expect(analyzeRes2.status).toBe(200);
      expect(analyzeRes2.body.analyses[0].id).toBe(analysis1.id);
      expect(logProcessorSpy).toHaveBeenCalledTimes(1); // Still 1! Cache hit confirmed.

      // 3. Third request with force=true -> Re-processes logs and performs upsert
      const analyzeRes3 = await request(app).post('/api/repos/octocat/hello-world/runs/882233/analyze?force=true');
      expect(analyzeRes3.status).toBe(200);
      expect(analyzeRes3.body.analyses[0].id).toBe(analysis1.id); // ID preserved
      expect(logProcessorSpy).toHaveBeenCalledTimes(2); // Processed again

      // Verify SQLite row count remains exactly 1
      const countCheck = analysisRepository.findMany({ repoOwner: 'octocat', repoName: 'hello-world' });
      expect(countCheck.totalCount).toBe(1);
    });
  });

  describe('Journey D — Analysis History & Filtering', () => {
    it('supports full history filtering, pagination, and single ID retrieval', async () => {
      // Seed 3 analyses
      const records = [
        { id: 'an_h1', run_id: 101, job_id: 201, failure_category: 'DEPENDENCY_ERROR', severity: 'HIGH' },
        { id: 'an_h2', run_id: 102, job_id: 202, failure_category: 'TEST_FAILURE', severity: 'MEDIUM' },
        { id: 'an_h3', run_id: 103, job_id: 203, failure_category: 'TEST_FAILURE', severity: 'HIGH' }
      ];

      for (const r of records) {
        analysisRepository.upsert({
          id: r.id,
          repo_owner: 'octocat',
          repo_name: 'hello-world',
          run_id: r.run_id,
          job_id: r.job_id,
          workflow_name: 'ci',
          branch: 'main',
          commit_sha: 'sha',
          job_name: 'test',
          failure_category: r.failure_category,
          severity: r.severity,
          match_strength: 'HIGH',
          summary: `Summary for ${r.id}`,
          evidence_json: '[]',
          recommendations_json: '["Check logs"]',
          is_log_truncated: 0,
          html_url: 'https://github.com',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        });
      }

      // 1. All history
      const resAll = await request(app).get('/api/analyses');
      expect(resAll.status).toBe(200);
      expect(resAll.body.totalCount).toBe(3);

      // 2. Filter by category
      const resCat = await request(app).get('/api/analyses?failureCategory=TEST_FAILURE');
      expect(resCat.status).toBe(200);
      expect(resCat.body.totalCount).toBe(2);

      // 3. Filter by severity
      const resSev = await request(app).get('/api/analyses?severity=HIGH');
      expect(resSev.status).toBe(200);
      expect(resSev.body.totalCount).toBe(2);

      // 4. Combined filter (TEST_FAILURE + HIGH)
      const resComb = await request(app).get('/api/analyses?failureCategory=TEST_FAILURE&severity=HIGH');
      expect(resComb.status).toBe(200);
      expect(resComb.body.totalCount).toBe(1);
      expect(resComb.body.analyses[0].id).toBe('an_h3');

      // 5. Pagination
      const resPage = await request(app).get('/api/analyses?page=1&perPage=2');
      expect(resPage.status).toBe(200);
      expect(resPage.body.analyses).toHaveLength(2);
      expect(resPage.body.totalPages).toBe(2);

      // 6. Single detail by ID
      const resDetail = await request(app).get('/api/analyses/an_h2');
      expect(resDetail.status).toBe(200);
      expect(resDetail.body.analysis.id).toBe('an_h2');
      expect(resDetail.body.analysis.failureCategory).toBe('TEST_FAILURE');

      // 7. Unknown ID
      const resNotFound = await request(app).get('/api/analyses/an_nonexistent_999');
      expect(resNotFound.status).toBe(404);
      expect(resNotFound.body.error.code).toBe('RESOURCE_NOT_FOUND');
    });
  });

  describe('Journey E — Failure Recovery & Isolation', () => {
    it('returns 400 when attempting to analyze a workflow run with zero failed jobs', async () => {
      vi.spyOn(githubJobService, 'getWorkflowJobs').mockResolvedValueOnce({
        jobs: [
          {
            id: 111,
            runId: 222,
            name: 'Success Job',
            status: 'completed',
            conclusion: 'success',
            startedAt: '2026-10-30T10:00:00Z',
            completedAt: '2026-10-30T10:01:00Z',
            durationSeconds: 60,
            htmlUrl: 'https://github.com',
            runnerName: 'runner-1',
            runnerGroupName: 'group-1',
            steps: []
          }
        ],
        totalCount: 1,
        rateLimit: { limit: 5000, remaining: 4990, reset: 1700000000, used: 10 }
      });

      const res = await request(app).post('/api/repos/octocat/hello-world/runs/222/analyze');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('JOB_NOT_FAILED');

      // Verify no records were saved to SQLite
      expect(analysisRepository.findMany({}).totalCount).toBe(0);
    });

    it('returns 403 when upstream GitHub rejects log download permissions', async () => {
      vi.spyOn(githubJobService, 'getWorkflowJobs').mockResolvedValueOnce({
        jobs: [
          {
            id: 999,
            runId: 888,
            name: 'Failing Job',
            status: 'completed',
            conclusion: 'failure',
            startedAt: '2026-10-30T10:00:00Z',
            completedAt: '2026-10-30T10:01:00Z',
            durationSeconds: 60,
            htmlUrl: 'https://github.com',
            runnerName: 'runner-1',
            runnerGroupName: 'group-1',
            steps: []
          }
        ],
        totalCount: 1,
        rateLimit: { limit: 5000, remaining: 4990, reset: 1700000000, used: 10 }
      });

      vi.spyOn(githubWorkflowService, 'getWorkflowRuns').mockResolvedValueOnce({
        runs: [],
        totalCount: 0,
        page: 1,
        perPage: 100,
        totalPages: 0,
        rateLimit: { limit: 5000, remaining: 4990, reset: 1700000000, used: 10 }
      });

      // Simulate GitHub Actions returning 403 Forbidden on log download
      vi.spyOn(logProcessor, 'processFailedJobLog').mockRejectedValueOnce(
        new GitHubApiError('GitHub Actions log access forbidden.', 403)
      );

      const res = await request(app).post('/api/repos/octocat/hello-world/runs/888/analyze');
      expect(res.status).toBe(403);
      expect(res.body.error.message).toContain('log access forbidden');

      // Assert no bogus successful analysis record was created
      expect(analysisRepository.findMany({}).totalCount).toBe(0);
    });

    it('returns 504 when log download times out', async () => {
      vi.spyOn(githubJobService, 'getWorkflowJobs').mockResolvedValueOnce({
        jobs: [
          {
            id: 999,
            runId: 888,
            name: 'Failing Job',
            status: 'completed',
            conclusion: 'failure',
            startedAt: '2026-10-30T10:00:00Z',
            completedAt: '2026-10-30T10:01:00Z',
            durationSeconds: 60,
            htmlUrl: 'https://github.com',
            runnerName: 'runner-1',
            runnerGroupName: 'group-1',
            steps: []
          }
        ],
        totalCount: 1,
        rateLimit: { limit: 5000, remaining: 4990, reset: 1700000000, used: 10 }
      });

      vi.spyOn(githubWorkflowService, 'getWorkflowRuns').mockResolvedValueOnce({
        runs: [],
        totalCount: 0,
        page: 1,
        perPage: 100,
        totalPages: 0,
        rateLimit: { limit: 5000, remaining: 4990, reset: 1700000000, used: 10 }
      });

      vi.spyOn(logProcessor, 'processFailedJobLog').mockRejectedValueOnce(
        new LogDownloadTimeoutError(20000)
      );

      const res = await request(app).post('/api/repos/octocat/hello-world/runs/888/analyze');
      expect(res.status).toBe(504);
      expect(res.body.error.code).toBe('LOG_DOWNLOAD_TIMEOUT');
      expect(analysisRepository.findMany({}).totalCount).toBe(0);
    });
  });
});
