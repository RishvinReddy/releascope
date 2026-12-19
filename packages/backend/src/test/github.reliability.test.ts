import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { GitHubClient } from '../services/github/github.client.js';
import {
  GitHubApiError,
  GitHubNotFoundError,
  GitHubRateLimitError,
  GitHubAuthError,
  GitHubTimeoutError,
  GitHubNetworkError
} from '../services/github/github.errors.js';

describe('GitHub API Client Reliability & Hardening Suite', () => {
  const SECRET_TOKEN = 'ghp_super_secret_production_token_1234567890';
  let client: GitHubClient;

  beforeEach(() => {
    client = new GitHubClient({ token: SECRET_TOKEN, timeoutMs: 1500 });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('HTTP 200: processes valid JSON response and extracts rate limit headers correctly', async () => {
    const mockHeaders = new Headers({
      'x-ratelimit-limit': '5000',
      'x-ratelimit-remaining': '4999',
      'x-ratelimit-reset': '1700000000',
      'x-ratelimit-used': '1',
      'content-type': 'application/json'
    });

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: mockHeaders,
      json: async () => ({ id: 12345, name: 'deploypulse' })
    } as unknown as Response);

    const result = await client.get<{ id: number; name: string }>('/repos/octocat/deploypulse');
    expect(result.status).toBe(200);
    expect(result.data.name).toBe('deploypulse');
    expect(result.rateLimit.limit).toBe(5000);
    expect(result.rateLimit.remaining).toBe(4999);
    expect(result.rateLimit.reset).toBe(1700000000);
  });

  it('HTTP 400: handles bad request response cleanly', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: false,
      status: 400,
      statusText: 'Bad Request',
      headers: new Headers(),
      json: async () => ({ message: 'Problems parsing JSON' })
    } as unknown as Response);

    await expect(client.get('/repos/octocat/hello')).rejects.toThrow(GitHubApiError);
  });

  it('HTTP 401: handles authentication failure without leaking token in error message', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: false,
      status: 401,
      statusText: 'Unauthorized',
      headers: new Headers(),
      json: async () => ({ message: 'Bad credentials' })
    } as unknown as Response);

    await expect(client.get('/user')).rejects.toThrow(GitHubAuthError);
    try {
      await client.get('/user');
    } catch (err) {
      const msg = (err as Error).message;
      expect(msg).not.toContain(SECRET_TOKEN);
    }
  });

  it('HTTP 403: detects rate limit exceeded and throws GitHubRateLimitError with reset timestamp', async () => {
    const mockHeaders = new Headers({
      'x-ratelimit-limit': '60',
      'x-ratelimit-remaining': '0',
      'x-ratelimit-reset': '1700005000'
    });

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: false,
      status: 403,
      statusText: 'Forbidden',
      headers: mockHeaders,
      json: async () => ({ message: 'API rate limit exceeded for IP' })
    } as unknown as Response);

    await expect(client.get('/repos/octocat/hello')).rejects.toThrow(GitHubRateLimitError);
  });

  it('HTTP 403: handles repository access forbidden (permissions) without crashing', async () => {
    const mockHeaders = new Headers({
      'x-ratelimit-limit': '5000',
      'x-ratelimit-remaining': '4990',
      'x-ratelimit-reset': '1700005000'
    });

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: false,
      status: 403,
      statusText: 'Forbidden',
      headers: mockHeaders,
      json: async () => ({ message: 'Must have admin rights to Repository.' })
    } as unknown as Response);

    try {
      await client.get('/repos/private-org/secret-repo');
      expect.unreachable('Should have thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(GitHubApiError);
      expect((err as GitHubApiError).statusCode).toBe(403);
      expect((err as Error).message).toContain('Must have admin rights');
    }
  });

  it('HTTP 404: reports resource not found via GitHubNotFoundError', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: false,
      status: 404,
      statusText: 'Not Found',
      headers: new Headers(),
      json: async () => ({ message: 'Not Found' })
    } as unknown as Response);

    await expect(client.get('/repos/unknown-org/unknown-repo')).rejects.toThrow(GitHubNotFoundError);
  });

  it('HTTP 429: handles explicit rate limit code with reset time', async () => {
    const mockHeaders = new Headers({
      'x-ratelimit-limit': '60',
      'x-ratelimit-remaining': '0',
      'x-ratelimit-reset': '1700009999'
    });

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: false,
      status: 429,
      statusText: 'Too Many Requests',
      headers: mockHeaders,
      json: async () => ({ message: 'Too Many Requests' })
    } as unknown as Response);

    await expect(client.get('/repos/octocat/hello')).rejects.toThrow(GitHubRateLimitError);
  });

  it('HTTP 500 & 502 & 503: handles upstream GitHub server failures gracefully', async () => {
    for (const status of [500, 502, 503]) {
      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
        ok: false,
        status,
        statusText: `Upstream error ${status}`,
        headers: new Headers(),
        json: async () => ({ message: `GitHub server error ${status}` })
      } as unknown as Response);

      await expect(client.get('/repos/octocat/hello')).rejects.toThrow(GitHubApiError);
    }
  });

  it('Network Timeout: maps AbortError to GitHubTimeoutError', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementationOnce(() => {
      const err = new Error('The operation was aborted');
      err.name = 'AbortError';
      return Promise.reject(err);
    });

    await expect(client.get('/repos/octocat/hello', {}, { timeoutMs: 100 })).rejects.toThrow(GitHubTimeoutError);
  });

  it('Connection Failure: maps fetch network failure to GitHubNetworkError', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('Failed to fetch (DNS ENOTFOUND)'));

    await expect(client.get('/repos/octocat/hello')).rejects.toThrow(GitHubNetworkError);
  });

  it('Malformed JSON: safely rejects corrupted payload with GITHUB_MALFORMED_RESPONSE', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers(),
      json: async () => {
        throw new SyntaxError('Unexpected token < in JSON at position 0');
      }
    } as unknown as Response);

    try {
      await client.get('/repos/octocat/hello');
      expect.unreachable('Should have thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(GitHubApiError);
      expect((err as GitHubApiError).code).toBe('GITHUB_MALFORMED_RESPONSE');
      expect((err as GitHubApiError).statusCode).toBe(502);
    }
  });

  it('SSRF Prevention: blocks arbitrary external URLs starting with http:// or https://', async () => {
    await expect(client.get('http://169.254.169.254/latest/meta-data')).rejects.toThrow(GitHubApiError);
    await expect(client.get('https://evil.attacker.com/steal-token')).rejects.toThrow(
      'Arbitrary outbound URLs are not permitted'
    );
  });

  it('Auth Header Security: attaches token strictly to api.github.com request', async () => {
    let capturedHeaders: Record<string, string> = {};

    vi.spyOn(globalThis, 'fetch').mockImplementationOnce((_url, init) => {
      capturedHeaders = (init?.headers as Record<string, string>) || {};
      return Promise.resolve({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: async () => ({ ok: true })
      } as unknown as Response);
    });

    await client.get('/repos/octocat/hello');
    expect(capturedHeaders['Authorization']).toBe(`Bearer ${SECRET_TOKEN}`);
    expect(capturedHeaders['User-Agent']).toBe('DeployPulse-Server/1.0');
    expect(capturedHeaders['X-GitHub-Api-Version']).toBe('2022-11-28');
  });
});
