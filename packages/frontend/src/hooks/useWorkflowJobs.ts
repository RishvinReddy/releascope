import { useState, useCallback } from 'react';
import type { WorkflowJob, RateLimitInfo } from '@deploypulse/shared';
import { fetchWorkflowJobs, FrontendApiError } from '../config/api';

export interface UseWorkflowJobsState {
  jobs: WorkflowJob[];
  totalCount: number;
  loading: boolean;
  error: FrontendApiError | null;
  rateLimit: RateLimitInfo | null;
  loadJobs: (owner: string, repo: string, runId: number) => Promise<void>;
  resetJobs: () => void;
}

export function useWorkflowJobs(): UseWorkflowJobsState {
  const [jobs, setJobs] = useState<WorkflowJob[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<FrontendApiError | null>(null);
  const [rateLimit, setRateLimit] = useState<RateLimitInfo | null>(null);

  const loadJobs = useCallback(async (owner: string, repo: string, runId: number) => {
    setLoading(true);
    setError(null);

    try {
      const result = await fetchWorkflowJobs(owner, repo, runId);
      setJobs(result.jobs);
      setTotalCount(result.totalCount);
      if (result.rateLimit) {
        setRateLimit(result.rateLimit);
      }
    } catch (err: unknown) {
      setJobs([]);
      setTotalCount(0);
      if (err instanceof FrontendApiError) {
        setError(err);
      } else {
        setError(new FrontendApiError(err instanceof Error ? err.message : 'Failed to fetch workflow jobs', 500));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const resetJobs = useCallback(() => {
    setJobs([]);
    setTotalCount(0);
    setError(null);
  }, []);

  return {
    jobs,
    totalCount,
    loading,
    error,
    rateLimit,
    loadJobs,
    resetJobs
  };
}
