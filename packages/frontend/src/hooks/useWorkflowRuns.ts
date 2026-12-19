import { useState, useCallback, useEffect } from 'react';
import type { WorkflowRun, RateLimitInfo } from '@deploypulse/shared';
import { fetchWorkflowRuns, FrontendApiError } from '../config/api';

export interface UseWorkflowRunsState {
  runs: WorkflowRun[];
  totalCount: number;
  page: number;
  perPage: number;
  totalPages: number;
  conclusion: string;
  branch: string;
  loading: boolean;
  error: FrontendApiError | null;
  rateLimit: RateLimitInfo | null;
  setPage: (page: number) => void;
  setPerPage: (perPage: number) => void;
  setConclusion: (conclusion: string) => void;
  setBranch: (branch: string) => void;
  refreshRuns: () => Promise<void>;
}

export function useWorkflowRuns(owner: string, repo: string): UseWorkflowRunsState {
  const [runs, setRuns] = useState<WorkflowRun[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [perPage, setPerPage] = useState<number>(20);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [conclusion, setConclusion] = useState<string>('all');
  const [branch, setBranch] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<FrontendApiError | null>(null);
  const [rateLimit, setRateLimit] = useState<RateLimitInfo | null>(null);

  const fetchRuns = useCallback(async () => {
    if (!owner || !repo) {
      setRuns([]);
      setTotalCount(0);
      setTotalPages(0);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const options = {
        page,
        perPage,
        conclusion: conclusion !== 'all' ? conclusion : undefined,
        branch: branch.trim() ? branch.trim() : undefined
      };

      const result = await fetchWorkflowRuns(owner, repo, options);
      setRuns(result.runs);
      setTotalCount(result.totalCount);
      setTotalPages(result.totalPages);
      if (result.rateLimit) {
        setRateLimit(result.rateLimit);
      }
    } catch (err: unknown) {
      setRuns([]);
      setTotalCount(0);
      setTotalPages(0);
      if (err instanceof FrontendApiError) {
        setError(err);
      } else {
        setError(new FrontendApiError(err instanceof Error ? err.message : 'Failed to fetch workflow runs', 500));
      }
    } finally {
      setLoading(false);
    }
  }, [owner, repo, page, perPage, conclusion, branch]);

  useEffect(() => {
    fetchRuns();
  }, [fetchRuns]);

  return {
    runs,
    totalCount,
    page,
    perPage,
    totalPages,
    conclusion,
    branch,
    loading,
    error,
    rateLimit,
    setPage,
    setPerPage,
    setConclusion,
    setBranch,
    refreshRuns: fetchRuns
  };
}
