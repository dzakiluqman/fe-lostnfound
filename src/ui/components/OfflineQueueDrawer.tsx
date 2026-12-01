import { AlertCircle, CloudUpload, RefreshCw, Trash2, X } from 'lucide-react';
import { useNetworkSync } from '@/state/NetworkSyncContext';
import { formatDateTime } from '../utils/format';
import { GlassButton, GlassCard } from './GlassPrimitives';

export function OfflineQueueDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const {
    queue,
    isOnline,
    isSyncing,
    lastSyncAt,
    syncNow,
    discardQueueItem,
  } = useNetworkSync();

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-neutral-950/35 backdrop-blur-[2px]">
      <div className="h-full w-full max-w-md border-l border-neutral-200 bg-white flex flex-col">
        <div className="flex items-center justify-between border-b border-neutral-200 bg-neutral-50 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-neutral-950">
              Antrean Tulis Offline
            </h2>
            <p className="mt-0.5 text-xs text-neutral-600 tabular-nums">
              {queue.length} item tersimpan • Sinkron terakhir: {formatDateTime(lastSyncAt)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-neutral-500 hover:bg-neutral-200/70 hover:text-neutral-950 cursor-pointer"
            aria-label="Tutup panel antrean"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-neutral-200 px-5 py-3 flex items-center justify-between gap-3 bg-white">
          <div className="text-xs text-neutral-600">
            Koneksi:{' '}
            <span className="font-semibold text-neutral-950">
              {isOnline ? 'Online' : 'Offline'}
            </span>
          </div>
          <GlassButton
            size="sm"
            loading={isSyncing}
            disabled={queue.length === 0}
            onClick={() => void syncNow()}
          >
            <CloudUpload className="h-3.5 w-3.5" />
            Sinkronkan Semua
          </GlassButton>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-white">
          {queue.length === 0 ? (
            <GlassCard className="p-8 text-center bg-neutral-50 text-xs sm:text-sm text-neutral-600">
              Tidak ada transaksi tulis yang menunggu sinkronisasi.
            </GlassCard>
          ) : (
            queue.map((item) => (
              <GlassCard key={item.client_ref} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-neutral-950 truncate">{item.label}</p>
                    <p className="mt-0.5 text-[11px] font-mono text-neutral-500 truncate">
                      {item.method} {item.endpoint}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded border px-2 py-0.5 text-[11px] font-medium ${
                      item.status === 'failed'
                        ? 'bg-neutral-950 text-white border-neutral-950'
                        : item.status === 'syncing'
                          ? 'bg-neutral-200 text-neutral-950 border-neutral-400'
                          : 'bg-neutral-50 text-neutral-800 border-neutral-300'
                    }`}
                  >
                    {item.status === 'failed'
                      ? 'Gagal / Konflik'
                      : item.status === 'syncing'
                        ? 'Menyinkronkan'
                        : 'Menunggu'}
                  </span>
                </div>

                <div className="rounded bg-neutral-50 border border-neutral-200 px-2.5 py-1.5 text-[11px] font-mono text-neutral-700 break-all">
                  client_ref: {item.client_ref}
                </div>

                <div className="text-[11px] text-neutral-500 tabular-nums">
                  Dibuat: {formatDateTime(item.createdAt)} • Percobaan: {item.attempts}
                </div>

                {item.lastError ? (
                  <div className="rounded-md border border-neutral-950 border-l-4 op-striped-alert bg-neutral-50 p-2.5 text-xs text-neutral-950 flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <div className="space-y-1 min-w-0">
                      <p className="font-medium">
                        {item.lastErrorStatus ? (
                          <span className="font-mono mr-1">[HTTP {item.lastErrorStatus}]</span>
                        ) : null}
                        {item.lastError}
                      </p>
                      {item.fieldErrors && Object.keys(item.fieldErrors).length > 0 ? (
                        <ul className="list-disc pl-4 text-[11px] text-neutral-700">
                          {Object.entries(item.fieldErrors).map(([field, msgs]) => (
                            <li key={field}>
                              <span className="font-mono">{field}</span>: {msgs.join(', ')}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-100">
                  <GlassButton
                    size="sm"
                    variant="danger"
                    disabled={isSyncing}
                    onClick={() => discardQueueItem(item.client_ref)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Buang
                  </GlassButton>
                  <GlassButton
                    size="sm"
                    variant="secondary"
                    loading={isSyncing && item.status === 'syncing'}
                    disabled={isSyncing}
                    onClick={() => void syncNow(item.client_ref)}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Coba Ulang
                  </GlassButton>
                </div>
              </GlassCard>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
