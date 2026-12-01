import { ApiClient, apiClient } from '@/core/apiClient';
import { readCacheStore, type ReadCacheStorage } from '@/core/storage';
import type { AdminHotspot, AdminMetrics, ApiSuccessEnvelope, ItemType } from '@/core/types';
import { readWithCache, type CachedReadResult } from './cacheHelper';

export class AdminRepository {
  private readonly client: ApiClient;
  private readonly cacheStore: ReadCacheStorage;

  constructor(client: ApiClient = apiClient, cacheStore: ReadCacheStorage = readCacheStore) {
    this.client = client;
    this.cacheStore = cacheStore;
  }

  async getMetrics(): Promise<CachedReadResult<AdminMetrics>> {
    return readWithCache(
      'admin:metrics',
      async () => {
        const res = await this.client.request<ApiSuccessEnvelope<AdminMetrics>>('/api/admin/metrics');
        return res.data;
      },
      this.cacheStore,
    );
  }

  async getHotspots(type?: ItemType, limit = 10): Promise<CachedReadResult<AdminHotspot[]>> {
    const query = { type, limit };
    return readWithCache(
      `admin:hotspots:${type ?? 'all'}:${limit}`,
      async () => {
        const res = await this.client.request<ApiSuccessEnvelope<AdminHotspot[]>>('/api/admin/hotspots', {
          query,
        });
        return res.data ?? [];
      },
      this.cacheStore,
    );
  }
}

export const adminRepository = new AdminRepository();
