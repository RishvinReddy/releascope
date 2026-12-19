import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { initDatabase, closeDatabase, getDatabase } from '../database/database.js';
import { AnalysisRepository } from '../database/repositories/analysis.repository.js';
import { AnalysisPersistenceService } from '../services/analysis/analysis.persistence.service.js';
import { LogRedactor } from '../services/logs/log.redactor.js';
import { GitHubClient } from '../services/github/github.client.js';
import { LogDownloader } from '../services/logs/log.downloader.js';
import type { AnalysisResult } from '@deploypulse/shared';

describe('Security Regression Test Suite', () => {
  const SECRET_TOKEN = 'ghp_super_secret_pat_99887766554433221100';
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    initDatabase(':memory:');
    app = createApp();
  });

  afterEach(() => {
    closeDatabase();
    vi.restoreAllMocks();
  });

  it('Security 1: GitHub authorization tokens are never exposed in error responses or envelopes', async () => {
    const client = new GitHubClient({ token: SECRET_TOKEN });
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: false,
      status: 401,
      statusText: 'Unauthorized',
      headers: new Headers(),
      json: async () => ({ message: 'Bad credentials' })
    } as unknown as Response);

    try {
      await client.get('/user');
      expect.unreachable('Should fail');
    } catch (err) {
      const serialized = JSON.stringify(err);
      expect(serialized).not.toContain(SECRET_TOKEN);
    }
  });

  it('Security 2: raw job logs are NEVER persisted into SQLite database', () => {
    const repo = new AnalysisRepository();
    const service = new AnalysisPersistenceService(repo);

    const sampleAnalysis: AnalysisResult = {
      id: 'an_sec_test',
      repoOwner: 'octocat',
      repoName: 'hello-world',
      runId: 101,
      jobId: 201,
      workflowName: 'ci',
      branch: 'main',
      commitSha: 'sha',
      jobName: 'test',
      failureCategory: 'DEPENDENCY_ERROR',
      categoryDisplayName: 'Dependency',
      severity: 'HIGH',
      matchStrength: 'HIGH',
      summary: 'Sanitized summary',
      evidence: [
        {
          lineNumber: 10,
          content: 'npm ERR! code ERESOLVE [REDACTED_SECRET]',
          matchedPattern: 'npm ERESOLVE',
          contribution: 'DIRECT'
        }
      ],
      recommendations: ['Investigate package lock'],
      createdAt: new Date().toISOString(),
      isLogTruncated: false,
      htmlUrl: 'https://github.com'
    };

    service.saveAnalysis(sampleAnalysis);

    const db = getDatabase();
    const tableColumns = db.prepare("PRAGMA table_info('analyses')").all() as { name: string }[];
    const columnNames = tableColumns.map(c => c.name);

    // Assert that no "raw_log", "log_content", or "full_log" columns exist
    expect(columnNames).not.toContain('raw_log');
    expect(columnNames).not.toContain('raw_logs');
    expect(columnNames).not.toContain('log_content');
    expect(columnNames).not.toContain('full_log');
  });

  it('Security 3: signed temporary SAS/S3 URLs are never stored in SQLite', () => {
    const db = getDatabase();
    const tableColumns = db.prepare("PRAGMA table_info('analyses')").all() as { name: string }[];
    const columnNames = tableColumns.map(c => c.name);

    expect(columnNames).not.toContain('signed_url');
    expect(columnNames).not.toContain('download_url');
    expect(columnNames).not.toContain('sas_token');
  });

  it('Security 4: evidence snippets stored in SQLite must be sanitized and free of raw credentials', () => {
    const redactor = new LogRedactor();
    const dirtyLine = 'Connecting to postgres://admin:SuperSecretPass999@db:5432/main with ghp_1234567890abcdefghijklmnopqrstuvwxyzAB';
    const redacted = redactor.redact(dirtyLine);

    expect(redacted.sanitizedContent).not.toContain('SuperSecretPass999');
    expect(redacted.sanitizedContent).not.toContain('ghp_1234567890');
    expect(redacted.sanitizedContent).toContain('[REDACTED_DB_PASSWORD]');
    expect(redacted.sanitizedContent).toContain('[REDACTED_GITHUB_TOKEN]');
  });

  it('Security 5: parameterized queries safely resist SQL injection in all repository methods', () => {
    const repo = new AnalysisRepository();
    const attackPayload = "octocat' OR 1=1; DROP TABLE analyses; --";

    const byRepo = repo.findByRepoRunJob(attackPayload, 'hello-world', 1, 1);
    expect(byRepo).toBeNull();

    const byId = repo.findById("an_id' OR '1'='1");
    expect(byId).toBeNull();

    // Verify database table remains intact
    const countCheck = repo.findMany({});
    expect(countCheck.totalCount).toBe(0);
  });

  it('Security 6: API error responses never include stack traces in production or test environments', async () => {
    const res = await request(app).get('/api/analyses/invalid!id');
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
    expect(res.body.error.stack).toBeUndefined();
    expect(res.body.error.trace).toBeUndefined();
  });

  it('Security 7: GitHubClient refuses arbitrary outbound protocol destinations (SSRF prevention)', async () => {
    const client = new GitHubClient();
    await expect(client.get('http://169.254.169.254/metadata')).rejects.toThrow(
      'Arbitrary outbound URLs are not permitted'
    );
    await expect(client.get('https://evil.internal.corp/steal')).rejects.toThrow(
      'Arbitrary outbound URLs are not permitted'
    );
  });

  it('Security 8: LogDownloader strips GitHub Authorization headers when following 302 redirects', async () => {
    const downloader = new LogDownloader({ token: SECRET_TOKEN });
    let capturedHeaders: Record<string, string> = {};

    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        status: 302,
        headers: new Headers({ location: 'https://actions.githubusercontent.com/logs/signed-1' })
      } as unknown as Response)
      .mockImplementationOnce((_url, init) => {
        capturedHeaders = (init?.headers as Record<string, string>) || {};
        return Promise.resolve({
          ok: true,
          status: 200,
          headers: new Headers(),
          body: new ReadableStream({
            start(controller) {
              controller.enqueue(new TextEncoder().encode('log chunk'));
              controller.close();
            }
          })
        } as unknown as Response);
      });

    await downloader.downloadJobLog('octocat', 'hello-world', 12345);
    expect(capturedHeaders['Authorization']).toBeUndefined();
  });

  it('Security 9: input validation enforces regex boundaries on route parameters', async () => {
    const invalidOwnerRes = await request(app).get('/api/repos/owner;DROP TABLE/repo');
    expect(invalidOwnerRes.status).toBe(400);

    const invalidRunRes = await request(app).get('/api/repos/owner/repo/runs/-100/jobs');
    expect(invalidRunRes.status).toBe(400);
  });
});
