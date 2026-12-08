import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Archive,
  Building2,
  ClipboardCheck,
  Eye,
  ImageOff,
  MapPin,
  MessageSquare,
  MoveRight,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { ApiException } from '@/core/errors';
import type { ItemStatus, ItemType, LostFoundItem } from '@/core/types';
import { chatRepository } from '@/data/chatRepository';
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
import { ItemDetailModal } from '../components/ItemDetailModal';
import { formatDateTime, isSecurityOfficer } from '../utils/format';

function ItemCardPhoto({
  src,
  title,
  onOpenDetail,
}: {
  src?: string | null;
  title: string;
  onOpenDetail: () => void;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <button
        type="button"
        onClick={onOpenDetail}
        className="w-full aspect-[16/10] rounded-md border border-dashed border-neutral-200 bg-neutral-50 editorial-grid px-4 py-3 flex flex-col items-center justify-center gap-1.5 text-center hover:border-neutral-300 transition-colors cursor-pointer focus:outline-none focus:ring-1 focus:ring-neutral-950"
        aria-label={`Lihat detail ${title}`}
      >
        <ImageOff className="h-4 w-4 text-neutral-400 shrink-0" />
        <span className="text-xs sm:text-sm font-semibold tracking-tight text-neutral-800 line-clamp-2">
          {title}
        </span>
        {failed ? (
          <span className="text-[10px] text-neutral-400">Foto gagal dimuat</span>
        ) : null}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onOpenDetail}
      className="group block w-full aspect-[16/10] rounded-md border border-neutral-200 bg-neutral-100 overflow-hidden cursor-pointer focus:outline-none focus:ring-1 focus:ring-neutral-950"
      aria-label={`Lihat detail foto ${title}`}
    >
      <img
        src={src}
        alt={title}
        loading="lazy"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
      />
    </button>
  );
}

