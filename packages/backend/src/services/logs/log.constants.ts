/**
 * Constants and limits for GitHub Actions job-log retrieval and preprocessing
 */

export const LOG_CONSTANTS = {
  // Maximum allowed downloaded & processed log bytes (10 MB strict limit)
  MAX_LOG_SIZE_BYTES: 10 * 1024 * 1024,

  // Timeout for streaming log downloads (20 seconds)
  DOWNLOAD_TIMEOUT_MS: 20000,

  // Maximum lines retained when truncated log is bounded for diagnostics
  MAX_TAIL_LINES: 5000,

  // GitHub allowed hostnames for signed asset downloads
  ALLOWED_LOG_HOST_SUFFIXES: [
    'github.com',
    'api.github.com',
    'githubusercontent.com',
    'actions.githubusercontent.com',
    'blob.core.windows.net', // Azure storage used by GitHub Actions in certain regions
    'amazonaws.com'          // S3 used by GitHub Actions storage
  ]
} as const;
