import { validateRepoParams, validateRunId } from '../github/github.validation.js';
import { githubJobService, GitHubJobService } from '../github/github.job.service.js';
import { logDownloader, LogDownloader } from './log.downloader.js';
import { logNormalizer, LogNormalizer } from './log.normalizer.js';
import { logRedactor, LogRedactor } from './log.redactor.js';
import { JobNotFailedError, JobMismatchError } from './log.errors.js';
import type { ProcessedJobLog } from './log.types.js';

export class LogProcessor {
  constructor(
    private readonly jobService: GitHubJobService = githubJobService,
    private readonly downloader: LogDownloader = logDownloader,
    private readonly normalizer: LogNormalizer = logNormalizer,
    private readonly redactor: LogRedactor = logRedactor
  ) {}

  /**
   * Complete secure log retrieval and preprocessing pipeline.
   * 1. Validates repository, run, and job relationship.
   * 2. Confirms that the job is in a failed conclusion state.
   * 3. Securely downloads and streams the log up to 10MB limit.
   * 4. Normalizes line endings, ANSI escapes, and control characters.
   * 5. Redacts all sensitive credentials, tokens, keys, and authorization headers.
   * 6. Returns the sanitized log with processing metadata.
   */
  public async processFailedJobLog(
    owner: string,
    repo: string,
    runIdParam: number | string,
    jobIdParam: number | string
  ): Promise<ProcessedJobLog> {
    validateRepoParams(owner, repo);
    const runId = validateRunId(runIdParam);
    const jobId = validateRunId(jobIdParam);

    // Step 1: Validate repository/run/job relationship from GitHub
    const jobsResult = await this.jobService.getWorkflowJobs(owner, repo, runId);
    const targetJob = jobsResult.jobs.find(j => j.id === jobId);

    if (!targetJob) {
      throw new JobMismatchError(jobId, runId);
    }

    // Step 2: Confirm failed job state
    if (targetJob.conclusion !== 'failure') {
      throw new JobNotFailedError(jobId, targetJob.conclusion, targetJob.status);
    }

    // Step 3 & 4: Download log with streaming size bounds and safe redirect tracking
    const downloadResult = await this.downloader.downloadJobLog(owner, repo, jobId);

    // Step 5: Normalize log content (strip ANSI escapes, CRLF -> LF, control chars)
    const normalized = this.normalizer.normalize(downloadResult.content);

    // Step 6: Multi-pattern secret redaction
    const redacted = this.redactor.redact(normalized.content);

    // Step 7: Assemble sanitized processed log result
    const processedSizeBytes = Buffer.byteLength(redacted.sanitizedContent, 'utf8');

    return {
      repoOwner: owner,
      repoName: repo,
      runId,
      jobId,
      jobName: targetJob.name,
      conclusion: targetJob.conclusion,
      sanitizedContent: redacted.sanitizedContent,
      linesCount: normalized.linesCount,
      processedSizeBytes,
      originalSizeBytes: downloadResult.originalSizeBytes,
      isTruncated: downloadResult.isTruncated,
      redactionCount: redacted.redactionCount,
      redactionsByPattern: redacted.redactionsByPattern,
      processedAt: new Date().toISOString()
    };
  }
}

export const logProcessor = new LogProcessor();
