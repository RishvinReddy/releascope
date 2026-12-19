import { useState, useCallback } from 'react';
import type { RepoInfo, RateLimitInfo } from '@deploypulse/shared';
import { fetchRepository, FrontendApiError } from '../config/api';

export interface UseRepositoryState {
  owner: string;
  repo: string;
  repoInfo: RepoInfo | null;
  rateLimit: RateLimitInfo | null;
  loading: boolean;
  error: FrontendApiError | null;
  loadRepository: (owner: string, repo: string) => Promise<boolean>;
}

export function useRepository(): UseRepositoryState {
  const [owner, setOwner] = useState<string>('');
  const [repo, setRepo] = useState<string>('');
  const [repoInfo, setRepoInfo] = useState<RepoInfo | null>(null);
  const [rateLimit, setRateLimit] = useState<RateLimitInfo | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<FrontendApiError | null>(null);

  const loadRepository = useCallback(async (newOwner: string, newRepo: string): Promise<boolean> => {
    const cleanOwner = newOwner.trim();
    const cleanRepo = newRepo.trim();

    if (!cleanOwner || !cleanRepo) {
      setError(new FrontendApiError('Repository owner and name are required.', 400, 'INVALID_INPUT'));
      return false;
    }

    setLoading(true);
    setError(null);
    setOwner(cleanOwner);
    setRepo(cleanRepo);

    try {
      const result = await fetchRepository(cleanOwner, cleanRepo);
      setRepoInfo(result.repo);
      if (result.rateLimit) {
        setRateLimit(result.rateLimit);
      }
      return true;
    } catch (err: unknown) {
      setRepoInfo(null);
      if (err instanceof FrontendApiError) {
        setError(err);
      } else {
        setError(new FrontendApiError(err instanceof Error ? err.message : 'Failed to fetch repository', 500));
      }
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    owner,
    repo,
    repoInfo,
    rateLimit,
    loading,
    error,
    loadRepository
  };
}
