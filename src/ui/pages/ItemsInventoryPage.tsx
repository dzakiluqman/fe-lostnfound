import { useState } from 'react';
import {
  Archive,
  Building2,
  ClipboardCheck,
  MapPin,
  MoveRight,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { ApiException } from '@/core/errors';
import type { ItemStatus, ItemType, LostFoundItem } from '@/core/types';
import { itemsRepository } from '@/data/itemsRepository';
import { securityRepository } from '@/data/securityRepository';
import { useAuth } from '@/state/AuthContext';
import { useNetworkSync } from '@/state/NetworkSyncContext';
import { useToast } from '@/state/ToastContext';
import { useAsyncResource } from '@/state/useAsyncResource';
import {
  GlassButton,
  GlassCard,
  ResourceStateFrame,
  StatusBadge,
  TypeBadge,
} from '../components/GlassPrimitives';
import { ItemActionsModal, type ItemActionMode } from '../components/ItemActionsModal';
import { formatDateTime } from '../utils/format';

export function ItemsInventoryPage({
  onGoToReport,
}: {
  onGoToReport: () => void;
}) {
  const { user } = useAuth();
  const { syncVersion } = useNetworkSync();
  const { pushToast } = useToast();

  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<ItemType | ''>('');
  const [statusFilter, setStatusFilter] = useState<ItemStatus | ''>('');
  const [postFilter, setPostFilter] = useState('');
  const [page, setPage] = useState(1);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [activeAction, setActiveAction] = useState<{
    item: LostFoundItem;
    mode: ItemActionMode;
  } | null>(null);

  const postsResource = useAsyncResource(
    () => securityRepository.listPosts(false),
    (posts) => posts.length === 0,
    [],
  );

  const itemsResource = useAsyncResource(
    () =>
      itemsRepository.listItems({
        search: appliedSearch || undefined,
        type: typeFilter || undefined,
        status: statusFilter || undefined,
        securityPostId: postFilter || undefined,
        page,
        limit: 12,
      }),
    (payload) => payload.items.length === 0,
    [appliedSearch, typeFilter, statusFilter, postFilter, page, syncVersion],
  );

  const posts = postsResource.data ?? [];
  const items = itemsResource.data?.items ?? [];
  const meta = itemsResource.data?.meta;

  const handleResetFilters = () => {
    setSearch('');
    setAppliedSearch('');
    setTypeFilter('');
    setStatusFilter('');
    setPostFilter('');
    setPage(1);
  };

  const handleCancelItem = async (item: LostFoundItem) => {
    if (cancellingId) return;
    setCancellingId(item.id);
    try {
      await itemsRepository.cancelItem(item.id);
      pushToast({ variant: 'success', title: 'Laporan barang dibatalkan' });
      await itemsResource.reload({ silent: true });
    } catch (error) {
      const msg = error instanceof ApiException ? error.message : 'Gagal membatalkan laporan.';
      pushToast({ variant: 'error', title: 'Gagal membatalkan laporan', description: msg });
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-semibold text-white">
            Inventaris & Monitoring Barang
          </h2>
          <p className="text-xs sm:text-sm text-slate-400">
            Pantau laporan kehilangan/temuan, catat intake pos satpam, relokasi loker, dan terbitkan BAST.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <GlassButton
            size="sm"
            variant="secondary"
            loading={itemsResource.isRefreshing}
            onClick={() => void itemsResource.reload()}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Muat Ulang
          </GlassButton>
          <GlassButton size="sm" onClick={onGoToReport}>
            + Laporan Baru
          </GlassButton>
        </div>
      </div>

      <GlassCard className="p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setAppliedSearch(search.trim());
          }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
        >
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama barang, lokasi, deskripsi..."
              className="glass-input w-full rounded-xl pl-9 pr-3 py-2 text-sm text-white placeholder:text-slate-500"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => {
              setPage(1);
              setTypeFilter(e.target.value as ItemType | '');
            }}
            className="glass-input rounded-xl px-3 py-2 text-sm text-white"
          >
            <option value="" className="bg-slate-900">Semua Tipe</option>
            <option value="found" className="bg-slate-900">Temuan (Found)</option>
            <option value="lost" className="bg-slate-900">Kehilangan (Lost)</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value as ItemStatus | '');
            }}
            className="glass-input rounded-xl px-3 py-2 text-sm text-white"
          >
            <option value="" className="bg-slate-900">Semua Status</option>
            <option value="active" className="bg-slate-900">Aktif</option>
            <option value="stored_at_security" className="bg-slate-900">Disimpan di Pos</option>
            <option value="in_claim_process" className="bg-slate-900">Proses Uji Klaim</option>
            <option value="resolved" className="bg-slate-900">Selesai (BAST)</option>
            <option value="cancelled" className="bg-slate-900">Dibatalkan</option>
          </select>

          <div className="flex gap-2">
            <select
              value={postFilter}
              onChange={(e) => {
                setPage(1);
                setPostFilter(e.target.value);
              }}
              className="glass-input flex-1 min-w-0 rounded-xl px-3 py-2 text-sm text-white"
            >
              <option value="" className="bg-slate-900">Semua Pos</option>
              {posts.map((post) => (
                <option key={post.id} value={post.id} className="bg-slate-900">
                  {post.postName}
                </option>
              ))}
            </select>
            <GlassButton type="submit" size="sm" variant="secondary">
              Cari
            </GlassButton>
          </div>
        </form>
      </GlassCard>

      <ResourceStateFrame
        status={itemsResource.status}
        error={itemsResource.error}
        errorStatus={itemsResource.errorStatus}
        isFromCache={itemsResource.isFromCache}
        savedAt={itemsResource.savedAt}
        isRefreshing={itemsResource.isRefreshing}
        onRefresh={() => void itemsResource.reload()}
        emptyTitle="Belum Ada Laporan Barang"
        emptyDescription="Tidak ditemukan barang yang sesuai filter saat ini. Anda dapat mereset filter atau membuat laporan barang baru."
        emptyAction={
          <div className="flex gap-2">
            <GlassButton variant="secondary" size="sm" onClick={handleResetFilters}>
              Reset Filter
            </GlassButton>
            <GlassButton size="sm" onClick={onGoToReport}>
              Buat Laporan
            </GlassButton>
          </div>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {items.map((item) => {
            const canCancel =
              item.status === 'active' &&
              (item.reporterId === user?.id ||
                user?.role === 'admin_satpam' ||
                user?.role === 'superadmin');

            return (
              <GlassCard key={item.id} interactive className="p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      <TypeBadge type={item.type} />
                      <StatusBadge status={item.status} />
                    </div>
                    <span className="text-[11px] font-mono text-slate-400">
                      {item.id.slice(0, 8)}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base font-semibold text-white leading-snug">
                      {item.title}
                    </h3>
                    {item.description ? (
                      <p className="mt-1 text-xs text-slate-300 line-clamp-2">
                        {item.description}
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-300">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 text-sky-300 shrink-0" />
                      <span className="truncate">{item.location}</span>
                    </div>
                    {item.securityPost ? (
                      <div className="flex items-center gap-2">
                        <Building2 className="h-3.5 w-3.5 text-indigo-300 shrink-0" />
                        <span className="truncate">{item.securityPost.postName}</span>
                      </div>
                    ) : null}
                    {item.storageLockerNumber ? (
                      <div className="flex items-center gap-2">
                        <Archive className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
                        <span className="font-mono text-emerald-200">
                          Loker {item.storageLockerNumber}
                        </span>
                      </div>
                    ) : null}
                  </div>

                  <div className="border-t border-white/10 pt-2.5 flex items-center justify-between text-[11px] text-slate-400">
                    <span>Pelapor: {item.reporter?.fullName ?? 'Anonim'}</span>
                    <span>{formatDateTime(item.createdAt)}</span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {item.status === 'active' ? (
                    <GlassButton
                      size="sm"
                      variant="secondary"
                      onClick={() => setActiveAction({ item, mode: 'intake' })}
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Intake Pos
                    </GlassButton>
                  ) : null}

                  {item.status === 'stored_at_security' || item.status === 'in_claim_process' ? (
                    <>
                      <GlassButton
                        size="sm"
                        variant="secondary"
                        onClick={() => setActiveAction({ item, mode: 'relocate' })}
                      >
                        <MoveRight className="h-3.5 w-3.5" />
                        Relokasi
                      </GlassButton>
                      <GlassButton
                        size="sm"
                        variant="secondary"
                        onClick={() => setActiveAction({ item, mode: 'claim_status' })}
                      >
                        Uji Klaim
                      </GlassButton>
                      <GlassButton
                        size="sm"
                        onClick={() => setActiveAction({ item, mode: 'bast' })}
                      >
                        <ClipboardCheck className="h-3.5 w-3.5" />
                        Terbitkan BAST
                      </GlassButton>
                    </>
                  ) : null}

                  {canCancel ? (
                    <GlassButton
                      size="sm"
                      variant="danger"
                      loading={cancellingId === item.id}
                      onClick={() => void handleCancelItem(item)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Batalkan
                    </GlassButton>
                  ) : null}
                </div>
              </GlassCard>
            );
          })}
        </div>

        {meta && meta.totalPages > 1 ? (
          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-slate-400">
              Halaman {meta.page} dari {meta.totalPages} ({meta.total} total)
            </span>
            <div className="flex gap-2">
              <GlassButton
                size="sm"
                variant="secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Sebelumnya
              </GlassButton>
              <GlassButton
                size="sm"
                variant="secondary"
                disabled={page >= meta.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Berikutnya
              </GlassButton>
            </div>
          </div>
        ) : null}
      </ResourceStateFrame>

      {activeAction ? (
        <ItemActionsModal
          item={activeAction.item}
          mode={activeAction.mode}
          posts={posts}
          onClose={() => setActiveAction(null)}
          onCompleted={() => void itemsResource.reload({ silent: true })}
        />
      ) : null}
    </div>
  );
}
