import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { closeDatabase, initDatabase } from '../database/database.js';
import { analysisPersistenceService } from '../services/analysis/analysis.persistence.service.js';
import { githubJobService } from '../services/github/github.job.service.js';
import { githubWorkflowService } from '../services/github/github.workflow.service.js';
import { logProcessor } from '../services/logs/log.processor.js';
import type { AnalysisResult } from '@deploypulse/shared';

describe('Analysis History & Analysis API Routes', () => {
  beforeEach(() => {
    closeDatabase();
    initDatabase(':memory:');
  });

  afterEach(() => {
    closeDatabase();
    vi.restoreAllMocks();
  });

  const createSampleAnalysis = (overrides?: Partial<AnalysisResult>): AnalysisResult => ({
    id: 'an_sample_123',
    repoOwner: 'octocat',
    repoName: 'hello-world',
    runId: 9001,
    jobId: 8001,
    workflowName: 'ci',
    branch: 'main',
    commitSha: 'abcdef1',
    jobName: 'build',
    failureCategory: 'BUILD_OR_COMPILATION',
    categoryDisplayName: 'Build/Compilation',
    severity: 'HIGH',
    matchStrength: 'HIGH',
    summary: 'TypeScript compilation failed on line 12.',
    evidence: [
      {
        lineNumber: 12,
        content: 'error TS2322: Type mismatch',
        matchedPattern: 'TS2322',
        ruleId: 'BUILD_TS_ERROR',
        contribution: 'DIRECT'
      }
    ],
    recommendations: ['Inspect line 12 in src/index.ts', 'Run npx tsc locally'],
    createdAt: '2026-10-30T12:00:00.000Z',
    isLogTruncated: false,
    htmlUrl: 'https://github.com/octocat/hello-world/actions/runs/9001/job/8001',
    ...overrides
  });

  describe('GET /api/analyses', () => {
    it('returns empty history payload on clean database', async () => {
      const res = await request(app).get('/api/analyses');

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('analyses');
      expect(res.body.analyses).toEqual([]);
      expect(res.body.totalCount).toBe(0);
      expect(res.body.page).toBe(1);
      expect(res.body.perPage).toBe(20);
      expect(res.body.totalPages).toBe(1);
    });

    it('returns paginated and filtered analyses', async () => {
      analysisPersistenceService.saveAnalysis(createSampleAnalysis({ id: 'an_1', jobId: 1, failureCategory: 'TEST_FAILURE', severity: 'HIGH' }));
      analysisPersistenceService.saveAnalysis(createSampleAnalysis({ id: 'an_2', jobId: 2, failureCategory: 'DEPENDENCY_ERROR', severity: 'HIGH' }));
      analysisPersistenceService.saveAnalysis(createSampleAnalysis({ id: 'an_3', jobId: 3, failureCategory: 'TEST_FAILURE', severity: 'MEDIUM' }));

      // Test all records
      const resAll = await request(app).get('/api/analyses');
      expect(resAll.status).toBe(200);
      expect(resAll.body.totalCount).toBe(3);
      expect(resAll.body.analyses).toHaveLength(3);

      // Test filtering by category
      const resCat = await request(app).get('/api/analyses?failureCategory=TEST_FAILURE');
      expect(resCat.status).toBe(200);
      expect(resCat.body.totalCount).toBe(2);
      expect(resCat.body.analyses.every((a: AnalysisResult) => a.failureCategory === 'TEST_FAILURE')).toBe(true);

      // Test pagination
      const resPage = await request(app).get('/api/analyses?page=1&perPage=2');
      expect(resPage.status).toBe(200);
      expect(resPage.body.analyses).toHaveLength(2);
      expect(resPage.body.totalPages).toBe(2);
    });

    it('returns 400 for invalid page or perPage parameters', async () => {
      const resBadPage = await request(app).get('/api/analyses?page=-1');
      expect(resBadPage.status).toBe(400);
      expect(resBadPage.body.error.code).toBe('INVALID_PARAMETER');

      const resBadPerPage = await request(app).get('/api/analyses?perPage=500');
      expect(resBadPerPage.status).toBe(400);
      expect(resBadPerPage.body.error.code).toBe('INVALID_PARAMETER');
    });
  });

  describe('GET /api/analyses/:analysisId', () => {
    it('returns complete analysis details for a valid stored analysis ID', async () => {
      analysisPersistenceService.saveAnalysis(createSampleAnalysis({ id: 'an_target_456' }));

      const res = await request(app).get('/api/analyses/an_target_456');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('analysis');
      expect(res.body.analysis.id).toBe('an_target_456');
      expect(res.body.analysis.failureCategory).toBe('BUILD_OR_COMPILATION');
      expect(res.body.analysis.evidence).toHaveLength(1);
      expect(res.body.analysis.recommendations).toHaveLength(2);
    });

    it('returns 404 when querying an unknown analysis ID', async () => {
      const res = await request(app).get('/api/analyses/an_unknown_999');
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('RESOURCE_NOT_FOUND');
      expect(res.body.error.message).toContain('an_unknown_999');
    });

    it('returns 400 for malformed analysis ID format', async () => {
      const res = await request(app).get('/api/analyses/invalid!id@with$chars');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_PARAMETER');
    });
  });

  describe('POST /api/repos/:owner/:repo/runs/:runId/analyze', () => {
    it('analyzes failed job, persists record, and returns analysis report', async () => {
      // Mock GitHubJobService returning 1 failed job
      vi.spyOn(githubJobService, 'getWorkflowJobs').mockResolvedValueOnce({
        totalCount: 1,
        jobs: [
          {
            id: 8001,
            runId: 9001,
            name: 'build-and-test',
            status: 'completed',
            conclusion: 'failure',
            startedAt: '2026-10-30T10:00:00Z',
            completedAt: '2026-10-30T10:02:00Z',
            durationSeconds: 120,
            htmlUrl: 'https://github.com/octocat/hello-world/actions/runs/9001/job/8001',
            runnerName: 'hosted',
            runnerGroupName: 'github',
            steps: []
          }
        ]
      });

      // Mock GitHubWorkflowService returning run metadata
      vi.spyOn(githubWorkflowService, 'getWorkflowRuns').mockResolvedValueOnce({
        runs: [
          {
            id: 9001,
            name: 'build-and-test',
            branch: 'main',
            commitSha: 'abcdef123456',
            commitMessage: 'fix: resolve dependency tree',
            author: 'octocat',
            event: 'push',
            status: 'completed',
            conclusion: 'failure',
            workflowId: 101,
            htmlUrl: 'https://github.com/octocat/hello-world/actions/runs/9001',
            createdAt: '2026-10-30T10:00:00Z',
            updatedAt: '2026-10-30T10:05:00Z',
            runStartedAt: '2026-10-30T10:00:00Z',
            durationSeconds: 300,
            runNumber: 42
          }
        ],
        totalCount: 1,
        page: 1,
        perPage: 100,
        totalPages: 1,
        rateLimit: { limit: 5000, remaining: 4990, reset: 1700000000, used: 10 }
      });

      // Mock LogProcessor returning sanitized log
      vi.spyOn(logProcessor, 'processFailedJobLog').mockResolvedValueOnce({
        repoOwner: 'octocat',
        repoName: 'hello-world',
        runId: 9001,
        jobId: 8001,
        jobName: 'build-and-test',
        conclusion: 'failure',
        sanitizedContent: 'npm ERR! code ERESOLVE\nnpm ERR! ERESOLVE unable to resolve dependency tree',
        linesCount: 2,
        processedSizeBytes: 70,
        originalSizeBytes: 70,
        isTruncated: false,
        redactionCount: 0,
        redactionsByPattern: {},
        processedAt: new Date().toISOString()
      });

      const res = await request(app).post('/api/repos/octocat/hello-world/runs/9001/analyze');

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('runId', 9001);
      expect(res.body).toHaveProperty('analyses');
      expect(res.body.analyses).toHaveLength(1);
      expect(res.body.analyses[0].failureCategory).toBe('DEPENDENCY_ERROR');
      expect(res.body.analyses[0].matchStrength).toBe('HIGH');

      // Verify the record was persisted in SQLite
      const inDb = analysisPersistenceService.getAnalysisByJob('octocat', 'hello-world', 9001, 8001);
      expect(inDb).toBeDefined();
      expect(inDb?.failureCategory).toBe('DEPENDENCY_ERROR');
    });

    it('returns 400 when attempting to analyze a run with no failed jobs', async () => {
      vi.spyOn(githubJobService, 'getWorkflowJobs').mockResolvedValueOnce({
        totalCount: 1,
        jobs: [
          {
            id: 8002,
            runId: 9002,
            name: 'build',
            status: 'completed',
            conclusion: 'success',
            startedAt: null,
            completedAt: null,
            durationSeconds: null,
            htmlUrl: '',
            runnerName: null,
            runnerGroupName: null,
            steps: []
          }
        ]
      });

      const res = await request(app).post('/api/repos/octocat/hello-world/runs/9002/analyze');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('JOB_NOT_FAILED');
    });
  });
});
