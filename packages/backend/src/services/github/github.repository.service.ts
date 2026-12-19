import type { RepoInfo, RepoDetailsResponse } from '@deploypulse/shared';
import { githubClient, GitHubClient } from './github.client.js';
import { validateRepoParams } from './github.validation.js';
import type { GitHubRawRepository } from './github.types.js';

export class GitHubRepositoryService {
  constructor(private readonly client: GitHubClient = githubClient) {}

  public async getRepository(owner: string, repo: string): Promise<RepoDetailsResponse> {
    validateRepoParams(owner, repo);

    const endpoint = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
    const response = await this.client.get<GitHubRawRepository>(endpoint);

    const raw = response.data;
    const repoInfo: RepoInfo = {
      owner: raw.owner?.login || owner,
      name: raw.name || repo,
      fullName: raw.full_name || `${owner}/${repo}`,
      description: raw.description,
      defaultBranch: raw.default_branch || 'main',
      visibility: raw.visibility || (raw.private ? 'private' : 'public'),
      isPrivate: Boolean(raw.private),
      htmlUrl: raw.html_url || `https://github.com/${owner}/${repo}`,
      language: raw.language,
      starsCount: raw.stargazers_count ?? 0,
      forksCount: raw.forks_count ?? 0,
      openIssuesCount: raw.open_issues_count ?? 0,
      createdAt: raw.created_at,
      updatedAt: raw.updated_at
    };

    return {
      repo: repoInfo,
      rateLimit: response.rateLimit
    };
  }
}

export const githubRepositoryService = new GitHubRepositoryService();
