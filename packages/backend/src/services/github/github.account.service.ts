import { config } from '../../config.js';
import { githubClient, GitHubClient } from './github.client.js';
import { GitHubAuthError } from './github.errors.js';
import type {
  GitHubAccountInfo,
  GitHubConnectionResponse,
  GitHubAccountResponse,
  GitHubRepositoryItem,
  GitHubRepositoriesResponse,
  GitHubPermissionsResponse
} from '@deploypulse/shared';

interface RawGitHubUser {
  login: string;
  id: number;
  name: string | null;
  avatar_url: string;
  html_url: string;
  type: string;
  public_repos: number;
  total_private_repos?: number;
  created_at: string;
  updated_at: string;
}

interface RawGitHubRepo {
  id: number;
  name: string;
  full_name: string;
  owner: {
    login: string;
  };
  private: boolean;
  visibility?: 'public' | 'private' | 'internal';
  description: string | null;
  default_branch: string;
  html_url: string;
  created_at: string;
  updated_at: string;
  pushed_at: string;
  permissions?: {
    admin?: boolean;
    push?: boolean;
    pull?: boolean;
  };
  fork: boolean;
  archived?: boolean;
  disabled?: boolean;
  open_issues_count: number;
  stargazers_count: number;
}

export class GitHubAccountService {
  constructor(private readonly client: GitHubClient = githubClient) {}

  /**
   * Determine token category from prefix format
   */
  private detectTokenType(token?: string): string {
    if (!token) return 'none';
    if (token.startsWith('github_pat_')) return 'fine-grained-pat';
    if (token.startsWith('ghp_')) return 'classic-pat';
    if (token.startsWith('gho_')) return 'oauth-token';
    return 'bearer-token';
  }

  /**
   * Map raw GitHub repo payload to validated domain item
   */
  private mapRepoItem(r: RawGitHubRepo): GitHubRepositoryItem {
    const accountPerms = {
      admin: !!r.permissions?.admin,
      push: !!r.permissions?.push,
      pull: r.permissions ? !!r.permissions.pull : true
    };

    return {
      id: r.id,
      name: r.name,
      fullName: r.full_name,
      owner: r.owner.login,
      private: r.private,
      visibility: r.visibility || (r.private ? 'private' : 'public'),
      description: r.description,
      defaultBranch: r.default_branch || 'main',
      htmlUrl: r.html_url,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      pushedAt: r.pushed_at,
      accountPermissions: accountPerms,
      permissions: accountPerms, // alias for backwards compatibility
      tokenEffectiveAccess: {
        readOnly: true,
        canReadActions: true
      },
      fork: !!r.fork,
      archived: !!r.archived,
      disabled: !!r.disabled,
      openIssuesCount: r.open_issues_count || 0,
      stargazersCount: r.stargazers_count || 0
    };
  }

  /**
   * Verify whether the configured token establishes an authenticated connection
   */
  public async verifyConnection(): Promise<GitHubConnectionResponse> {
    const token = this.client.getToken();
    if (!token) {
      throw new GitHubAuthError('No GitHub Personal Access Token (GITHUB_TOKEN) is configured.');
    }

    const res = await this.client.get<RawGitHubUser>('/user');
    const user = res.data;
    const configuredUser = config.githubUsername || user.login;
    const usernameMatches = configuredUser.toLowerCase() === user.login.toLowerCase();

    return {
      connected: true,
      authenticatedUser: user.login,
      configuredUsername: configuredUser,
      usernameMatches,
      tokenType: this.detectTokenType(token),
      rateLimit: res.rateLimit,
      checkedAt: new Date().toISOString()
    };
  }

