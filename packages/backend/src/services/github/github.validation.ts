import { GitHubValidationError } from './github.errors.js';

const REPO_PARAM_REGEX = /^[a-zA-Z0-9_.-]+$/;

export function validateRepoParams(owner: string, repo: string): void {
  if (!owner || typeof owner !== 'string' || !REPO_PARAM_REGEX.test(owner.trim()) || owner.length > 100) {
    throw new GitHubValidationError(
      `Invalid repository owner '${owner}'. Repository owners may only contain alphanumeric characters, hyphens, periods, and underscores.`
    );
  }

  if (!repo || typeof repo !== 'string' || !REPO_PARAM_REGEX.test(repo.trim()) || repo.length > 100) {
    throw new GitHubValidationError(
      `Invalid repository name '${repo}'. Repository names may only contain alphanumeric characters, hyphens, periods, and underscores.`
    );
  }
}

export function validateRunId(runIdParam: string | number): number {
  if (typeof runIdParam === 'string' && !/^\d+$/.test(runIdParam.trim())) {
    throw new GitHubValidationError(`Invalid workflow run ID '${runIdParam}'. Run ID must be a positive integer.`);
  }
  const parsed = typeof runIdParam === 'number' ? runIdParam : parseInt(runIdParam, 10);
  if (isNaN(parsed) || parsed <= 0 || !Number.isSafeInteger(parsed)) {
    throw new GitHubValidationError(`Invalid workflow run ID '${runIdParam}'. Run ID must be a positive integer.`);
  }
  return parsed;
}

export function validatePaginationParams(pageParam?: unknown, perPageParam?: unknown): { page: number; perPage: number } {
  let page = 1;
  let perPage = 20;

  if (pageParam !== undefined) {
    const raw = String(pageParam).trim();
    if (!/^\d+$/.test(raw)) {
      throw new GitHubValidationError(`Invalid 'page' parameter '${pageParam}'. Page must be an integer greater than or equal to 1.`);
    }
    const parsedPage = parseInt(raw, 10);
    if (isNaN(parsedPage) || parsedPage < 1) {
      throw new GitHubValidationError(`Invalid 'page' parameter '${pageParam}'. Page must be an integer greater than or equal to 1.`);
    }
    page = parsedPage;
  }

  if (perPageParam !== undefined) {
    const raw = String(perPageParam).trim();
    if (!/^\d+$/.test(raw)) {
      throw new GitHubValidationError(`Invalid 'perPage' parameter '${perPageParam}'. perPage must be an integer between 1 and 100.`);
    }
    const parsedPerPage = parseInt(raw, 10);
    if (isNaN(parsedPerPage) || parsedPerPage < 1 || parsedPerPage > 100) {
      throw new GitHubValidationError(`Invalid 'perPage' parameter '${perPageParam}'. perPage must be an integer between 1 and 100.`);
    }
    perPage = parsedPerPage;
  }

  return { page, perPage };
}
