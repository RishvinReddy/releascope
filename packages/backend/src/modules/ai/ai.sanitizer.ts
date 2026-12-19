import { config } from '../../config.js';
import type { ChangedFileDetail } from '@deploypulse/shared';

export interface SanitizedDiffResult {
  files: Array<{
    filename: string;
    status: string;
    additions: number;
    deletions: number;
    patch: string;
    isTruncated?: boolean;
  }>;
  totalFilesIncluded: number;
  totalFilesOmitted: number;
  totalBytes: number;
  isTruncated: boolean;
  truncationReason?: string;
  redactedTokensCount: number;
}

// Patterns that identify secrets and credentials
const SECRET_PATTERNS: Array<{ regex: RegExp; replacement: string }> = [
  // GitHub Personal Access Tokens (classic & fine-grained)
  { regex: /ghp_[A-Za-z0-9_]{36,255}/g, replacement: '[REDACTED_GITHUB_PAT]' },
  { regex: /github_pat_[A-Za-z0-9_]{22,255}/g, replacement: '[REDACTED_GITHUB_FINE_GRAINED_PAT]' },
  { regex: /gho_[A-Za-z0-9_]{36,255}/g, replacement: '[REDACTED_GITHUB_OAUTH]' },
  { regex: /ghs_[A-Za-z0-9_]{36,255}/g, replacement: '[REDACTED_GITHUB_SERVER_TOKEN]' },
  // AWS Access Key ID
  { regex: /(?:AKIA|ABIA|ACCA|ASIA)[0-9A-Z]{16}/g, replacement: '[REDACTED_AWS_ACCESS_KEY]' },
  // AWS Secret Access Key (lookahead matching in common config formats)
  { regex: /(?:aws_secret_access_key|aws_secret_key)\s*[:=]\s*['"]?([A-Za-z0-9/+=]{40})['"]?/gi, replacement: 'aws_secret_access_key = [REDACTED_AWS_SECRET]' },
  // Private Keys
  { regex: /-----BEGIN\s+(?:RSA\s+)?PRIVATE\s+KEY-----[\s\S]*?-----END\s+(?:RSA\s+)?PRIVATE\s+KEY-----/g, replacement: '[REDACTED_PRIVATE_KEY]' },
  // Slack Tokens
  { regex: /xox[baprs]-[0-9A-Za-z]{10,48}/g, replacement: '[REDACTED_SLACK_TOKEN]' },
  // Generic Bearer Tokens
  { regex: /Bearer\s+[A-Za-z0-9\-._~+/]+=*/g, replacement: 'Bearer [REDACTED_AUTH_TOKEN]' },
  // Generic password assignments
  { regex: /(password|passwd|secret|api_key|apikey)\s*[:=]\s*['"][^'"]{8,}['"]/gi, replacement: '$1 = "[REDACTED_SECRET]"' }
];

// File patterns to deprioritize or skip when diffs are large
const LOW_SIGNAL_PATTERNS = [
  /package-lock\.json$/i,
  /pnpm-lock\.yaml$/i,
  /yarn\.lock$/i,
  /\.min\.(js|css)$/i,
  /\.map$/i,
  /\.bundle\./i,
  /\.(png|jpe?g|gif|webp|ico|svg|pdf|zip|tar|gz)$/i
];

export class AiSanitizer {
  private readonly maxDiffBytes: number;
  private readonly maxFiles: number;

  constructor(options?: { maxDiffBytes?: number; maxFiles?: number }) {
    this.maxDiffBytes = options?.maxDiffBytes || config.aiAnalysisMaxDiffBytes || 100000;
    this.maxFiles = options?.maxFiles || config.aiAnalysisMaxFiles || 25;
  }

  /**
   * Redact sensitive tokens and passwords from any text
   */
  public redactSecrets(input: string): { sanitized: string; count: number } {
    let sanitized = input;
    let count = 0;

    for (const pattern of SECRET_PATTERNS) {
      const matches = sanitized.match(pattern.regex);
      if (matches) {
        count += matches.length;
        sanitized = sanitized.replace(pattern.regex, pattern.replacement);
      }
    }

    return { sanitized, count };
  }

  /**
   * Sanitize text against prompt injection delimiters
   */
  public neutralizePromptInjection(input: string): string {
    // Strip control instructions attempting to escape markdown or JSON
    return input
      .replace(/<\/?system>/gi, '')
      .replace(/<\/?assistant>/gi, '')
      .replace(/<\/?user>/gi, '')
      .replace(/```\s*(?:system|assistant)/gi, '```text');
  }

  /**
   * Sanitize, filter, and boundedly truncate commit changed files and patches
   */
  public sanitizeCommitDiff(rawFiles: ChangedFileDetail[]): SanitizedDiffResult {
    let totalRedactions = 0;

    // 1. Separate into high-priority and low-priority files
    const highPriority: ChangedFileDetail[] = [];
    const lowPriority: ChangedFileDetail[] = [];

    for (const file of rawFiles) {
      const isLowSignal = LOW_SIGNAL_PATTERNS.some((p) => p.test(file.filename));
      if (isLowSignal) {
        lowPriority.push(file);
      } else {
        highPriority.push(file);
      }
    }

    // Ordered list: high-priority source code first
    const orderedCandidates = [...highPriority, ...lowPriority];

    const sanitizedFiles: SanitizedDiffResult['files'] = [];
    let currentBytes = 0;
    let totalFilesOmitted = 0;
    let isTruncated = false;
    let truncationReason: string | undefined;

    for (let i = 0; i < orderedCandidates.length; i++) {
      if (sanitizedFiles.length >= this.maxFiles) {
        totalFilesOmitted = orderedCandidates.length - i;
        isTruncated = true;
        truncationReason = `Truncated to ${this.maxFiles} files to maintain context boundary`;
        break;
      }

      const candidate = orderedCandidates[i];
      let rawPatch = candidate.patch || '';

      // Redact secrets
      const { sanitized: redactedPatch, count } = this.redactSecrets(rawPatch);
      totalRedactions += count;

      // Clean prompt injection sequences
      const cleanPatch = this.neutralizePromptInjection(redactedPatch);

      // Check patch length vs remaining budget
      const remainingBytes = this.maxDiffBytes - currentBytes;
      let finalPatch = cleanPatch;
      let fileTruncated = false;

      if (cleanPatch.length > remainingBytes) {
        finalPatch = cleanPatch.slice(0, Math.max(0, remainingBytes)) + '\n\n... [File patch truncated due to size limit] ...';
        fileTruncated = true;
        isTruncated = true;
        truncationReason = `Total diff exceeded budget of ${this.maxDiffBytes} bytes`;
      }

      currentBytes += finalPatch.length;

      sanitizedFiles.push({
        filename: candidate.filename,
        status: candidate.status,
        additions: candidate.additions,
        deletions: candidate.deletions,
        patch: finalPatch,
        isTruncated: fileTruncated
      });

      if (currentBytes >= this.maxDiffBytes) {
        totalFilesOmitted = orderedCandidates.length - (i + 1);
        break;
      }
    }

    return {
      files: sanitizedFiles,
      totalFilesIncluded: sanitizedFiles.length,
      totalFilesOmitted,
      totalBytes: currentBytes,
      isTruncated,
      truncationReason,
      redactedTokensCount: totalRedactions
    };
  }
}

export const aiSanitizer = new AiSanitizer();

