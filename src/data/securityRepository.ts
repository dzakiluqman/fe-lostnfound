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
  ClaimStatusInput,
  IntakeInput,
  LostFoundItem,
  RelocateInput,
  SecurityPost,
} from '@/core/types';
import { readWithCache, type CachedReadResult } from './cacheHelper';
import type { WriteOutcome } from './itemsRepository';

export class SecurityRepository {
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

  async listPosts(includeInactive = false): Promise<CachedReadResult<SecurityPost[]>> {
    const query = includeInactive ? { includeInactive: true } : undefined;
    const cacheKey = `security:posts:${includeInactive ? 'all' : 'active'}`;

    return readWithCache(
      cacheKey,
      async () => {
        const res = await this.client.request<ApiSuccessEnvelope<SecurityPost[]>>('/api/security/posts', {
          query,
        });
        return res.data ?? [];
      },
      this.cacheStore,
    );
  }

  async intakeItem(
    itemId: string,
    input: IntakeInput,
    itemTitle?: string,
    clientRef = generateClientRef(),
  ): Promise<WriteOutcome<LostFoundItem>> {
    const endpoint = `/api/security/intake/${itemId}`;
    const payload = { ...input };

    try {
      const res = await this.client.request<ApiSuccessEnvelope<LostFoundItem>>(endpoint, {
        method: 'PATCH',
        body: payload,
        idempotencyKey: clientRef,
      });
      return { queued: false, data: res.data };
    } catch (error) {
      if (isNetworkFailure(error)) {
        const queueItem = this.queueStore.enqueue(
          {
            operation: 'security_intake',
            label: `Intake Pos: ${itemTitle ?? itemId.slice(0, 8)} (Loker ${input.storageLockerNumber})`,
            endpoint,
            method: 'PATCH',
            payload,
          },
          clientRef,
        );
        return { queued: true, queueItem };
      }
      throw error;
    }
  }

  async relocateItem(
    itemId: string,
    input: RelocateInput,
    itemTitle?: string,
    clientRef = generateClientRef(),
  ): Promise<WriteOutcome<LostFoundItem>> {
    const endpoint = `/api/security/relocate/${itemId}`;
    const payload = Object.fromEntries(
      Object.entries(input).filter(([, value]) => value !== undefined && value !== ''),
    );

    try {
      const res = await this.client.request<ApiSuccessEnvelope<LostFoundItem>>(endpoint, {
        method: 'PATCH',
        body: payload,
        idempotencyKey: clientRef,
      });
      return { queued: false, data: res.data };
    } catch (error) {
      if (isNetworkFailure(error)) {
        const queueItem = this.queueStore.enqueue(
          {
            operation: 'security_relocate',
            label: `Relokasi Loker: ${itemTitle ?? itemId.slice(0, 8)} → ${input.storageLockerNumber}`,
            endpoint,
            method: 'PATCH',
            payload,
          },
          clientRef,
        );
        return { queued: true, queueItem };
      }
      throw error;
    }
  }

  async updateClaimStatus(
    itemId: string,
    input: ClaimStatusInput,
    itemTitle?: string,
    clientRef = generateClientRef(),
  ): Promise<WriteOutcome<LostFoundItem>> {
    const endpoint = `/api/security/claim-status/${itemId}`;
    const payload = { ...input };

    try {
      const res = await this.client.request<ApiSuccessEnvelope<LostFoundItem>>(endpoint, {
        method: 'PATCH',
        body: payload,
        idempotencyKey: clientRef,
      });
      return { queued: false, data: res.data };
    } catch (error) {
      if (isNetworkFailure(error)) {
        const queueItem = this.queueStore.enqueue(
          {
            operation: 'security_claim_status',
            label: `Uji Klaim (${input.status}): ${itemTitle ?? itemId.slice(0, 8)}`,
            endpoint,
            method: 'PATCH',
            payload,
          },
          clientRef,
        );
        return { queued: true, queueItem };
      }
      throw error;
    }
  }
}

export const securityRepository = new SecurityRepository();
