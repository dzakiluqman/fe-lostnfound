import { isNetworkFailure } from '@/core/errors';
import { readCacheStore, type ReadCacheStorage } from '@/core/storage';

export interface CachedReadResult<T> {
  data: T;
  isFromCache: boolean;
  savedAt: string | null;
}

export async function readWithCache<T>(
  cacheKey: string,
  fetcher: () => Promise<T>,
  cacheStore: ReadCacheStorage = readCacheStore,
): Promise<CachedReadResult<T>> {
  try {
    const freshData = await fetcher();
    cacheStore.set(cacheKey, freshData);
    return {
      data: freshData,
      isFromCache: false,
      savedAt: null,
    };
  } catch (error) {
    if (isNetworkFailure(error)) {
      const cached = cacheStore.get<T>(cacheKey);
      if (cached) {
        return {
          data: cached.data,
          isFromCache: true,
          savedAt: cached.saved_at,
        };
      }
    }
    throw error;
  }
}
