import { AppError } from '../../middleware/errorHandler.js';

export class LogProcessingError extends AppError {
  constructor(message: string, statusCode = 500, code = 'LOG_PROCESSING_ERROR', details?: unknown) {
    super(message, statusCode, code, details);
    this.name = 'LogProcessingError';
  }
}

export class JobNotFailedError extends LogProcessingError {
  constructor(jobId: number, conclusion: string | null, status: string) {
    super(
      `Job #${jobId} is not in a failed state (conclusion: '${conclusion || 'null'}', status: '${status}'). DeployPulse log analysis is strictly reserved for failed jobs.`,
      400,
      'JOB_NOT_FAILED',
      { jobId, conclusion, status }
    );
    this.name = 'JobNotFailedError';
  }
}

export class JobMismatchError extends LogProcessingError {
  constructor(jobId: number, runId: number) {
    super(
      `Job #${jobId} does not belong to workflow run #${runId}.`,
      400,
      'JOB_RUN_MISMATCH',
      { jobId, runId }
    );
    this.name = 'JobMismatchError';
  }
}

export class LogNotFoundError extends LogProcessingError {
  constructor(jobId: number) {
    super(
      `Logs for job #${jobId} were not found or have expired on GitHub (retention period exceeded).`,
      404,
      'LOG_NOT_FOUND',
      { jobId }
    );
    this.name = 'LogNotFoundError';
  }
}

export class UnsafeRedirectError extends LogProcessingError {
  constructor(hostname: string) {
    super(
      `Refused to follow redirect to unverified host '${hostname}'.`,
      502,
      'UNSAFE_REDIRECT',
      { hostname }
    );
    this.name = 'UnsafeRedirectError';
  }
}

export class LogDownloadTimeoutError extends LogProcessingError {
  constructor(timeoutMs: number) {
    super(
      `Log download timed out after ${timeoutMs}ms.`,
      504,
      'LOG_DOWNLOAD_TIMEOUT',
      { timeoutMs }
    );
    this.name = 'LogDownloadTimeoutError';
  }
}

export class LogDownloadError extends LogProcessingError {
  constructor(message: string, statusCode = 502, details?: unknown) {
    super(message, statusCode, 'LOG_DOWNLOAD_ERROR', details);
    this.name = 'LogDownloadError';
  }
}
