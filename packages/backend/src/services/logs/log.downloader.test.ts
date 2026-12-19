import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { LogDownloader } from './log.downloader.js';
import {
  LogNotFoundError,
  UnsafeRedirectError,
  LogDownloadTimeoutError,
  LogDownloadError
} from './log.errors.js';
import { GitHubRateLimitError } from '../github/github.errors.js';

describe('LogDownloader', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('follows 302 redirect to allowed host and downloads log', async () => {
    const fakeLogText = '2026-10-30T10:00:00Z Running test\nError: Test failed';
    const redirectUrl = 'https://pipelines.actions.githubusercontent.com/signed/download/url?sig=abc';

    const mockFetch = vi.fn()
      // Call 1: GitHub API returns 302 with Location
      .mockResolvedValueOnce({
        status: 302,
        ok: false,
        headers: new Headers({
          'location': redirectUrl
        })
      })
      // Call 2: Redirect URL returns 200 with log content
      .mockResolvedValueOnce({
        status: 200,
        ok: true,
        headers: new Headers({
          'content-length': String(Buffer.byteLength(fakeLogText))
        }),
        text: async () => fakeLogText,
        body: null
      });

    global.fetch = mockFetch;

    const downloader = new LogDownloader({ token: 'test-gh-token' });
    const result = await downloader.downloadJobLog('org', 'repo', 12345);

    expect(mockFetch).toHaveBeenCalledTimes(2);

    // Call 1 sent GitHub Authorization header
    const [firstUrl, firstInit] = mockFetch.mock.calls[0];
    expect(firstUrl).toContain('/actions/jobs/12345/logs');
    expect(firstInit.headers['Authorization']).toBe('Bearer test-gh-token');

    // Call 2 MUST NOT forward the GitHub Authorization header to redirect host!
    const [secondUrl, secondInit] = mockFetch.mock.calls[1];
    expect(secondUrl).toBe(redirectUrl);
    expect(secondInit.headers['Authorization']).toBeUndefined();

    expect(result.content).toBe(fakeLogText);
    expect(result.isTruncated).toBe(false);
  });

  it('rejects redirect to unverified external domain', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      status: 302,
      ok: false,
      headers: new Headers({
        'location': 'https://attacker-controlled.site.com/logs'
      })
    });

    const downloader = new LogDownloader();
    await expect(downloader.downloadJobLog('org', 'repo', 12345)).rejects.toThrow(UnsafeRedirectError);
  });

  it('rejects non-https redirect protocol', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      status: 302,
      ok: false,
      headers: new Headers({
        'location': 'http://actions.githubusercontent.com/logs'
      })
    });

    const downloader = new LogDownloader();
    await expect(downloader.downloadJobLog('org', 'repo', 12345)).rejects.toThrow(UnsafeRedirectError);
  });

  it('throws LogNotFoundError on HTTP 404 or 410 (expired logs)', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      status: 404,
      ok: false,
      headers: new Headers()
    });

    const downloader = new LogDownloader();
    await expect(downloader.downloadJobLog('org', 'repo', 12345)).rejects.toThrow(LogNotFoundError);

    global.fetch = vi.fn().mockResolvedValueOnce({
      status: 410,
      ok: false,
      headers: new Headers()
    });
    await expect(downloader.downloadJobLog('org', 'repo', 12345)).rejects.toThrow(LogNotFoundError);
  });

  it('throws GitHubRateLimitError on HTTP 403 with 0 remaining', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      status: 403,
      ok: false,
      headers: new Headers({
        'x-ratelimit-remaining': '0',
        'x-ratelimit-limit': '60',
        'x-ratelimit-reset': '1700000000'
      })
    });

    const downloader = new LogDownloader();
    await expect(downloader.downloadJobLog('org', 'repo', 12345)).rejects.toThrow(GitHubRateLimitError);
  });

  it('throws LogDownloadTimeoutError on abort timeout', async () => {
    global.fetch = vi.fn().mockImplementation(() => {
      const error = new Error('The operation was aborted');
      error.name = 'AbortError';
      return Promise.reject(error);
    });

    const downloader = new LogDownloader({ timeoutMs: 50 });
    await expect(downloader.downloadJobLog('org', 'repo', 12345)).rejects.toThrow(LogDownloadTimeoutError);
  });

  it('throws LogDownloadError on network connectivity break', async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error('ECONNRESET'));

    const downloader = new LogDownloader();
    await expect(downloader.downloadJobLog('org', 'repo', 12345)).rejects.toThrow(LogDownloadError);
  });

  it('enforces max byte limits and truncates oversized log content', async () => {
    const maxBytes = 100;
    const largeLog = 'A'.repeat(500);

    global.fetch = vi.fn()
      .mockResolvedValueOnce({
        status: 302,
        ok: false,
        headers: new Headers({
          'location': 'https://pipelines.actions.githubusercontent.com/logs'
        })
      })
      .mockResolvedValueOnce({
        status: 200,
        ok: true,
        headers: new Headers({
          'content-length': '500'
        }),
        text: async () => largeLog,
        body: null
      });

    const downloader = new LogDownloader({ maxSizeBytes: maxBytes });
    const result = await downloader.downloadJobLog('org', 'repo', 12345);

    expect(result.isTruncated).toBe(true);
    expect(result.downloadedSizeBytes).toBe(maxBytes);
    expect(result.content.length).toBe(maxBytes);
  });

  it('handles missing Content-Length header gracefully', async () => {
    const fakeLogText = 'Log with missing Content-Length header';

    global.fetch = vi.fn()
      .mockResolvedValueOnce({
        status: 302,
        ok: false,
        headers: new Headers({
          'location': 'https://pipelines.actions.githubusercontent.com/logs'
        })
      })
      .mockResolvedValueOnce({
        status: 200,
        ok: true,
        headers: new Headers(), // No content-length header
        text: async () => fakeLogText,
        body: null
      });

    const downloader = new LogDownloader();
    const result = await downloader.downloadJobLog('org', 'repo', 12345);

    expect(result.content).toBe(fakeLogText);
    expect(result.originalSizeBytes).toBe(Buffer.byteLength(fakeLogText));
    expect(result.isTruncated).toBe(false);
  });

  it('handles malformed Content-Length header without failing', async () => {
    const fakeLogText = 'Log with malformed Content-Length header';

    global.fetch = vi.fn()
      .mockResolvedValueOnce({
        status: 302,
        ok: false,
        headers: new Headers({
          'location': 'https://pipelines.actions.githubusercontent.com/logs'
        })
      })
      .mockResolvedValueOnce({
        status: 200,
        ok: true,
        headers: new Headers({
          'content-length': 'not-a-number'
        }),
        text: async () => fakeLogText,
        body: null
      });

    const downloader = new LogDownloader();
    const result = await downloader.downloadJobLog('org', 'repo', 12345);

    expect(result.content).toBe(fakeLogText);
    expect(result.originalSizeBytes).toBe(Buffer.byteLength(fakeLogText));
    expect(result.isTruncated).toBe(false);
  });

  it('stops reading and truncates when stream body exceeds maxSizeBytes', async () => {
    const maxBytes = 20;
    const chunk1 = new TextEncoder().encode('1234567890'); // 10 bytes
    const chunk2 = new TextEncoder().encode('1234567890'); // 10 bytes (total 20)
    const chunk3 = new TextEncoder().encode('1234567890'); // 10 bytes (exceeds 20)

    let readCount = 0;
    const mockReader = {
      read: vi.fn().mockImplementation(async () => {
        readCount++;
        if (readCount === 1) return { done: false, value: chunk1 };
        if (readCount === 2) return { done: false, value: chunk2 };
        if (readCount === 3) return { done: false, value: chunk3 };
        return { done: true, value: undefined };
      }),
      cancel: vi.fn().mockResolvedValue(undefined)
    };

    global.fetch = vi.fn()
      .mockResolvedValueOnce({
        status: 302,
        ok: false,
        headers: new Headers({
          'location': 'https://pipelines.actions.githubusercontent.com/logs'
        })
      })
      .mockResolvedValueOnce({
        status: 200,
        ok: true,
        headers: new Headers({
          'content-length': '30'
        }),
        body: {
          getReader: () => mockReader
        }
      });

    const downloader = new LogDownloader({ maxSizeBytes: maxBytes });
    const result = await downloader.downloadJobLog('org', 'repo', 12345);

    expect(result.isTruncated).toBe(true);
    expect(result.downloadedSizeBytes).toBe(maxBytes);
    expect(mockReader.cancel).toHaveBeenCalled();
  });

  it('throws LogNotFoundError when signed redirect target returns 404 or 410', async () => {
    global.fetch = vi.fn()
      .mockResolvedValueOnce({
        status: 302,
        ok: false,
        headers: new Headers({
          'location': 'https://pipelines.actions.githubusercontent.com/logs'
        })
      })
      .mockResolvedValueOnce({
        status: 404,
        ok: false,
        headers: new Headers()
      });

    const downloader = new LogDownloader();
    await expect(downloader.downloadJobLog('org', 'repo', 12345)).rejects.toThrow(LogNotFoundError);
  });
});
