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
  CreateItemInput,
  ItemListFilters,
  LostFoundItem,
  OfflineWriteItem,
  PaginationMeta,
  PresignedUploadResponse,
  UpdateItemInput,
} from '@/core/types';
import { readWithCache, type CachedReadResult } from './cacheHelper';

export interface ItemListPayload {
  items: LostFoundItem[];
  meta: PaginationMeta;
}

export type WriteOutcome<T> =
  | { queued: false; data: T }
  | { queued: true; queueItem: OfflineWriteItem };

export class ItemsRepository {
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

  async listItems(filters: ItemListFilters = {}): Promise<CachedReadResult<ItemListPayload>> {
    const query: Record<string, string | number | undefined> = {
      type: filters.type || undefined,
      status: filters.status || undefined,
      category: filters.category || undefined,
      location: filters.location || undefined,
      securityPostId: filters.securityPostId || undefined,
      search: filters.search || undefined,
      dateFrom: filters.dateFrom || undefined,
      dateTo: filters.dateTo || undefined,
      page: filters.page ?? 1,
      limit: filters.limit ?? 20,
    };

    const cacheKey = `items:${JSON.stringify(query)}`;
    return readWithCache(
      cacheKey,
      async () => {
        const res = await this.client.request<ApiSuccessEnvelope<LostFoundItem[]>>('/api/items', {
          query,
        });
        return {
          items: res.data ?? [],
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

  async getItem(id: string): Promise<CachedReadResult<LostFoundItem>> {
    return readWithCache(
      `item:${id}`,
      async () => {
        const res = await this.client.request<ApiSuccessEnvelope<LostFoundItem>>(`/api/items/${id}`);
        return res.data;
      },
      this.cacheStore,
    );
  }

  async createItem(input: CreateItemInput, clientRef = generateClientRef()): Promise<WriteOutcome<LostFoundItem>> {
    const payload = Object.fromEntries(
      Object.entries(input).filter(([, value]) => value !== undefined && value !== ''),
    ) as Record<string, unknown>;

    try {
      const res = await this.client.request<ApiSuccessEnvelope<LostFoundItem>>('/api/items', {
        method: 'POST',
        body: payload,
        idempotencyKey: clientRef,
      });
      return { queued: false, data: res.data };
    } catch (error) {
      if (isNetworkFailure(error)) {
        const queueItem = this.queueStore.enqueue(
          {
            operation: 'create_item',
            label: `Laporan ${input.type === 'found' ? 'Temuan' : 'Kehilangan'}: ${input.title}`,
            endpoint: '/api/items',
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

  async updateItem(id: string, input: UpdateItemInput): Promise<LostFoundItem> {
    const res = await this.client.request<ApiSuccessEnvelope<LostFoundItem>>(`/api/items/${id}`, {
      method: 'PATCH',
      body: input,
    });
    return res.data;
  }

  async cancelItem(id: string): Promise<LostFoundItem> {
    const res = await this.client.request<ApiSuccessEnvelope<LostFoundItem>>(`/api/items/${id}`, {
      method: 'DELETE',
    });
    return res.data;
  }

  async uploadFile(
    file: File,
    purpose: 'item_image' | 'claimant_id' | 'handover_photo' = 'item_image',
  ): Promise<string> {
    const endpoint = purpose === 'item_image' ? '/api/items/presigned-upload' : '/api/uploads/presigned';
    const body =
      purpose === 'item_image'
        ? { fileName: file.name, contentType: file.type, fileSize: file.size }
        : { fileName: file.name, contentType: file.type, fileSize: file.size, purpose };

    const presigned = await this.client.request<ApiSuccessEnvelope<PresignedUploadResponse>>(endpoint, {
      method: 'POST',
      body,
    });

    const uploadResp = await fetch(presigned.data.uploadUrl, {
      method: presigned.data.method ?? 'PUT',
      headers: {
        'Content-Type': file.type,
        ...(presigned.data.headers ?? {}),
      },
      body: file,
      credentials: 'omit',
    });

    if (!uploadResp.ok) {
      throw new Error(`Upload file gagal dengan status HTTP ${uploadResp.status}`);
    }

    return presigned.data.publicUrl ?? presigned.data.fileUrl ?? presigned.data.key;
  }
}

export const itemsRepository = new ItemsRepository();
