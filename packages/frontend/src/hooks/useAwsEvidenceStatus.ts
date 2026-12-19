import { useState, useEffect, useCallback, useRef } from 'react';
import type { AwsEvidenceVaultStatus } from '@deploypulse/shared';
import { fetchAwsStatus } from '../config/api';

export function useAwsEvidenceStatus(enabled: boolean) {
  const [awsStatus, setAwsStatus] = useState<AwsEvidenceVaultStatus | null>(null);
  const [awsLoading, setAwsLoading] = useState<boolean>(false);
  const [awsError, setAwsError] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const refresh = useCallback(async (verify = false) => {
    const reqId = ++requestIdRef.current;
    setAwsLoading(true);
    setAwsError(null);
    try {
      const status = await fetchAwsStatus(verify);
      if (reqId !== requestIdRef.current) return;
      setAwsStatus(status);
    } catch (err: unknown) {
      if (reqId !== requestIdRef.current) return;
      setAwsStatus(null);
      setAwsError(err instanceof Error ? err.message : 'Unable to retrieve AWS S3 status.');
    } finally {
      if (reqId === requestIdRef.current) {
        setAwsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    void refresh(false);
    return () => {
      requestIdRef.current += 1;
    };
  }, [enabled, refresh]);

  return {
    awsStatus,
    awsLoading,
    awsError,
    refreshAwsStatus: refresh
  };
}
