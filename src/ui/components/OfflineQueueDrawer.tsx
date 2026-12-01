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
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-950/65 backdrop-blur-sm">
      <div className="glass-surface h-full w-full max-w-md border-l border-white/15 p-5 flex flex-col">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div>
            <h2 className="text-base font-semibold text-white">Antrean Tulis Offline</h2>
            <p className="text-xs text-slate-400">
              {queue.length} item tersimpan • Terakhir sinkron: {formatDateTime(lastSyncAt)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label="Tutup panel antrean"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="text-xs text-slate-300">
            Status jaringan:{' '}
            <span className={isOnline ? 'text-emerald-300 font-medium' : 'text-amber-300 font-medium'}>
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

        <div className="mt-4 flex-1 overflow-y-auto space-y-3 pr-1">
          {queue.length === 0 ? (
            <GlassCard className="p-6 text-center text-sm text-slate-400">
              Tidak ada transaksi tulis yang menunggu sinkronisasi.
            </GlassCard>
          ) : (
            queue.map((item) => (
              <GlassCard key={item.client_ref} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-white">{item.label}</p>
                    <p className="text-xs font-mono text-slate-400">
                      {item.method} {item.endpoint}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium border ${
                      item.status === 'failed'
                        ? 'bg-rose-500/15 text-rose-200 border-rose-400/35'
                        : item.status === 'syncing'
                          ? 'bg-sky-500/15 text-sky-200 border-sky-400/35'
                          : 'bg-amber-500/15 text-amber-200 border-amber-400/35'
                    }`}
                  >
                    {item.status === 'failed'
                      ? 'Gagal / Konflik'
                      : item.status === 'syncing'
                        ? 'Menyinkronkan'
                        : 'Menunggu'}
                  </span>
                </div>

                <div className="text-[11px] font-mono text-slate-400">
                  client_ref: {item.client_ref}
                </div>
                <div className="text-[11px] text-slate-400">
                  Dibuat: {formatDateTime(item.createdAt)} • Percobaan: {item.attempts}
                </div>

                {item.lastError ? (
                  <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 p-2.5 text-xs text-rose-200 flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-300" />
                    <div className="space-y-1">
                      <p>
                        {item.lastErrorStatus ? `[HTTP ${item.lastErrorStatus}] ` : ''}
                        {item.lastError}
                      </p>
                      {item.fieldErrors && Object.keys(item.fieldErrors).length > 0 ? (
                        <ul className="list-disc pl-4 text-[11px] text-rose-200/90">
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

                <div className="flex items-center justify-end gap-2 pt-1">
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