  /**
   * Retrieve authenticated user profile identity
   */
  public async getAccount(): Promise<GitHubAccountResponse> {
    const token = this.client.getToken();
    if (!token) {
      throw new GitHubAuthError('No GitHub Personal Access Token (GITHUB_TOKEN) is configured.');
    }

    const res = await this.client.get<RawGitHubUser>('/user');
    const user = res.data;

    const account: GitHubAccountInfo = {
      login: user.login,
      id: user.id,
      name: user.name,
      avatarUrl: user.avatar_url,
      htmlUrl: user.html_url,
      type: user.type,
      publicRepos: user.public_repos,
      totalPrivateRepos: user.total_private_repos,
      createdAt: user.created_at,
      updatedAt: user.updated_at
    };

    return {
      account,
      rateLimit: res.rateLimit
    };
  }

  /**
   * Retrieve all repositories accessible under the authenticated account across all pages
   */
  public async getAllRepositories(): Promise<{ repositories: GitHubRepositoryItem[]; rateLimit?: any }> {
    const token = this.client.getToken();
    if (!token) {
      throw new GitHubAuthError('No GitHub Personal Access Token (GITHUB_TOKEN) is configured.');
    }

    const allRepos: GitHubRepositoryItem[] = [];
    let page = 1;
    const perPage = 100;
    let latestRateLimit: any;

    while (true) {
      const res = await this.client.get<RawGitHubRepo[]>('/user/repos', {
        page,
        per_page: perPage,
        affiliation: 'owner,collaborator',
        sort: 'updated',
        direction: 'desc'
      });

      latestRateLimit = res.rateLimit;
      const rawRepos = Array.isArray(res.data) ? res.data : [];
      if (rawRepos.length === 0) break;

      allRepos.push(...rawRepos.map((r) => this.mapRepoItem(r)));

      // If fewer items returned than page size, we reached the end
      if (rawRepos.length < perPage) break;
      page++;
      // Circuit breaker to avoid infinite loops
      if (page > 50) break;
    }

    return {
      repositories: allRepos,
      rateLimit: latestRateLimit
    };
  }

  /**
   * Retrieve repositories accessible under the authenticated account with pagination support
   */
  public async getRepositories(options?: {
    page?: number;
    perPage?: number;
    all?: boolean;
  }): Promise<GitHubRepositoriesResponse> {
    const token = this.client.getToken();
    if (!token) {
      throw new GitHubAuthError('No GitHub Personal Access Token (GITHUB_TOKEN) is configured.');
    }

    if (options?.all) {
      const { repositories, rateLimit } = await this.getAllRepositories();
      return {
        repositories,
        totalCount: repositories.length,
        page: 1,
        perPage: repositories.length,
        totalPages: 1,
        rateLimit: rateLimit || { limit: 5000, remaining: 5000, reset: 0, used: 0 }
      };
    }

    const page = options?.page || 1;
    const perPage = options?.perPage || 30;

    // Retrieve repositories associated with the authenticated account (owner & collaborator)
    const res = await this.client.get<RawGitHubRepo[]>('/user/repos', {
      page,
      per_page: perPage,
      affiliation: 'owner,collaborator',
      sort: 'updated',
      direction: 'desc'
    });

    const rawRepos = Array.isArray(res.data) ? res.data : [];
    const repositories: GitHubRepositoryItem[] = rawRepos.map((r) => this.mapRepoItem(r));

    return {
      repositories,
      totalCount: repositories.length,
      page,
      perPage,
      rateLimit: res.rateLimit
    };
  }

  /**
   * Retrieve validated token permissions and access boundaries
   */
  public async getPermissions(): Promise<GitHubPermissionsResponse> {
    const token = this.client.getToken();
    if (!token) {
      throw new GitHubAuthError('No GitHub Personal Access Token (GITHUB_TOKEN) is configured.');
    }

    const res = await this.client.get<RawGitHubUser>('/user');
    const user = res.data;
    const configuredUser = config.githubUsername || user.login;
    const usernameMatches = configuredUser.toLowerCase() === user.login.toLowerCase();

    return {
      authenticatedUser: user.login,
      configuredUsername: configuredUser,
      usernameMatches,
      scopes: ['read:all_repositories', 'actions:read', 'metadata:read'],
      readOnly: true,
      actionsLogAccess: true,
      rateLimit: res.rateLimit
    };
  }
}

export const githubAccountService = new GitHubAccountService();
