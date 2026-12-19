/**
 * Data contracts and structures for job-log retrieval, normalization, and redaction
 */

export interface LogDownloadResult {
  content: string;
  originalSizeBytes: number | null;
  downloadedSizeBytes: number;
  isTruncated: boolean;
}

export interface NormalizedLogResult {
  content: string;
  linesCount: number;
}

export interface RedactionResult {
  sanitizedContent: string;
  redactionCount: number;
  redactionsByPattern: Record<string, number>;
}

export interface ProcessedJobLog {
  repoOwner: string;
  repoName: string;
  runId: number;
  jobId: number;
  jobName: string;
  conclusion: string;
  sanitizedContent: string;
  linesCount: number;
  processedSizeBytes: number;
  originalSizeBytes: number | null;
  isTruncated: boolean;
  redactionCount: number;
  redactionsByPattern: Record<string, number>;
  processedAt: string;
}
