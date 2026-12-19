import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { aiService } from '../modules/ai/ai.service.js';
import { aiQueueService } from '../modules/ai/ai-queue.service.js';

describe('AI Commit Intelligence Routes', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('GET /api/ai/status', () => {
    it('returns 200 with runtime, model, and queue metrics', async () => {
      vi.spyOn(aiService, 'getStatus').mockResolvedValueOnce({
        runtimeAvailable: true,
        modelAvailable: true,
        modelName: 'qwen2.5-coder:3b',
        modelVersion: 'qwen2.5-coder:3b',
        lastSuccessfulInferenceAt: '2026-10-31T07:00:00.000Z',
        queue: {
          pendingJobs: 0,
          runningJobs: 0,
          completedJobs: 5,
          failedJobs: 0
        },
        stats: {
          totalAnalyses: 5,
          totalFindings: 12,
          criticalFindings: 1,
          highFindings: 2,
          mediumFindings: 4,
          lowFindings: 5
        }
      });

      const res = await request(app).get('/api/ai/status');
      expect(res.status).toBe(200);
      expect(res.body.runtimeAvailable).toBe(true);
      expect(res.body.modelName).toBe('qwen2.5-coder:3b');
      expect(res.body.stats.totalAnalyses).toBe(5);
    });
  });

  describe('GET /api/ai/analyses', () => {
    it('returns 200 with paginated analyses', async () => {
      vi.spyOn(aiService, 'listAnalyses').mockReturnValueOnce({
        analyses: [
          {
            id: 'ai_an_1',
            repoId: 1,
            repoOwner: 'YashwanthNavari',
            repoName: 'testingfile',
            commitSha: 'a9481ec',
            parentSha: null,
            branch: 'main',
            commitMessage: 'feat: add ai reviewer',
            authorName: 'Yashwanth',
            commitTimestamp: '2026-10-31T07:00:00.000Z',
            modelName: 'qwen2.5-coder:3b',
            modelVersion: '1.0',
            lifecycleStage: 'REVIEWED',
            commitSummary: {
              title: 'Add AI reviewer',
              description: 'Integrates local LLM',
              filesChanged: 3,
              changeType: ['feature']
            },
            functionalChanges: [],
            findings: [],
            architectureReview: { assessment: 'Clean modular layout', concerns: [] },
            ciStatus: 'NO_WORKFLOW',
            deploymentStatus: 'UNKNOWN_OR_NOT_CONFIGURED',
            finalAssessment: { status: 'READY_TO_SHIP', summary: 'Ready' },
            limitations: [],
            createdAt: '2026-10-31T07:00:00.000Z',
            updatedAt: '2026-10-31T07:00:00.000Z'
          }
        ],
        totalCount: 1,
        page: 1,
        perPage: 20
      });

      const res = await request(app).get('/api/ai/analyses');
      expect(res.status).toBe(200);
      expect(res.body.totalCount).toBe(1);
      expect(res.body.analyses[0].commitSha).toBe('a9481ec');
    });
  });

  describe('GET /api/ai/analyses/:analysisId', () => {
    it('returns 404 when analysis does not exist', async () => {
      vi.spyOn(aiService, 'getAnalysisById').mockReturnValueOnce(null);

      const res = await request(app).get('/api/ai/analyses/nonexistent-id');
      expect(res.status).toBe(404);
      expect(res.body.error.message).toContain('not found');
    });
  });

  describe('POST /api/ai/commits/:owner/:repo/:sha/analyze', () => {
    it('enqueues asynchronous review job and returns 202 ACCEPTED', async () => {
      vi.spyOn(aiService, 'enqueueCommit').mockResolvedValueOnce({
        id: 'job_test_999',
        repoId: 10,
        repoOwner: 'YashwanthNavari',
        repoName: 'testingfile',
        commitSha: 'a9481ec12345',
        status: 'PENDING',
        error: null,
        createdAt: '2026-10-31T07:00:00.000Z',
        startedAt: null,
        completedAt: null
      });

      const res = await request(app)
        .post('/api/ai/commits/YashwanthNavari/testingfile/a9481ec12345/analyze')
        .send({ repoId: 10, branch: 'main' });

      expect(res.status).toBe(202);
      expect(res.body.status).toBe('ACCEPTED');
      expect(res.body.job.id).toBe('job_test_999');
    });
  });

  describe('GET /api/ai/queue', () => {
    it('returns 200 with queue status', async () => {
      vi.spyOn(aiQueueService, 'getStatus').mockReturnValueOnce({
        isProcessing: false,
        pendingCount: 0,
        currentJob: null
      });

      const res = await request(app).get('/api/ai/queue');
      expect(res.status).toBe(200);
      expect(res.body.isProcessing).toBe(false);
      expect(res.body.pendingCount).toBe(0);
    });
  });

  describe('GET /api/ai/findings', () => {
    it('returns 200 with filtered findings', async () => {
      vi.spyOn(aiService, 'listFindings').mockReturnValueOnce([
        {
          id: 'f-1',
          title: 'Memory leak risk',
          category: 'performance',
          severity: 'HIGH',
          confidence: 'HIGH',
          filePath: 'src/worker.ts',
          lineStart: 42,
          lineEnd: 50,
          evidence: 'listeners.push(cb);',
          explanation: 'Listeners are never unsubscribed',
          recommendation: 'Remove listener on cleanup',
          suggestedPatch: null,
          verification: []
        }
      ]);

      const res = await request(app).get('/api/ai/findings?severity=HIGH');
      expect(res.status).toBe(200);
      expect(res.body.total).toBe(1);
      expect(res.body.findings[0].category).toBe('performance');
    });
  });
});
