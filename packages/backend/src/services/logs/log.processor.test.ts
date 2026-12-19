import { describe, it, expect, vi } from 'vitest';
import { LogProcessor } from './log.processor.js';
import { JobNotFailedError, JobMismatchError } from './log.errors.js';
import type { GitHubJobService } from '../github/github.job.service.js';
import type { LogDownloader } from './log.downloader.js';
import { LogNormalizer } from './log.normalizer.js';
import { LogRedactor } from './log.redactor.js';

describe('LogProcessor', () => {
  const normalizer = new LogNormalizer();
  const redactor = new LogRedactor();

  it('rejects a job that does not belong to the specified run ID', async () => {
    const mockJobService = {
      getWorkflowJobs: vi.fn().mockResolvedValue({
        totalCount: 1,
        jobs: [
          { id: 999, runId: 100, name: 'other-job', conclusion: 'failure', status: 'completed' }
        ]
      })
    } as unknown as GitHubJobService;

    const processor = new LogProcessor(mockJobService, {} as LogDownloader, normalizer, redactor);

    await expect(
      processor.processFailedJobLog('org', 'repo', 100, 555)
    ).rejects.toThrow(JobMismatchError);
  });

  it('rejects a job that did not fail (conclusion: success)', async () => {
    const mockJobService = {
      getWorkflowJobs: vi.fn().mockResolvedValue({
        totalCount: 1,
        jobs: [
          { id: 101, runId: 50, name: 'build', conclusion: 'success', status: 'completed' }
        ]
      })
    } as unknown as GitHubJobService;

    const processor = new LogProcessor(mockJobService, {} as LogDownloader, normalizer, redactor);

    await expect(
      processor.processFailedJobLog('org', 'repo', 50, 101)
    ).rejects.toThrow(JobNotFailedError);
  });

  it('rejects an in-progress or queued job', async () => {
    const mockJobService = {
      getWorkflowJobs: vi.fn().mockResolvedValue({
        totalCount: 1,
        jobs: [
          { id: 102, runId: 50, name: 'test', conclusion: null, status: 'in_progress' }
        ]
      })
    } as unknown as GitHubJobService;

    const processor = new LogProcessor(mockJobService, {} as LogDownloader, normalizer, redactor);

    await expect(
      processor.processFailedJobLog('org', 'repo', 50, 102)
    ).rejects.toThrow(JobNotFailedError);
  });

  it('executes full pipeline: verifies failed job, downloads, normalizes, and redacts', async () => {
    const fakeToken = 'ghp_' + 'X'.repeat(36);
    const rawLog = `\u001b[31mError:\u001b[39m Test failed\r\nToken exposed: ${fakeToken}\r\nStack trace line 1`;

    const mockJobService = {
      getWorkflowJobs: vi.fn().mockResolvedValue({
        totalCount: 1,
        jobs: [
          { id: 200, runId: 75, name: 'integration-tests', conclusion: 'failure', status: 'completed' }
        ]
      })
    } as unknown as GitHubJobService;

    const mockDownloader = {
      downloadJobLog: vi.fn().mockResolvedValue({
        content: rawLog,
        originalSizeBytes: Buffer.byteLength(rawLog),
        downloadedSizeBytes: Buffer.byteLength(rawLog),
        isTruncated: false
      })
    } as unknown as LogDownloader;

    const processor = new LogProcessor(mockJobService, mockDownloader, normalizer, redactor);
    const result = await processor.processFailedJobLog('actions', 'toolkit', 75, 200);

    expect(result.repoOwner).toBe('actions');
    expect(result.repoName).toBe('toolkit');
    expect(result.jobId).toBe(200);
    expect(result.jobName).toBe('integration-tests');
    expect(result.conclusion).toBe('failure');

    // Verify ANSI codes were normalized
    expect(result.sanitizedContent).not.toContain('\u001b[31m');
    expect(result.sanitizedContent).toContain('Error: Test failed');

    // Verify CRLF was normalized
    expect(result.sanitizedContent).not.toContain('\r\n');

    // Verify secret token was redacted
    expect(result.sanitizedContent).not.toContain(fakeToken);
    expect(result.sanitizedContent).toContain('[REDACTED_GITHUB_TOKEN]');
    expect(result.redactionCount).toBe(1);
    expect(result.redactionsByPattern['GITHUB_TOKEN']).toBe(1);

    expect(result.isTruncated).toBe(false);
    expect(result.linesCount).toBe(3);
  });

  it('rejects an invalid job ID or run ID with validation error', async () => {
    const processor = new LogProcessor({} as GitHubJobService, {} as LogDownloader, normalizer, redactor);
    await expect(
      processor.processFailedJobLog('org', 'repo', 'not-a-number', 123)
    ).rejects.toThrow();

    await expect(
      processor.processFailedJobLog('org', 'repo', 100, -5)
    ).rejects.toThrow();
  });

  it('correctly maps truncation metadata when log exceeds maximum size', async () => {
    const rawLog = 'Line 1\nLine 2';
    const mockJobService = {
      getWorkflowJobs: vi.fn().mockResolvedValue({
        totalCount: 1,
        jobs: [
          { id: 300, runId: 80, name: 'build', conclusion: 'failure', status: 'completed' }
        ]
      })
    } as unknown as GitHubJobService;

    const mockDownloader = {
      downloadJobLog: vi.fn().mockResolvedValue({
        content: rawLog,
        originalSizeBytes: 15 * 1024 * 1024,
        downloadedSizeBytes: 10 * 1024 * 1024,
        isTruncated: true
      })
    } as unknown as LogDownloader;

    const processor = new LogProcessor(mockJobService, mockDownloader, normalizer, redactor);
    const result = await processor.processFailedJobLog('org', 'repo', 80, 300);

    expect(result.isTruncated).toBe(true);
    expect(result.originalSizeBytes).toBe(15 * 1024 * 1024);
    expect(result.processedSizeBytes).toBe(Buffer.byteLength(rawLog, 'utf8'));
  });
});
