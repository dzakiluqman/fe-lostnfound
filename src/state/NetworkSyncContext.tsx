import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { writeQueueStore } from '@/core/storage';
import type { OfflineWriteItem } from '@/core/types';
import { syncService, type SyncRunResult } from '@/data/syncService';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

interface NetworkSyncContextValue {
  isOnline: boolean;
  queue: OfflineWriteItem[];
  pendingCount: number;
  failedCount: number;
  isSyncing: boolean;
  lastSyncAt: string | null;
  syncVersion: number;
  refreshQueue: () => void;
  syncNow: (onlyClientRef?: string) => Promise<SyncRunResult>;
  discardQueueItem: (clientRef: string) => void;
  clearQueue: () => void;
}

const NetworkSyncContext = createContext<NetworkSyncContextValue | null>(null);

export function NetworkSyncProvider({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const { pushToast } = useToast();

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [queue, setQueue] = useState<OfflineWriteItem[]>(() => writeQueueStore.getAll());
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [syncVersion, setSyncVersion] = useState(0);

  const refreshQueue = useCallback(() => {
    setQueue(writeQueueStore.getAll());
  }, []);

  const syncNow = useCallback(
    async (onlyClientRef?: string): Promise<SyncRunResult> => {
      const current = writeQueueStore.getAll();
      if (current.length === 0) {
        return {
          syncedCount: 0,
          failedCount: 0,
          remainingCount: 0,
          abortedReason: 'none',
          remainingItems: [],
        };
      }

      setIsSyncing(true);
      try {
        const result = await syncService.syncPending(onlyClientRef);
        setQueue(result.remainingItems);
        setLastSyncAt(new Date().toISOString());

        if (result.syncedCount > 0) {
          setSyncVersion((v) => v + 1);
          pushToast({
            variant: 'success',
            title: `${result.syncedCount} antrean berhasil disinkronkan`,
            description:
              result.remainingCount > 0
                ? `${result.remainingCount} item masih tersisa di antrean.`
                : 'Seluruh perubahan offline telah masuk ke server.',
          });
        }

        if (result.abortedReason === 'unauthorized') {
          pushToast({
            variant: 'warning',
            title: 'Sinkronisasi dijeda sementara',
            description: 'Antrean Anda tetap aman tersimpan. Silakan masuk ulang untuk melanjutkan.',
          });
        } else if (result.failedCount > 0) {
          pushToast({
            variant: 'error',
            title: `${result.failedCount} item gagal disinkronkan`,
            description: 'Periksa pesan galat pada panel antrean untuk mencoba ulang atau membuang item.',
          });
        }

        return result;
      } finally {
        setIsSyncing(false);
      }
    },
    [pushToast],
  );

  const discardQueueItem = useCallback(
    (clientRef: string) => {
      const remaining = syncService.discardItem(clientRef);
      setQueue(remaining);
      pushToast({
        variant: 'info',
        title: 'Item antrean dibuang',
      });
    },
    [pushToast],
  );

  const clearQueue = useCallback(() => {
    writeQueueStore.clear();
    setQueue([]);
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (status === 'authenticated' && writeQueueStore.getAll().length > 0) {
        void syncNow();
      }
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    const handleFocusOrVisible = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.onLine && status === 'authenticated') {
        if (writeQueueStore.getAll().some((item) => item.status === 'pending')) {
          void syncNow();
        }
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('focus', handleFocusOrVisible);
    document.addEventListener('visibilitychange', handleFocusOrVisible);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('focus', handleFocusOrVisible);
      document.removeEventListener('visibilitychange', handleFocusOrVisible);
    };
  }, [status, syncNow]);

  const pendingCount = useMemo(() => queue.length, [queue]);
  const failedCount = useMemo(() => queue.filter((item) => item.status === 'failed').length, [queue]);

  return (
    <NetworkSyncContext.Provider
      value={{
        isOnline,
        queue,
        pendingCount,
        failedCount,
        isSyncing,
        lastSyncAt,
        syncVersion,
        refreshQueue,
        syncNow,
        discardQueueItem,
        clearQueue,
      }}
    >
      {children}
    </NetworkSyncContext.Provider>
  );
}

export function useNetworkSync(): NetworkSyncContextValue {
  const ctx = useContext(NetworkSyncContext);
  if (!ctx) {
    throw new Error('useNetworkSync must be used within NetworkSyncProvider');
  }
  return ctx;
}
