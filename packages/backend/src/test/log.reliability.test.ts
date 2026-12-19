import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { LogDownloader } from '../services/logs/log.downloader.js';
import { LogNormalizer } from '../services/logs/log.normalizer.js';
import { LogRedactor } from '../services/logs/log.redactor.js';
import {
  UnsafeRedirectError,
  LogDownloadTimeoutError,
  LogDownloadError,
  LogNotFoundError
} from '../services/logs/log.errors.js';
import { GitHubApiError } from '../services/github/github.errors.js';

describe('Log Processing Reliability Suite (19 Scenarios)', () => {
  let downloader: LogDownloader;
  let normalizer: LogNormalizer;
  let redactor: LogRedactor;

  beforeEach(() => {
    downloader = new LogDownloader();
    normalizer = new LogNormalizer();
    redactor = new LogRedactor();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // Scenario 1: Valid log download
  it('Scenario 1: downloads and streams valid log successfully', async () => {
    const rawContent = '2026-10-30T10:00:00Z Step 1: Starting build\n2026-10-30T10:01:00Z Done.';
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        status: 302,
        headers: new Headers({ location: 'https://actions.githubusercontent.com/logs/signed-1' })
      } as unknown as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-length': String(rawContent.length) }),
        body: new ReadableStream({
          start(controller) {
            controller.enqueue(new TextEncoder().encode(rawContent));
            controller.close();
          }
        })
      } as unknown as Response);

    const result = await downloader.downloadJobLog('octocat', 'hello-world', 12345);
    expect(result.content).toBe(rawContent);
    expect(result.isTruncated).toBe(false);
  });

  // Scenario 2: Empty log
  it('Scenario 2: handles empty log (0 bytes) safely', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        status: 302,
        headers: new Headers({ location: 'https://actions.githubusercontent.com/logs/empty-log' })
      } as unknown as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-length': '0' }),
        body: new ReadableStream({
          start(controller) {
            controller.close();
          }
        })
      } as unknown as Response);

    const result = await downloader.downloadJobLog('octocat', 'hello-world', 12345);
    expect(result.content).toBe('');
    expect(result.isTruncated).toBe(false);
    expect(result.downloadedSizeBytes).toBe(0);

    const normalized = normalizer.normalize(result.content);
    expect(normalized.linesCount).toBe(0);
    expect(normalized.content).toBe('');
  });

  // Scenario 3: Malformed log content
  it('Scenario 3: handles malformed log content (binary garbage and null bytes) cleanly', () => {
    const malformed = 'Starting\x00\x01\x02\x03 corrupted \x1F binary payload \x7F\nNext line';
    const normalized = normalizer.normalize(malformed);
    expect(normalized.content).not.toContain('\x00');
    expect(normalized.content).not.toContain('\x01');
    expect(normalized.content).toContain('Starting');
    expect(normalized.content).toContain('corrupted');
    expect(normalized.content).toContain('Next line');
  });

  // Scenario 4: Invalid content encoding & non-standard Unicode
  it('Scenario 4: handles non-ASCII and Unicode characters safely without throwing', () => {
    const unicodeText = 'Step: 🚀 Deploying to 東京 (Tokyo) cluster — ¥10,000 / €500 / 漢字';
    const normalized = normalizer.normalize(unicodeText);
    expect(normalized.content).toContain('🚀 Deploying to 東京 (Tokyo) cluster');
  });

  // Scenario 5: Log exceeding the 10 MB limit
  it('Scenario 5: enforces 10 MB streaming ceiling and truncates gracefully', async () => {
    const chunkSize = 2 * 1024 * 1024; // 2 MB
    const chunk = new Uint8Array(chunkSize).fill(65); // 'A'

    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        status: 302,
        headers: new Headers({ location: 'https://actions.githubusercontent.com/logs/large-log' })
      } as unknown as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-length': '25000000' }),
        body: new ReadableStream({
          start(controller) {
            // Push 12 MB (6 chunks)
            for (let i = 0; i < 6; i++) {
              controller.enqueue(chunk);
            }
            controller.close();
          }
        })
      } as unknown as Response);

    const result = await downloader.downloadJobLog('octocat', 'hello-world', 12345);
    expect(result.isTruncated).toBe(true);
    expect(result.downloadedSizeBytes).toBeLessThanOrEqual(10 * 1024 * 1024);
  });

  // Scenario 6: Download timeout
  it('Scenario 6: terminates with LogDownloadTimeoutError when request times out', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementationOnce(() => {
      const err = new Error('Timeout');
      err.name = 'AbortError';
      return Promise.reject(err);
    });

    await expect(downloader.downloadJobLog('octocat', 'hello-world', 12345)).rejects.toThrow(
      LogDownloadTimeoutError
    );
  });

  // Scenario 7: Interrupted download
  it('Scenario 7: handles connection interruption during stream consumption', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        status: 302,
        headers: new Headers({ location: 'https://actions.githubusercontent.com/logs/interrupted' })
      } as unknown as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        body: new ReadableStream({
          start(controller) {
            controller.enqueue(new TextEncoder().encode('Line 1\n'));
            controller.error(new Error('Premature socket termination'));
          }
        })
      } as unknown as Response);

    await expect(downloader.downloadJobLog('octocat', 'hello-world', 12345)).rejects.toThrow(
      LogDownloadError
    );
  });

  // Scenario 8: HTTP 403 during log download
  it('Scenario 8: reports HTTP 403 permission denial during download', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      status: 403,
      statusText: 'Forbidden',
      headers: new Headers(),
      text: async () => 'Resource restricted or audit log disabled'
    } as unknown as Response);

    try {
      await downloader.downloadJobLog('octocat', 'hello-world', 12345);
      expect.unreachable('Should have thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(GitHubApiError);
      expect((err as GitHubApiError).statusCode).toBe(403);
    }
  });

  // Scenario 9: HTTP 404 during log download
  it('Scenario 9: maps HTTP 404 to LogNotFoundError when logs have expired', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      status: 404,
      statusText: 'Not Found',
      headers: new Headers(),
      text: async () => 'Not Found'
    } as unknown as Response);

    await expect(downloader.downloadJobLog('octocat', 'hello-world', 12345)).rejects.toThrow(
      LogNotFoundError
    );
  });

  // Scenario 10: Redirect to an untrusted host
  it('Scenario 10: rejects redirect to untrusted host (SSRF guard)', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      status: 302,
      headers: new Headers({ location: 'https://malicious.evil.com/fake-log' })
    } as unknown as Response);

    await expect(downloader.downloadJobLog('octocat', 'hello-world', 12345)).rejects.toThrow(
      UnsafeRedirectError
    );
  });

  // Scenario 11: Redirect containing a temporary signed URL
  it('Scenario 11: ensures temporary signed URLs with SAS tokens are stripped of auth headers and never exposed', async () => {
    const signedUrl = 'https://actions.githubusercontent.com/logs/run?sig=SECRET_SAS_TOKEN_xyz123';
    let redirectHeadersCaptured: Record<string, string> = {};

    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        status: 302,
        headers: new Headers({ location: signedUrl })
      } as unknown as Response)
      .mockImplementationOnce((_url, init) => {
        redirectHeadersCaptured = (init?.headers as Record<string, string>) || {};
        return Promise.resolve({
          ok: true,
          status: 200,
          headers: new Headers(),
          body: new ReadableStream({
            start(controller) {
              controller.enqueue(new TextEncoder().encode('Logged safely'));
              controller.close();
            }
          })
        } as unknown as Response);
      });

    const result = await downloader.downloadJobLog('octocat', 'hello-world', 12345);
    expect(result.content).toBe('Logged safely');
    // Crucial check: Authorization must NOT be present on the redirect request
    expect(redirectHeadersCaptured['Authorization']).toBeUndefined();
  });

  // Scenario 12: Logs containing GitHub tokens
  it('Scenario 12: redacts classic and fine-grained GitHub PATs', () => {
    const log = 'Connecting with ghp_1234567890abcdefghijklmnopqrstuvwxyzAB and github_pat_11AABBCCDDEEFFGGHHIIJJ_1234567890abcdefghijklmnopqrstuvwxyz1234567890abcdefghijklmnopqr';
    const redacted = redactor.redact(log);
    expect(redacted.sanitizedContent).not.toContain('ghp_1234567890');
    expect(redacted.sanitizedContent).not.toContain('github_pat_');
    expect(redacted.sanitizedContent).toContain('[REDACTED_GITHUB_TOKEN]');
    expect(redacted.redactionCount).toBeGreaterThanOrEqual(2);
  });

  // Scenario 13: Logs containing AWS credentials
  it('Scenario 13: redacts AWS Access Key IDs and Secret Keys', () => {
    const log = 'export AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE\nexport AWS_SECRET_ACCESS_KEY="wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY"';
    const redacted = redactor.redact(log);
    expect(redacted.sanitizedContent).not.toContain('AKIAIOSFODNN7EXAMPLE');
    expect(redacted.sanitizedContent).not.toContain('wJalrXUtnFEMI');
    expect(redacted.sanitizedContent).toContain('[REDACTED_AWS_KEY]');
    expect(redacted.sanitizedContent).toContain('[REDACTED_AWS_SECRET_KEY]');
  });

  // Scenario 14: Logs containing database connection strings
  it('Scenario 14: redacts passwords in database connection strings (postgres, mongodb, redis)', () => {
    const log = 'DATABASE_URL=postgres://app_user:SuperSecretPassword123@db.internal:5432/production\nREDIS_URL=redis://:RedisAuthPass99@cache:6379/0';
    const redacted = redactor.redact(log);
    expect(redacted.sanitizedContent).not.toContain('SuperSecretPassword123');
    expect(redacted.sanitizedContent).not.toContain('RedisAuthPass99');
    expect(redacted.sanitizedContent).toContain('[REDACTED_DB_PASSWORD]');
  });

  // Scenario 15: Logs containing bearer tokens
  it('Scenario 15: redacts Bearer tokens in HTTP headers and environment vars', () => {
    const log = 'curl -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.e30.fake_signature" https://api.internal';
    const redacted = redactor.redact(log);
    expect(redacted.sanitizedContent).not.toContain('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9');
    expect(redacted.sanitizedContent).toContain('[REDACTED_BEARER_TOKEN]');
  });

  // Scenario 16: Logs containing private-key material
  it('Scenario 16: redacts full RSA/EC/OpenSSH private key blocks', () => {
    const log = `Deploy key setup:
-----BEGIN RSA PRIVATE KEY-----
MIIEowIBAAKCAQEA0Y1+examplePrivateDataKeyContentHereWhichMustBeRedacted
AndNotExposedInAnyAnalysisOrErrorOutputAtAll
-----END RSA PRIVATE KEY-----
Key loaded.`;
    const redacted = redactor.redact(log);
    expect(redacted.sanitizedContent).not.toContain('MIIEowIBAAKCAQEA');
    expect(redacted.sanitizedContent).toContain('[REDACTED_PRIVATE_KEY]');
    expect(redacted.sanitizedContent).toContain('Key loaded.');
  });

  // Scenario 17: Logs containing password and API key patterns
  it('Scenario 17: redacts generic password assignments and API keys', () => {
    const log = 'export NPM_TOKEN="npm_99887766554433221100"\npassword="AdminMasterPassword!"\nclient_secret="sec_abcdef1234567890"';
    const redacted = redactor.redact(log);
    expect(redacted.sanitizedContent).not.toContain('npm_99887766554433221100');
    expect(redacted.sanitizedContent).not.toContain('AdminMasterPassword!');
    expect(redacted.sanitizedContent).not.toContain('sec_abcdef1234567890');
    expect(redacted.sanitizedContent).toContain('[REDACTED_SECRET]');
    expect(redacted.sanitizedContent).toContain('[REDACTED_PASSWORD]');
  });

  // Scenario 18: Logs containing ANSI escape sequences
  it('Scenario 18: strips ANSI color sequences and cursor control codes', () => {
    const log = '\u001b[31m[ERROR]\u001b[0m \u001b[1;33mTypeScript build failed\u001b[0m in \u001b[4msrc/index.ts\u001b[24m';
    const normalized = normalizer.normalize(log);
    expect(normalized.content).toBe('[ERROR] TypeScript build failed in src/index.ts');
  });

  // Scenario 19: Logs containing Windows and Unix line endings
  it('Scenario 19: normalizes mixed CRLF (\\r\\n), CR (\\r), and LF (\\n) line endings to standard LF', () => {
    const mixedLog = 'Line 1\r\nLine 2\rLine 3\nLine 4';
    const normalized = normalizer.normalize(mixedLog);
    expect(normalized.content).toBe('Line 1\nLine 2\nLine 3\nLine 4');
    expect(normalized.linesCount).toBe(4);
    expect(normalized.content).not.toContain('\r');
  });
});
