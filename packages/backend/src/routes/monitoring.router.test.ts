import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { repositoryMonitorService } from '../services/monitoring/repository.monitor.service.js';

describe('Monitoring API Routes', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('GET /api/monitoring/status', () => {
    it('returns 200 with current monitoring service status', async () => {
      vi.spyOn(repositoryMonitorService, 'getStatus').mockReturnValueOnce({
        isRunning: true,
        pollIntervalSeconds: 30,
        monitoredCount: 5,
        totalRepositories: 36,
        lastSyncAt: '2026-10-31T00:00:00.000Z',
        isSyncing: false,
        rateLimit: { limit: 5000, remaining: 4980, reset: 1793380000, used: 20 }
      });

      const res = await request(app).get('/api/monitoring/status');

      expect(res.status).toBe(200);
      expect(res.body.isRunning).toBe(true);
      expect(res.body.pollIntervalSeconds).toBe(30);
      expect(res.body.monitoredCount).toBe(5);
      expect(res.body.totalRepositories).toBe(36);
    });
  });

  describe('GET /api/monitoring/repositories', () => {
    it('returns 200 with all discovered monitored repositories including branch discovery metadata', async () => {
      vi.spyOn(repositoryMonitorService, 'getRepositories').mockReturnValueOnce({
        repositories: [
          {
            id: '1001',
            repoId: 1001,
            repoOwner: 'YashwanthNavari',
            repoName: 'SupportSphere-AI',
            fullName: 'YashwanthNavari/SupportSphere-AI',
            isMonitored: true,
            defaultBranch: 'main',
            visibility: 'public',
            htmlUrl: 'https://github.com/YashwanthNavari/SupportSphere-AI',
            isPrivate: false,
            isArchived: false,
            isDisabled: false,
            lastPolledAt: '2026-10-31T00:00:00.000Z',
            lastCommitSha: 'sha_123456',
            lastError: null,
            monitoredBranchesCount: 3,
            totalBranchesCount: 5,
            isBranchDiscoveryTruncated: false,
            lastBranchDiscoveryAt: '2026-10-31T00:00:00.000Z',
            createdAt: '2026-10-31T00:00:00.000Z',
            updatedAt: '2026-10-31T00:00:00.000Z'
          }
        ],
        totalCount: 1,
        monitoredCount: 1
      });

      const res = await request(app).get('/api/monitoring/repositories');

      expect(res.status).toBe(200);
      expect(res.body.repositories).toHaveLength(1);
      expect(res.body.repositories[0].fullName).toBe('YashwanthNavari/SupportSphere-AI');
      expect(res.body.repositories[0].isMonitored).toBe(true);
      expect(res.body.repositories[0].totalBranchesCount).toBe(5);
      expect(res.body.repositories[0].monitoredBranchesCount).toBe(3);
      expect(res.body.repositories[0].isBranchDiscoveryTruncated).toBe(false);
      expect(res.body.repositories[0].lastBranchDiscoveryAt).toBe('2026-10-31T00:00:00.000Z');
    });
  });

  describe('GET /api/monitoring/events', () => {
    it('returns 200 with monitoring detected commit events', async () => {
      vi.spyOn(repositoryMonitorService, 'getEvents').mockReturnValueOnce({
        events: [
          {
            id: 'evt_1',
            repoId: 1001,
            repoOwner: 'YashwanthNavari',
            repoName: 'SupportSphere-AI',
            eventType: 'COMMIT',
            commitSha: 'sha_123456',
            commitMessage: 'feat: add monitoring feature',
            authorName: 'Yashwanth',
            authorEmail: 'yash@test.com',
            commitTimestamp: '2026-10-31T00:00:00.000Z',
            parentSha: 'sha_000000',
            branch: 'main',
            changedFilesCount: 1,
            additions: 10,
            deletions: 2,
            files: [{ filename: 'src/app.ts', status: 'modified', additions: 10, deletions: 2, changes: 12 }],
            createdAt: '2026-10-31T00:00:00.000Z'
          }
        ],
        totalCount: 1,
        page: 1,
        perPage: 30
      });

      const res = await request(app).get('/api/monitoring/events?page=1&perPage=30');

      expect(res.status).toBe(200);
      expect(res.body.events).toHaveLength(1);
      expect(res.body.events[0].commitSha).toBe('sha_123456');
    });

    it('returns 200 with branch filtered events', async () => {
      const getEventsSpy = vi.spyOn(repositoryMonitorService, 'getEvents').mockReturnValueOnce({
        events: [],
        totalCount: 0,
        page: 1,
        perPage: 30
      });

      const res = await request(app).get('/api/monitoring/events?repoId=1001&branch=feature/payment');

      expect(res.status).toBe(200);
      expect(getEventsSpy).toHaveBeenCalledWith({
        repoId: 1001,
        branch: 'feature/payment',
        page: 1,
        perPage: 30
      });
    });

    it('returns 400 for empty branch query parameter', async () => {
      const res = await request(app).get('/api/monitoring/events?branch=   ');

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_BRANCH_PARAM');
    });

    it('returns 400 for invalid page parameter', async () => {
      const res = await request(app).get('/api/monitoring/events?page=abc');

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_PAGINATION_PARAM');
    });
  });

  describe('PATCH /api/monitoring/repositories/:id/toggle', () => {
    it('returns 200 with updated repository state on toggle', async () => {
      vi.spyOn(repositoryMonitorService, 'toggleRepository').mockReturnValueOnce({
        id: '1001',
        repoId: 1001,
        repoOwner: 'YashwanthNavari',
        repoName: 'SupportSphere-AI',
        fullName: 'YashwanthNavari/SupportSphere-AI',
        isMonitored: false,
        defaultBranch: 'main',
        visibility: 'public',
        htmlUrl: 'https://github.com/YashwanthNavari/SupportSphere-AI',
        isPrivate: false,
        isArchived: false,
        isDisabled: false,
        lastPolledAt: null,
        lastCommitSha: null,
        lastError: null,
        createdAt: '2026-10-31T00:00:00.000Z',
        updatedAt: '2026-10-31T00:00:00.000Z'
      });

      const res = await request(app)
        .patch('/api/monitoring/repositories/1001/toggle')
        .send({ enabled: false });

      expect(res.status).toBe(200);
      expect(res.body.repository.isMonitored).toBe(false);
      expect(res.body.message).toContain('disabled');
    });

    it('returns 404 when repository identifier does not exist', async () => {
      vi.spyOn(repositoryMonitorService, 'toggleRepository').mockReturnValueOnce(null);

      const res = await request(app)
        .patch('/api/monitoring/repositories/999999/toggle')
        .send({ enabled: true });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('REPO_NOT_FOUND');
    });
  });

  describe('POST /api/monitoring/sync', () => {
    it('returns 200 with sync results on successful synchronization', async () => {
      vi.spyOn(repositoryMonitorService, 'sync').mockResolvedValueOnce({
        success: true,
        message: 'Synchronized 36 repositories.',
        discoveredCount: 36,
        monitoredCount: 36,
        newEventsCount: 0,
        syncedAt: '2026-10-31T00:00:00.000Z'
      });

      const res = await request(app).post('/api/monitoring/sync');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.discoveredCount).toBe(36);
    });
  });

  describe('GET /api/monitoring/repositories/:id/branches', () => {
    it('returns 200 with list of discovered branches and lifecycle metadata', async () => {
      vi.spyOn(repositoryMonitorService, 'findRepository').mockReturnValueOnce({
        id: '1001',
        repoId: 1001,
        repoOwner: 'YashwanthNavari',
        repoName: 'SupportSphere-AI',
        fullName: 'YashwanthNavari/SupportSphere-AI',
        isMonitored: true,
        defaultBranch: 'main',
        visibility: 'public',
        htmlUrl: 'https://github.com/YashwanthNavari/SupportSphere-AI',
        isPrivate: false,
        isArchived: false,
        isDisabled: false,
        lastPolledAt: null,
        lastCommitSha: null,
        lastError: null,
        isBranchDiscoveryTruncated: false,
        createdAt: '2026-10-31T00:00:00.000Z',
        updatedAt: '2026-10-31T00:00:00.000Z'
      });

      vi.spyOn(repositoryMonitorService, 'getBranches').mockReturnValueOnce([
        {
          id: 'br_1001_main',
          repoId: 1001,
          repoOwner: 'YashwanthNavari',
          repoName: 'SupportSphere-AI',
          branchName: 'main',
          isDefault: true,
          isMonitored: true,
          isProtected: true,
          status: 'ACTIVE',
          lastCommitSha: 'sha_main_123',
          lastPolledAt: '2026-10-31T00:00:00.000Z',
          lastError: null,
          aiAnalysisPolicy: 'DEFAULT_BRANCH_ONLY',
          createdAt: '2026-10-31T00:00:00.000Z',
          updatedAt: '2026-10-31T00:00:00.000Z'
        },
        {
          id: 'br_1001_feat',
          repoId: 1001,
          repoOwner: 'YashwanthNavari',
          repoName: 'SupportSphere-AI',
          branchName: 'feature/payment',
          isDefault: false,
          isMonitored: false,
          isProtected: false,
          status: 'ACTIVE',
          lastCommitSha: 'sha_feat_456',
          lastPolledAt: null,
          lastError: null,
          aiAnalysisPolicy: 'DEFAULT_BRANCH_ONLY',
          createdAt: '2026-10-31T00:00:00.000Z',
          updatedAt: '2026-10-31T00:00:00.000Z'
        }
      ]);

      const res = await request(app).get('/api/monitoring/repositories/1001/branches');

      expect(res.status).toBe(200);
      expect(res.body.repoId).toBe(1001);
      expect(res.body.fullName).toBe('YashwanthNavari/SupportSphere-AI');
      expect(res.body.totalBranches).toBe(2);
      expect(res.body.monitoredBranches).toBe(1);
      expect(res.body.isTruncated).toBe(false);
      expect(res.body.branches).toHaveLength(2);
      expect(res.body.branches[0].branchName).toBe('main');
      expect(res.body.branches[1].branchName).toBe('feature/payment');
    });

    it('returns 404 when repository identifier does not exist', async () => {
      vi.spyOn(repositoryMonitorService, 'findRepository').mockReturnValueOnce(null);

      const res = await request(app).get('/api/monitoring/repositories/999999/branches');

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('REPO_NOT_FOUND');
    });
  });

  describe('PATCH /api/monitoring/repositories/:id/branches/:branchName(*)/toggle', () => {
    it('returns 200 with updated branch state on toggle', async () => {
      vi.spyOn(repositoryMonitorService, 'findRepository').mockReturnValueOnce({
        id: '1001',
        repoId: 1001,
        repoOwner: 'YashwanthNavari',
        repoName: 'SupportSphere-AI',
        fullName: 'YashwanthNavari/SupportSphere-AI',
        isMonitored: true,
        defaultBranch: 'main',
        visibility: 'public',
        htmlUrl: 'https://github.com/YashwanthNavari/SupportSphere-AI',
        isPrivate: false,
        isArchived: false,
        isDisabled: false,
        lastPolledAt: null,
        lastCommitSha: null,
        lastError: null,
        createdAt: '2026-10-31T00:00:00.000Z',
        updatedAt: '2026-10-31T00:00:00.000Z'
      });

      vi.spyOn(repositoryMonitorService, 'getBranch').mockReturnValueOnce({
        id: 'br_1001_feat',
        repoId: 1001,
        repoOwner: 'YashwanthNavari',
        repoName: 'SupportSphere-AI',
        branchName: 'feature/payment',
        isDefault: false,
        isMonitored: false,
        isProtected: false,
        status: 'ACTIVE',
        lastCommitSha: null,
        lastPolledAt: null,
        lastError: null,
        aiAnalysisPolicy: 'DEFAULT_BRANCH_ONLY',
        createdAt: '2026-10-31T00:00:00.000Z',
        updatedAt: '2026-10-31T00:00:00.000Z'
      });

      vi.spyOn(repositoryMonitorService, 'toggleBranch').mockReturnValueOnce({
        id: 'br_1001_feat',
        repoId: 1001,
        repoOwner: 'YashwanthNavari',
        repoName: 'SupportSphere-AI',
        branchName: 'feature/payment',
        isDefault: false,
        isMonitored: true,
        isProtected: false,
        status: 'ACTIVE',
        lastCommitSha: null,
        lastPolledAt: null,
        lastError: null,
        aiAnalysisPolicy: 'DEFAULT_BRANCH_ONLY',
        createdAt: '2026-10-31T00:00:00.000Z',
        updatedAt: '2026-10-31T00:00:00.000Z'
      });

      const res = await request(app)
        .patch('/api/monitoring/repositories/1001/branches/feature/payment/toggle')
        .send({ isMonitored: true });

      expect(res.status).toBe(200);
      expect(res.body.branch.branchName).toBe('feature/payment');
      expect(res.body.branch.isMonitored).toBe(true);
      expect(res.body.message).toContain('enabled');
    });

    it('returns warning note when parent repository is paused but branch is enabled', async () => {
      vi.spyOn(repositoryMonitorService, 'findRepository').mockReturnValueOnce({
        id: '1001',
        repoId: 1001,
        repoOwner: 'YashwanthNavari',
        repoName: 'SupportSphere-AI',
        fullName: 'YashwanthNavari/SupportSphere-AI',
        isMonitored: false, // PARENT IS PAUSED
        defaultBranch: 'main',
        visibility: 'public',
        htmlUrl: 'https://github.com/YashwanthNavari/SupportSphere-AI',
        isPrivate: false,
        isArchived: false,
        isDisabled: false,
        lastPolledAt: null,
        lastCommitSha: null,
        lastError: null,
        createdAt: '2026-10-31T00:00:00.000Z',
        updatedAt: '2026-10-31T00:00:00.000Z'
      });

      vi.spyOn(repositoryMonitorService, 'getBranch').mockReturnValueOnce({
        id: 'br_1001_feat',
        repoId: 1001,
        repoOwner: 'YashwanthNavari',
        repoName: 'SupportSphere-AI',
        branchName: 'feature/payment',
        isDefault: false,
        isMonitored: false,
        isProtected: false,
        status: 'ACTIVE',
        lastCommitSha: null,
        lastPolledAt: null,
        lastError: null,
        aiAnalysisPolicy: 'DEFAULT_BRANCH_ONLY',
        createdAt: '2026-10-31T00:00:00.000Z',
        updatedAt: '2026-10-31T00:00:00.000Z'
      });

      vi.spyOn(repositoryMonitorService, 'toggleBranch').mockReturnValueOnce({
        id: 'br_1001_feat',
        repoId: 1001,
        repoOwner: 'YashwanthNavari',
        repoName: 'SupportSphere-AI',
        branchName: 'feature/payment',
        isDefault: false,
        isMonitored: true,
        isProtected: false,
        status: 'ACTIVE',
        lastCommitSha: null,
        lastPolledAt: null,
        lastError: null,
        aiAnalysisPolicy: 'DEFAULT_BRANCH_ONLY',
        createdAt: '2026-10-31T00:00:00.000Z',
        updatedAt: '2026-10-31T00:00:00.000Z'
      });

      const res = await request(app)
        .patch('/api/monitoring/repositories/1001/branches/feature/payment/toggle')
        .send({ enabled: true });

      expect(res.status).toBe(200);
      expect(res.body.message).toContain('Parent repository is currently paused');
    });

    it('returns 404 when repository identifier does not exist', async () => {
      vi.spyOn(repositoryMonitorService, 'findRepository').mockReturnValueOnce(null);

      const res = await request(app)
        .patch('/api/monitoring/repositories/999999/branches/main/toggle')
        .send({ isMonitored: true });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('REPO_NOT_FOUND');
    });

    it('returns 404 when branch does not exist in repository', async () => {
      vi.spyOn(repositoryMonitorService, 'findRepository').mockReturnValueOnce({
        id: '1001',
        repoId: 1001,
        repoOwner: 'YashwanthNavari',
        repoName: 'SupportSphere-AI',
        fullName: 'YashwanthNavari/SupportSphere-AI',
        isMonitored: true,
        defaultBranch: 'main',
        visibility: 'public',
        htmlUrl: 'https://github.com/YashwanthNavari/SupportSphere-AI',
        isPrivate: false,
        isArchived: false,
        isDisabled: false,
        lastPolledAt: null,
        lastCommitSha: null,
        lastError: null,
        createdAt: '2026-10-31T00:00:00.000Z',
        updatedAt: '2026-10-31T00:00:00.000Z'
      });

      vi.spyOn(repositoryMonitorService, 'getBranch').mockReturnValueOnce(null);

      const res = await request(app)
        .patch('/api/monitoring/repositories/1001/branches/non-existent-branch/toggle')
        .send({ isMonitored: true });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('BRANCH_NOT_FOUND');
    });
  });

  describe('PATCH /api/monitoring/repositories/:id/branches/:branchName(*)/policy', () => {
    it('returns 200 when setting valid policy ALL_NEW', async () => {
      vi.spyOn(repositoryMonitorService, 'findRepository').mockReturnValueOnce({
        id: '1001',
        repoId: 1001,
        repoOwner: 'YashwanthNavari',
        repoName: 'SupportSphere-AI',
        fullName: 'YashwanthNavari/SupportSphere-AI',
        isMonitored: true,
        defaultBranch: 'main',
        visibility: 'public',
        htmlUrl: 'https://github.com/YashwanthNavari/SupportSphere-AI',
        isPrivate: false,
        isArchived: false,
        isDisabled: false,
        lastPolledAt: null,
        lastCommitSha: null,
        lastError: null,
        createdAt: '2026-10-31T00:00:00.000Z',
        updatedAt: '2026-10-31T00:00:00.000Z'
      });

      vi.spyOn(repositoryMonitorService, 'getBranch').mockReturnValueOnce({
        id: 'br_1001_feat',
        repoId: 1001,
        repoOwner: 'YashwanthNavari',
        repoName: 'SupportSphere-AI',
        branchName: 'feature/payment',
        isDefault: false,
        isMonitored: true,
        isProtected: false,
        status: 'ACTIVE',
        lastCommitSha: null,
        lastPolledAt: null,
        lastError: null,
        aiAnalysisPolicy: 'DEFAULT_BRANCH_ONLY',
        createdAt: '2026-10-31T00:00:00.000Z',
        updatedAt: '2026-10-31T00:00:00.000Z'
      });

      vi.spyOn(repositoryMonitorService, 'setBranchAiPolicy').mockReturnValueOnce({
        id: 'br_1001_feat',
        repoId: 1001,
        repoOwner: 'YashwanthNavari',
        repoName: 'SupportSphere-AI',
        branchName: 'feature/payment',
        isDefault: false,
        isMonitored: true,
        isProtected: false,
        status: 'ACTIVE',
        lastCommitSha: null,
        lastPolledAt: null,
        lastError: null,
        aiAnalysisPolicy: 'ALL_NEW',
        createdAt: '2026-10-31T00:00:00.000Z',
        updatedAt: '2026-10-31T00:00:00.000Z'
      });

      const res = await request(app)
        .patch('/api/monitoring/repositories/1001/branches/feature/payment/policy')
        .send({ policy: 'ALL_NEW' });

      expect(res.status).toBe(200);
      expect(res.body.branch.aiAnalysisPolicy).toBe('ALL_NEW');
      expect(res.body.message).toContain('ALL_NEW');
    });

    it('returns 400 when setting invalid AI policy string', async () => {
      const res = await request(app)
        .patch('/api/monitoring/repositories/1001/branches/feature/payment/policy')
        .send({ policy: 'UNSUPPORTED_RANDOM_POLICY' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_AI_POLICY');
    });

    it('returns 404 when repository identifier does not exist on policy update', async () => {
      vi.spyOn(repositoryMonitorService, 'findRepository').mockReturnValueOnce(null);

      const res = await request(app)
        .patch('/api/monitoring/repositories/999999/branches/main/policy')
        .send({ policy: 'MANUAL_ONLY' });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('REPO_NOT_FOUND');
    });

    it('returns 404 when branch does not exist on policy update', async () => {
      vi.spyOn(repositoryMonitorService, 'findRepository').mockReturnValueOnce({
        id: '1001',
        repoId: 1001,
        repoOwner: 'YashwanthNavari',
        repoName: 'SupportSphere-AI',
        fullName: 'YashwanthNavari/SupportSphere-AI',
        isMonitored: true,
        defaultBranch: 'main',
        visibility: 'public',
        htmlUrl: 'https://github.com/YashwanthNavari/SupportSphere-AI',
        isPrivate: false,
        isArchived: false,
        isDisabled: false,
        lastPolledAt: null,
        lastCommitSha: null,
        lastError: null,
        createdAt: '2026-10-31T00:00:00.000Z',
        updatedAt: '2026-10-31T00:00:00.000Z'
      });

      vi.spyOn(repositoryMonitorService, 'getBranch').mockReturnValueOnce(null);

      const res = await request(app)
        .patch('/api/monitoring/repositories/1001/branches/missing-branch/policy')
        .send({ policy: 'MANUAL_ONLY' });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('BRANCH_NOT_FOUND');
    });
  });

  describe('Phase 13.1 Step 3 Final Audit: Branch route wildcard & decoding verification', () => {
    const mockRepo = {
      id: '1001',
      repoId: 1001,
      repoOwner: 'YashwanthNavari',
      repoName: 'SupportSphere-AI',
      fullName: 'YashwanthNavari/SupportSphere-AI',
      isMonitored: true,
      defaultBranch: 'main',
      visibility: 'public',
      htmlUrl: 'https://github.com/YashwanthNavari/SupportSphere-AI',
      isPrivate: false,
      isArchived: false,
      isDisabled: false,
      lastPolledAt: null,
      lastCommitSha: null,
      lastError: null,
      createdAt: '2026-10-31T00:00:00.000Z',
      updatedAt: '2026-10-31T00:00:00.000Z'
    };

    const makeMockBranch = (name: string) => ({
      id: `br_1001_${name}`,
      repoId: 1001,
      repoOwner: 'YashwanthNavari',
      repoName: 'SupportSphere-AI',
      branchName: name,
      isDefault: name === 'main',
      isMonitored: true,
      isProtected: false,
      status: 'ACTIVE' as const,
      lastCommitSha: 'sha_test_123',
      lastPolledAt: null,
      lastError: null,
      aiAnalysisPolicy: 'DEFAULT_BRANCH_ONLY' as const,
      createdAt: '2026-10-31T00:00:00.000Z',
      updatedAt: '2026-10-31T00:00:00.000Z'
    });

    it('A1: resolves branch containing slash "feature/payment" exactly', async () => {
      vi.spyOn(repositoryMonitorService, 'findRepository').mockReturnValueOnce(mockRepo);
      const getBranchSpy = vi.spyOn(repositoryMonitorService, 'getBranch').mockReturnValueOnce(makeMockBranch('feature/payment'));
      const toggleSpy = vi.spyOn(repositoryMonitorService, 'toggleBranch').mockReturnValueOnce(makeMockBranch('feature/payment'));

      const res = await request(app)
        .patch('/api/monitoring/repositories/1001/branches/feature/payment/toggle')
        .send({ isMonitored: true });

      expect(res.status).toBe(200);
      expect(getBranchSpy).toHaveBeenCalledWith(1001, 'feature/payment');
      expect(toggleSpy).toHaveBeenCalledWith(1001, 'feature/payment', true);
      expect(res.body.branch.branchName).toBe('feature/payment');
    });

    it('A2: resolves branch with namespace "deploypulse/manual-ai-test" exactly', async () => {
      vi.spyOn(repositoryMonitorService, 'findRepository').mockReturnValueOnce(mockRepo);
      const getBranchSpy = vi.spyOn(repositoryMonitorService, 'getBranch').mockReturnValueOnce(makeMockBranch('deploypulse/manual-ai-test'));
      const toggleSpy = vi.spyOn(repositoryMonitorService, 'toggleBranch').mockReturnValueOnce(makeMockBranch('deploypulse/manual-ai-test'));

      const res = await request(app)
        .patch('/api/monitoring/repositories/1001/branches/deploypulse/manual-ai-test/toggle')
        .send({ isMonitored: false });

      expect(res.status).toBe(200);
      expect(getBranchSpy).toHaveBeenCalledWith(1001, 'deploypulse/manual-ai-test');
      expect(toggleSpy).toHaveBeenCalledWith(1001, 'deploypulse/manual-ai-test', false);
      expect(res.body.branch.branchName).toBe('deploypulse/manual-ai-test');
    });

    it('A3: resolves branch with dot "release/v1.2" exactly', async () => {
      vi.spyOn(repositoryMonitorService, 'findRepository').mockReturnValueOnce(mockRepo);
      const getBranchSpy = vi.spyOn(repositoryMonitorService, 'getBranch').mockReturnValueOnce(makeMockBranch('release/v1.2'));
      const toggleSpy = vi.spyOn(repositoryMonitorService, 'toggleBranch').mockReturnValueOnce(makeMockBranch('release/v1.2'));

      const res = await request(app)
        .patch('/api/monitoring/repositories/1001/branches/release/v1.2/toggle')
        .send({ isMonitored: true });

      expect(res.status).toBe(200);
      expect(getBranchSpy).toHaveBeenCalledWith(1001, 'release/v1.2');
      expect(toggleSpy).toHaveBeenCalledWith(1001, 'release/v1.2', true);
      expect(res.body.branch.branchName).toBe('release/v1.2');
    });

    it('A4: resolves URL-encoded branch name "feature%2Fpayment" to "feature/payment"', async () => {
      vi.spyOn(repositoryMonitorService, 'findRepository').mockReturnValueOnce(mockRepo);
      const getBranchSpy = vi.spyOn(repositoryMonitorService, 'getBranch').mockReturnValueOnce(makeMockBranch('feature/payment'));
      const toggleSpy = vi.spyOn(repositoryMonitorService, 'toggleBranch').mockReturnValueOnce(makeMockBranch('feature/payment'));

      const res = await request(app)
        .patch('/api/monitoring/repositories/1001/branches/feature%2Fpayment/toggle')
        .send({ isMonitored: true });

      expect(res.status).toBe(200);
      expect(getBranchSpy).toHaveBeenCalledWith(1001, 'feature/payment');
      expect(toggleSpy).toHaveBeenCalledWith(1001, 'feature/payment', true);
      expect(res.body.branch.branchName).toBe('feature/payment');
    });

    it('A5: performs exactly-once decoding preserving literal percent "feature%20name" without double-decode', async () => {
      vi.spyOn(repositoryMonitorService, 'findRepository').mockReturnValueOnce(mockRepo);
      const getBranchSpy = vi.spyOn(repositoryMonitorService, 'getBranch').mockReturnValueOnce(makeMockBranch('feature%20name'));
      const toggleSpy = vi.spyOn(repositoryMonitorService, 'toggleBranch').mockReturnValueOnce(makeMockBranch('feature%20name'));

      // Client sends percent-encoded %2520 to target the literal branch "feature%20name"
      const res = await request(app)
        .patch('/api/monitoring/repositories/1001/branches/feature%2520name/toggle')
        .send({ isMonitored: true });

      expect(res.status).toBe(200);
      // Express decodes %25 once into '%' -> 'feature%20name'
      // It MUST NOT double-decode into 'feature name'
      expect(getBranchSpy).toHaveBeenCalledWith(1001, 'feature%20name');
      expect(toggleSpy).toHaveBeenCalledWith(1001, 'feature%20name', true);
    });

    it('A6: rejects malformed percent encoding "%E0%A4%A" with 400 INVALID_URI', async () => {
      const res = await request(app)
        .patch('/api/monitoring/repositories/1001/branches/%E0%A4%A/toggle')
        .send({ isMonitored: true });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_URI');
    });

    it('A7: rejects empty or whitespace-only branch name with 400 INVALID_BRANCH_NAME', async () => {
      const res = await request(app)
        .patch('/api/monitoring/repositories/1001/branches/%20%20/toggle')
        .send({ isMonitored: true });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_BRANCH_NAME');
    });

    it('A8: returns 404 BRANCH_NOT_FOUND when branch is unknown in repository', async () => {
      vi.spyOn(repositoryMonitorService, 'findRepository').mockReturnValueOnce(mockRepo);
      vi.spyOn(repositoryMonitorService, 'getBranch').mockReturnValueOnce(null);

      const res = await request(app)
        .patch('/api/monitoring/repositories/1001/branches/feature/unknown-branch/toggle')
        .send({ isMonitored: true });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('BRANCH_NOT_FOUND');
    });

    it('A9: policy endpoint validates exact branch resolution and slashes', async () => {
      vi.spyOn(repositoryMonitorService, 'findRepository').mockReturnValueOnce(mockRepo);
      const getBranchSpy = vi.spyOn(repositoryMonitorService, 'getBranch').mockReturnValueOnce(makeMockBranch('deploypulse/manual-ai-test'));
      const policySpy = vi.spyOn(repositoryMonitorService, 'setBranchAiPolicy').mockReturnValueOnce({
        ...makeMockBranch('deploypulse/manual-ai-test'),
        aiAnalysisPolicy: 'ALL_NEW'
      });

      const res = await request(app)
        .patch('/api/monitoring/repositories/1001/branches/deploypulse/manual-ai-test/policy')
        .send({ policy: 'ALL_NEW' });

      expect(res.status).toBe(200);
      expect(getBranchSpy).toHaveBeenCalledWith(1001, 'deploypulse/manual-ai-test');
      expect(policySpy).toHaveBeenCalledWith(1001, 'deploypulse/manual-ai-test', 'ALL_NEW');
      expect(res.body.branch.aiAnalysisPolicy).toBe('ALL_NEW');
    });

    it('A10: policy endpoint rejects malformed URI with 400 INVALID_URI', async () => {
      const res = await request(app)
        .patch('/api/monitoring/repositories/1001/branches/%E0%A4%A/policy')
        .send({ policy: 'MANUAL_ONLY' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_URI');
    });
  });
});
