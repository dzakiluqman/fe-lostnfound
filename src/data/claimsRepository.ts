import { ApiClient, apiClient } from '@/core/apiClient';
import { isNetworkFailure } from '@/core/errors';
import {
  generateClientRef,
  ReadCacheStorage,
  readCacheStore,
  WriteQueueStorage,
  writeQueueStore,
} from '@/core/storage';
import type {
  ApiSuccessEnvelope,
  ClaimListFilters,
  ClaimValidation,
  PaginationMeta,
  ValidateClaimInput,
} from '@/core/types';
import { readWithCache, type CachedReadResult } from './cacheHelper';
import type { WriteOutcome } from './itemsRepository';

export interface ClaimListPayload {
  claims: ClaimValidation[];
  meta: PaginationMeta;
}

export class ClaimsRepository {
  private readonly client: ApiClient;
  private readonly cacheStore: ReadCacheStorage;
  private readonly queueStore: WriteQueueStorage;

  constructor(
    client: ApiClient = apiClient,
    cacheStore: ReadCacheStorage = readCacheStore,
    queueStore: WriteQueueStorage = writeQueueStore,
  ) {
    this.client = client;
    this.cacheStore = cacheStore;
    this.queueStore = queueStore;
  }

  async listClaims(filters: ClaimListFilters = {}): Promise<CachedReadResult<ClaimListPayload>> {
    const query: Record<string, string | number | undefined> = {
      securityPostId: filters.securityPostId || undefined,
      search: filters.search || undefined,
      page: filters.page ?? 1,
      limit: filters.limit ?? 20,
    };

    const cacheKey = `claims:${JSON.stringify(query)}`;
    return readWithCache(
      cacheKey,
      async () => {
        const res = await this.client.request<ApiSuccessEnvelope<ClaimValidation[]>>('/api/claims', {
          query,
        });
        return {
          claims: res.data ?? [],
          meta: res.meta ?? {
            page: Number(query.page ?? 1),
            limit: Number(query.limit ?? 20),
            total: res.data?.length ?? 0,
            totalPages: 1,
          },
        };
      },
      this.cacheStore,
    );
  }

  async getClaim(id: string): Promise<CachedReadResult<ClaimValidation>> {
    return readWithCache(
      `claim:${id}`,
      async () => {
        const res = await this.client.request<ApiSuccessEnvelope<ClaimValidation>>(`/api/claims/${id}`);
        return res.data;
      },
      this.cacheStore,
    );
  }

  async validateClaim(
    input: ValidateClaimInput,
    clientRef = generateClientRef(),
  ): Promise<WriteOutcome<ClaimValidation>> {
    const payload = Object.fromEntries(
      Object.entries(input).filter(([, value]) => value !== undefined && value !== ''),
    ) as Record<string, unknown>;

    try {
      const res = await this.client.request<ApiSuccessEnvelope<ClaimValidation>>('/api/claims/validate', {
        method: 'POST',
        body: payload,
        idempotencyKey: clientRef,
      });
      return { queued: false, data: res.data };
    } catch (error) {
      if (isNetworkFailure(error)) {
        const queueItem = this.queueStore.enqueue(
          {
            operation: 'validate_claim',
            label: `Terbitkan BAST: ${input.claimantName}`,
            endpoint: '/api/claims/validate',
            method: 'POST',
            payload,
          },
          clientRef,
        );
        return { queued: true, queueItem };
      }
      throw error;
    }
  }

  async exportClaimPdf(id: string): Promise<Blob> {
    return this.client.requestBlob(`/api/claims/${id}/export-pdf`);
  }
}

export const claimsRepository = new ClaimsRepository();
