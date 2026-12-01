import { ApiClient, apiClient } from '@/core/apiClient';
import { ApiException, isAuthFailure, isNetworkFailure } from '@/core/errors';
import { WriteQueueStorage, writeQueueStore } from '@/core/storage';
import type { OfflineWriteItem } from '@/core/types';

export interface SyncRunResult {
  syncedCount: number;
  failedCount: number;
  remainingCount: number;
  abortedReason: 'none' | 'unauthorized' | 'network';
  remainingItems: OfflineWriteItem[];
}

export class SyncService {
  private readonly client: ApiClient;
  private readonly queueStore: WriteQueueStorage;
  private activeSync: Promise<SyncRunResult> | null = null;

  constructor(client: ApiClient = apiClient, queueStore: WriteQueueStorage = writeQueueStore) {
    this.client = client;
    this.queueStore = queueStore;
  }

  getQueue(): OfflineWriteItem[] {
    return this.queueStore.getAll();
  }

  discardItem(clientRef: string): OfflineWriteItem[] {
    return this.queueStore.remove(clientRef);
  }

  async syncPending(onlyClientRef?: string): Promise<SyncRunResult> {
    if (this.activeSync && !onlyClientRef) {
      return this.activeSync;
    }

    const runner = this.executeSync(onlyClientRef);
    if (!onlyClientRef) {
      this.activeSync = runner;
    }

    try {
      return await runner;
    } finally {
      if (!onlyClientRef) {
        this.activeSync = null;
      }
    }
  }

  private async executeSync(onlyClientRef?: string): Promise<SyncRunResult> {
    const snapshot = this.queueStore.getAll();
    const targets = onlyClientRef
      ? snapshot.filter((item) => item.client_ref === onlyClientRef)
      : snapshot;

    let syncedCount = 0;
    let failedCount = 0;
    let abortedReason: SyncRunResult['abortedReason'] = 'none';

    for (const item of targets) {
      this.queueStore.update(item.client_ref, { status: 'syncing' });

      try {
        await this.client.request(item.endpoint, {
          method: item.method,
          body: item.payload,
          idempotencyKey: item.client_ref,
        });
        this.queueStore.remove(item.client_ref);
        syncedCount += 1;
      } catch (error) {
        const attempts = item.attempts + 1;

        if (isAuthFailure(error)) {
          this.queueStore.update(item.client_ref, {
            status: 'pending',
            attempts,
            lastError: 'Sesi kedaluwarsa (401). Silakan login ulang untuk melanjutkan sinkronisasi.',
            lastErrorStatus: 401,
          });
          abortedReason = 'unauthorized';
          break;
        }

        if (isNetworkFailure(error)) {
          this.queueStore.update(item.client_ref, {
            status: 'pending',
            attempts,
            lastError: error.message,
            lastErrorStatus: 0,
          });
          abortedReason = 'network';
          break;
        }

        const apiErr = error instanceof ApiException ? error : null;
        this.queueStore.update(item.client_ref, {
          status: 'failed',
          attempts,
          lastError: apiErr?.message ?? (error instanceof Error ? error.message : 'Sinkronisasi gagal'),
          lastErrorStatus: apiErr?.status ?? null,
          fieldErrors: apiErr?.fieldErrors,
        });
        failedCount += 1;
      }
    }

    const remainingItems = this.queueStore.getAll();
    return {
      syncedCount,
      failedCount,
      remainingCount: remainingItems.length,
      abortedReason,
      remainingItems,
    };
  }
}

export const syncService = new SyncService();
