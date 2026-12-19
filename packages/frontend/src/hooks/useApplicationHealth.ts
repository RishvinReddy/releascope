import { useState, useEffect, useCallback, useRef } from 'react';
import type { HealthResponse, RateLimitInfo } from '@deploypulse/shared';
import { fetchHealth, fetchGitHubConnection } from '../config/api';

export interface GitHubConnectionState {
  connected: boolean;
  authenticatedUser?: string;
  tokenType?: string;
  rateLimit?: RateLimitInfo;
}

export function useApplicationHealth() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthLoading, setHealthLoading] = useState<boolean>(true);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [githubConnection, setGithubConnection] = useState<GitHubConnectionState | null>(null);
  const requestIdRef = useRef(0);

  const refresh = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setHealthLoading(true);
    try {
      const [healthData, connData] = await Promise.all([
        fetchHealth(),
        fetchGitHubConnection().catch(() => null)
      ]);
      if (reqId !== requestIdRef.current) return;
      setHealth(healthData);
      setHealthError(null);
      if (connData) {
        setGithubConnection({
          connected: connData.connected,
          authenticatedUser: connData.authenticatedUser,
          tokenType: connData.tokenType,
          rateLimit: connData.rateLimit
        });
      } else {
        setGithubConnection(null);
      }
    } catch (err: unknown) {
      if (reqId !== requestIdRef.current) return;
      setHealth(null);
      setGithubConnection(null);
      setHealthError(err instanceof Error ? err.message : 'Backend service is unreachable.');
    } finally {
      if (reqId === requestIdRef.current) {
        setHealthLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void refresh();
    return () => {
      requestIdRef.current += 1;
    };
  }, [refresh]);

  return {
    health,
    healthLoading,
    healthError,
    githubConnection,
    refreshHealth: refresh
  };
}
