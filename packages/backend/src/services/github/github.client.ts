import { githubTokenVaultService } from './github-token-vault.service.js';
import type {
  GitHubClientResponse,
  GitHubTreeResponse,
  GitHubBlobResponse,
  GitHubBranchSummary,
  GitHubRawRepository
} from './github.types.js';
import {
  GitHubApiError,
  GitHubNotFoundError,
  GitHubRateLimitError,
  GitHubAuthError,
  GitHubTimeoutError,
  GitHubNetworkError
} from './github.errors.js';

export class GitHubClient {
  private readonly baseUrl = 'https://api.github.com';
  private readonly defaultTimeoutMs: number;
  private readonly token?: string;

  constructor(options?: { timeoutMs?: number; token?: string }) {
    this.defaultTimeoutMs = options?.timeoutMs ?? 10000;
    this.token = options?.token;
  }

  public getToken(): string | undefined {
    return this.token ?? githubTokenVaultService.getActivePlaintextToken();
  }

  /**
   * Safe GET request strictly bounded to api.github.com
   */
  public async get<T>(
    endpointPath: string,
    queryParams?: Record<string, string | number | boolean | undefined>,
    options?: { timeoutMs?: number; headers?: Record<string, string>; overrideToken?: string; _failoverTried?: boolean }
  ): Promise<GitHubClientResponse<T>> {
    // Prevent SSRF / arbitrary outbound destinations
    if (endpointPath.startsWith('http://') || endpointPath.startsWith('https://')) {
      throw new GitHubApiError('Arbitrary outbound URLs are not permitted. Use relative GitHub API paths.');
    }

    const cleanPath = endpointPath.startsWith('/') ? endpointPath : `/${endpointPath}`;
    const url = new URL(`${this.baseUrl}${cleanPath}`);

    if (queryParams) {
      for (const [key, val] of Object.entries(queryParams)) {
        if (val !== undefined && val !== null) {
          url.searchParams.append(key, String(val));
        }
      }
    }

    const headers: Record<string, string> = {
      'Accept': 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'DeployPulse-Server/1.0'
    };

    const activeToken = options?.overrideToken ?? this.getToken();
    if (activeToken) {
      headers['Authorization'] = `Bearer ${activeToken}`;
    }

    if (options?.headers) {
      Object.assign(headers, options.headers);
    }

    const timeoutMs = options?.timeoutMs ?? this.defaultTimeoutMs;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url.toString(), {
        method: 'GET',
        headers,
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      // Extract rate limit metadata from headers
      const rateLimitLimit = parseInt(response.headers.get('x-ratelimit-limit') || '60', 10);
      const rateLimitRemaining = parseInt(response.headers.get('x-ratelimit-remaining') || '0', 10);
      const rateLimitReset = parseInt(response.headers.get('x-ratelimit-reset') || '0', 10);
      const rateLimitUsed = parseInt(response.headers.get('x-ratelimit-used') || '0', 10);
      const responseEtag = response.headers.get('etag');

      const rateLimit = {
        limit: rateLimitLimit,
        remaining: rateLimitRemaining,
        reset: rateLimitReset,
        used: rateLimitUsed
      };

      // 304 Not Modified: Conditional request matched, zero quota consumed
      if (response.status === 304) {
        return {
          data: null as unknown as T,
          rateLimit,
          status: 304,
          notModified: true,
          etag: responseEtag
        };
      }

      if (!response.ok) {
        let errorBody: { message?: string; documentation_url?: string } = {};
        try {
          errorBody = (await response.json()) as typeof errorBody;
        } catch {
          // If response is not JSON
        }

        const msg = errorBody.message || response.statusText || 'GitHub API request failed';

        if (response.status === 404) {
          throw new GitHubNotFoundError('GitHub resource', cleanPath);
        }

        if (
          response.status === 429 ||
          (response.status === 403 && (rateLimitRemaining === 0 || msg.toLowerCase().includes('rate limit')))
        ) {
          if (!this.token && !options?._failoverTried) {
            const fallback = githubTokenVaultService
              .getEnabledPoolTokens()
              .find((entry) => entry.token !== activeToken);
            if (fallback) {
              return this.get<T>(endpointPath, queryParams, {
                ...options,
                overrideToken: fallback.token,
                _failoverTried: true
              });
            }
          }
          throw new GitHubRateLimitError(rateLimitReset, rateLimitLimit);
        }

        if (response.status === 401) {
          if (!this.token && !options?._failoverTried) {
            const fallback = githubTokenVaultService
              .getEnabledPoolTokens()
              .find((entry) => entry.token !== activeToken);
            if (fallback) {
              return this.get<T>(endpointPath, queryParams, {
                ...options,
                overrideToken: fallback.token,
                _failoverTried: true
              });
            }
          }
          throw new GitHubAuthError(msg);
        }

        throw new GitHubApiError(msg, response.status, 'GITHUB_UPSTREAM_ERROR', {
          status: response.status,
          path: cleanPath
        });
      }

      let data: T;
      try {
        data = (await response.json()) as T;
      } catch (jsonErr) {
        throw new GitHubApiError('Malformed JSON received from GitHub API.', 502, 'GITHUB_MALFORMED_RESPONSE');
      }

      return {
        data,
        rateLimit,
        status: response.status,
        etag: responseEtag,
        notModified: false
      };
    } catch (err: unknown) {
      clearTimeout(timeoutId);

      if (err instanceof GitHubApiError) {
        throw err;
      }

      if (err instanceof Error) {
        if (err.name === 'AbortError') {
          throw new GitHubTimeoutError(timeoutMs);
        }
        throw new GitHubNetworkError(err.message);
      }

      throw new GitHubNetworkError('An unknown network error occurred.');
    }
  }

  /**
   * Fetch authenticated user repositories (or public repositories if unauthenticated)
   */
  public async getUserRepositories(perPage = 100): Promise<GitHubClientResponse<GitHubRawRepository[]>> {
    return this.get<GitHubRawRepository[]>('/user/repos', {
      per_page: perPage,
      sort: 'updated',
      direction: 'desc'
    });
  }

  /**
   * Fetch repository branches
   */
  public async getBranches(owner: string, repo: string, perPage = 100): Promise<GitHubClientResponse<GitHubBranchSummary[]>> {
    return this.get<GitHubBranchSummary[]>(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/branches`, {
      per_page: perPage
    });
  }

  /**
   * Fetch recursive or top-level Git Tree for a commit or tree SHA
   */
  public async getTree(
    owner: string,
    repo: string,
    treeSha: string,
    recursive = true
  ): Promise<GitHubClientResponse<GitHubTreeResponse>> {
    const query = recursive ? { recursive: '1' } : undefined;
    return this.get<GitHubTreeResponse>(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(treeSha)}`,
      query
    );
  }

  /**
   * Fetch raw Git Blob content by blob SHA
   */
  public async getBlob(
    owner: string,
    repo: string,
    fileSha: string
  ): Promise<GitHubClientResponse<GitHubBlobResponse>> {
    return this.get<GitHubBlobResponse>(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/blobs/${encodeURIComponent(fileSha)}`
    );
  }
}

export const githubClient = new GitHubClient();
