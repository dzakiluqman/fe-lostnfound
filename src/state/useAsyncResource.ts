import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiException } from '@/core/errors';
import type { CachedReadResult } from '@/data/cacheHelper';

export type ResourceStatus = 'loading' | 'success' | 'empty' | 'failure';

export interface AsyncResourceState<T> {
  status: ResourceStatus;
  data: T | null;
  error: string | null;
  errorStatus: number | null;
  isFromCache: boolean;
  savedAt: string | null;
  isRefreshing: boolean;
  reload: (opts?: { silent?: boolean }) => Promise<void>;
}

export function useAsyncResource<T>(
  fetcher: () => Promise<CachedReadResult<T>>,
  isEmpty: (data: T) => boolean,
  deps: ReadonlyArray<unknown>,
): AsyncResourceState<T> {
  const [status, setStatus] = useState<ResourceStatus>('loading');
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [isFromCache, setIsFromCache] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const requestIdRef = useRef(0);
  const dataRef = useRef<T | null>(null);

  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const isEmptyRef = useRef(isEmpty);
  isEmptyRef.current = isEmpty;

  const reload = useCallback(async (opts?: { silent?: boolean }) => {
    const requestId = ++requestIdRef.current;
    const hasExistingData = dataRef.current !== null;

    if (opts?.silent && hasExistingData) {
      setIsRefreshing(true);
    } else if (hasExistingData) {
      setIsRefreshing(true);
    } else {
      setStatus('loading');
    }

    setError(null);
    setErrorStatus(null);

    try {
      const result = await fetcherRef.current();
      if (requestId !== requestIdRef.current) return;

      dataRef.current = result.data;
      setData(result.data);
      setIsFromCache(result.isFromCache);
      setSavedAt(result.savedAt);
      setStatus(isEmptyRef.current(result.data) ? 'empty' : 'success');
    } catch (err) {
      if (requestId !== requestIdRef.current) return;

      const apiErr = err instanceof ApiException ? err : null;
      setError(apiErr?.message ?? (err instanceof Error ? err.message : 'Gagal memuat data.'));
      setErrorStatus(apiErr?.status ?? null);
      setIsFromCache(false);
      setSavedAt(null);
      setStatus('failure');
    } finally {
      if (requestId === requestIdRef.current) {
        setIsRefreshing(false);
      }
    }
  }, []);

  const depKey = JSON.stringify(deps);

  useEffect(() => {
    void reload();
  }, [reload, depKey]);

  return {
    status,
    data,
    error,
    errorStatus,
    isFromCache,
    savedAt,
    isRefreshing,
    reload,
  };
}