export function ItemsInventoryPage({
  onGoToReport,
  onOpenChatRoom,
  onOpenItemChats,
}: {
  onGoToReport: () => void;
  onOpenChatRoom: (roomId: string) => void;
  onOpenItemChats: (itemId: string) => void;
}) {
  const { user } = useAuth();
  const officer = isSecurityOfficer(user?.role);
  const { syncVersion } = useNetworkSync();
  const { pushToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const appliedSearch = searchParams.get('search') ?? '';
  const typeFilter = (searchParams.get('type') as ItemType | null) ?? '';
  const statusFilter = (searchParams.get('status') as ItemStatus | null) ?? '';
  const postFilter = searchParams.get('post') ?? '';
  const rawPage = Number(searchParams.get('page') ?? '1');
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const detailItemId = searchParams.get('item');

  const [search, setSearch] = useState(appliedSearch);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [openingChatItemId, setOpeningChatItemId] = useState<string | null>(null);
  const [activeAction, setActiveAction] = useState<{
    item: LostFoundItem;
    mode: ItemActionMode;
  } | null>(null);

  useEffect(() => {
    setSearch(appliedSearch);
  }, [appliedSearch]);

  const updateQuery = (mutator: (next: URLSearchParams) => void) => {
    const next = new URLSearchParams(searchParams);
    mutator(next);
    setSearchParams(next);
  };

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

  const detailItem: LostFoundItem | null = useMemo(() => {
    if (!detailItemId) return null;
    const found = items.find((item) => item.id === detailItemId);
    if (found) return found;
    return {
      id: detailItemId,
      title: 'Memuat detail barang...',
      type: 'found',
      status: 'active',
      location: '—',
      createdAt: '',
      updatedAt: '',
    };
  }, [detailItemId, items]);

  const handleResetFilters = () => {
    setSearch('');
    setSearchParams(new URLSearchParams());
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

  const handleOpenChat = async (item: LostFoundItem) => {
    if (openingChatItemId) return;
    setOpeningChatItemId(item.id);
    try {
      const room = await chatRepository.createOrGetRoom(item.id);
      onOpenChatRoom(room.id);
    } catch (error) {
      const msg = error instanceof ApiException ? error.message : 'Gagal membuka obrolan.';
      pushToast({ variant: 'error', title: 'Tidak dapat menghubungi pelapor', description: msg });
    } finally {
      setOpeningChatItemId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-neutral-200 pb-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-neutral-950">
            {officer ? 'Inventaris & Intake Barang' : 'Beranda Barang Kampus'}
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-neutral-600">
            {officer
              ? 'Daftar laporan barang, konfirmasi penerimaan fisik di pos, relokasi loker, dan penerbitan BAST.'
              : 'Telusuri daftar barang temuan dan kehilangan di lingkungan kampus.'}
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

      <GlassCard className="p-3.5 bg-neutral-50">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateQuery((next) => {
              const trimmed = search.trim();
              if (trimmed) {
                next.set('search', trimmed);
              } else {
                next.delete('search');
              }
              next.delete('page');
            });
          }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5"
        >
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-neutral-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama barang, lokasi, deskripsi..."
              className="op-input w-full rounded-md pl-9 pr-3 py-2 text-xs sm:text-sm placeholder:text-neutral-400"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => {
              const val = e.target.value;
              updateQuery((next) => {
                if (val) next.set('type', val);
                else next.delete('type');
                next.delete('page');
              });
            }}
            className="op-input rounded-md px-3 py-2 text-xs sm:text-sm"
          >
            <option value="">Semua Tipe</option>
            <option value="found">Barang Temuan</option>
            <option value="lost">Barang Kehilangan</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              const val = e.target.value;
              updateQuery((next) => {
                if (val) next.set('status', val);
                else next.delete('status');
                next.delete('page');
              });
            }}
            className="op-input rounded-md px-3 py-2 text-xs sm:text-sm"
          >
            <option value="">Semua Status</option>
            <option value="active">Aktif</option>
            <option value="stored_at_security">Disimpan di Pos</option>
            <option value="in_claim_process">Proses Uji Klaim</option>
            <option value="resolved">Selesai (BAST)</option>
            <option value="cancelled">Dibatalkan</option>
          </select>

          <div className="flex gap-2">
            <select
              value={postFilter}
              onChange={(e) => {
                const val = e.target.value;
                updateQuery((next) => {
                  if (val) next.set('post', val);
                  else next.delete('post');
                  next.delete('page');
                });
              }}
              className="op-input flex-1 min-w-0 rounded-md px-3 py-2 text-xs sm:text-sm"
            >
              <option value="">Semua Pos</option>
              {posts.map((post) => (
                <option key={post.id} value={post.id}>
                  {post.postName}
                </option>
              ))}
            </select>
            <GlassButton type="submit" size="sm" variant="primary">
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
        emptyDescription="Tidak ditemukan barang yang sesuai filter saat ini. Reset filter atau buat laporan baru."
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
            const ownerId = item.userId ?? item.reporterId;
            const isOwnItem = Boolean(user?.id && ownerId === user.id);
            const canStartChat =
              !isOwnItem && item.status !== 'resolved' && item.status !== 'cancelled';
            const postName = item.securityPost?.postName ?? item.securityPostName;
            const reporterLabel = item.reporter?.fullName ?? item.reporterName ?? 'Anonim';
            const photoUrl = item.imageUrl?.trim() || null;
            const openItemDetail = () =>
              updateQuery((next) => {
                next.set('item', item.id);
              });
            const canCancel =
              item.status === 'active' &&
              (isOwnItem ||
                user?.role === 'admin_satpam' ||
                user?.role === 'superadmin');

            return (
              <GlassCard
                key={item.id}
                interactive
                className="p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      <TypeBadge type={item.type} />
                      <StatusBadge status={item.status} />
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-neutral-500">
                      #{item.id.slice(0, 8)}
                    </span>
                  </div>

                  <ItemCardPhoto
                    src={photoUrl}
                    title={item.title}
                    onOpenDetail={openItemDetail}
                  />

                  <div>
                    <h3 className="text-sm sm:text-base font-semibold tracking-tight text-neutral-950 leading-snug">
                      {item.title}
                    </h3>
                    {item.description ? (
                      <p className="mt-1 text-xs text-neutral-600 line-clamp-2">
                        {item.description}
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-1.5 text-xs text-neutral-700 pt-1">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 text-neutral-500 shrink-0" />
                      <span className="truncate">{item.location}</span>
                    </div>
                    {postName ? (
                      <div className="flex items-center gap-2">
                        <Building2 className="h-3.5 w-3.5 text-neutral-500 shrink-0" />
                        <span className="truncate">{postName}</span>
                      </div>
                    ) : null}
                    {item.storageLockerNumber ? (
                      <div className="flex items-center gap-2">
                        <Archive className="h-3.5 w-3.5 text-neutral-950 shrink-0" />
                        <span className="font-mono font-medium tabular-nums text-neutral-950">
                          Loker {item.storageLockerNumber}
                        </span>
                      </div>
                    ) : null}
                  </div>

                  <div className="border-t border-neutral-100 pt-2.5 flex items-center justify-between text-[11px] text-neutral-500">
                    <span className="truncate max-w-[140px]">
                      Pelapor: {reporterLabel}
                    </span>
                    <span className="tabular-nums">{formatDateTime(item.createdAt)}</span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-2 border-t border-neutral-100">
                  <GlassButton
                    size="sm"
                    variant="secondary"
                    onClick={openItemDetail}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Detail
                  </GlassButton>

                  {canStartChat ? (
                    <GlassButton
                      size="sm"
                      variant={officer ? 'secondary' : 'primary'}
                      loading={openingChatItemId === item.id}
                      onClick={() => void handleOpenChat(item)}
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      Hubungi
                    </GlassButton>
                  ) : isOwnItem && item.status !== 'resolved' && item.status !== 'cancelled' ? (
                    <GlassButton
                      size="sm"
                      variant="secondary"
                      onClick={() => onOpenItemChats(item.id)}
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      Obrolan Masuk
                    </GlassButton>
                  ) : null}

                  {officer && item.status === 'active' ? (
                    <GlassButton
                      size="sm"
                      variant="primary"
                      onClick={() => setActiveAction({ item, mode: 'intake' })}
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Intake Pos
                    </GlassButton>
                  ) : null}

                  {officer &&
                  (item.status === 'stored_at_security' || item.status === 'in_claim_process') ? (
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
                        variant="primary"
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
          <div className="flex items-center justify-between pt-3 border-t border-neutral-200">
            <span className="text-xs text-neutral-600 tabular-nums">
              Halaman {meta.page} dari {meta.totalPages} ({meta.total} total)
            </span>
            <div className="flex gap-2">
              <GlassButton
                size="sm"
                variant="secondary"
                disabled={page <= 1}
                onClick={() =>
                  updateQuery((next) => {
                    const prevPage = Math.max(1, page - 1);
                    if (prevPage === 1) next.delete('page');
                    else next.set('page', String(prevPage));
                  })
                }
              >
                Sebelumnya
              </GlassButton>
              <GlassButton
                size="sm"
                variant="secondary"
                disabled={page >= meta.totalPages}
                onClick={() =>
                  updateQuery((next) => {
                    next.set('page', String(page + 1));
                  })
                }
              >
                Berikutnya
              </GlassButton>
            </div>
          </div>
        ) : null}
      </ResourceStateFrame>

      {detailItem ? (
        <ItemDetailModal
          item={detailItem}
          onClose={() =>
            updateQuery((next) => {
              next.delete('item');
            })
          }
          onTriggerAction={(targetItem, mode) => setActiveAction({ item: targetItem, mode })}
          onOpenChatRoom={onOpenChatRoom}
          onOpenItemChats={onOpenItemChats}
        />
      ) : null}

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
