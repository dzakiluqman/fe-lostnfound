import { useState } from 'react';
import {
  Archive,
  Building2,
  ClipboardCheck,
  Clock,
  ExternalLink,
  ImageOff,
  MapPin,
  MessageSquare,
  MoveRight,
  Phone,
  RefreshCw,
  ShieldAlert,
  Tag,
  User,
  X,
} from 'lucide-react';
import { ApiException } from '@/core/errors';
import type { LostFoundItem } from '@/core/types';
import { chatRepository } from '@/data/chatRepository';
import { itemsRepository } from '@/data/itemsRepository';
import { useAuth } from '@/state/AuthContext';
import { useToast } from '@/state/ToastContext';
import { useAsyncResource } from '@/state/useAsyncResource';
import { formatDateTime, isSecurityOfficer } from '../utils/format';
import {
  GlassButton,
  GlassCard,
  OfflineCacheBanner,
  StatusBadge,
  TypeBadge,
} from './GlassPrimitives';
import type { ItemActionMode } from './ItemActionsModal';

export function ItemDetailModal({
  item,
  onClose,
  onTriggerAction,
  onOpenChatRoom,
  onOpenItemChats,
}: {
  item: LostFoundItem;
  onClose: () => void;
  onTriggerAction: (item: LostFoundItem, mode: ItemActionMode) => void;
  onOpenChatRoom: (roomId: string) => void;
  onOpenItemChats: (itemId: string) => void;
}) {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const [imageFailed, setImageFailed] = useState(false);
  const [openingChat, setOpeningChat] = useState(false);

  const officer = isSecurityOfficer(user?.role);

  const detailResource = useAsyncResource(
    () => itemsRepository.getItem(item.id),
    (data) => !data,
    [item.id],
  );

  const detail = detailResource.data ?? item;
  const ownerId = detail.userId ?? detail.reporterId;
  const isOwnItem = Boolean(user?.id && ownerId === user.id);
  const canStartChat =
    !isOwnItem && detail.status !== 'resolved' && detail.status !== 'cancelled';

  const reporterName = detail.reporter?.fullName ?? detail.reporterName ?? 'Anonim';
  const reporterType = detail.reporter?.userType ?? detail.reporterUserType ?? null;
  const reporterUnit = detail.reporter?.facultyOrUnit ?? detail.reporterUnit ?? null;
  const reporterPhone = detail.contactInfo ?? detail.reporter?.phoneNumber ?? null;
  const postName = detail.securityPost?.postName ?? detail.securityPostName ?? null;
  const postLocation =
    detail.securityPost?.locationDescription ?? detail.securityPostLocation ?? null;
  const postPhone = detail.securityPost?.phoneExtension ?? detail.securityPostPhone ?? null;

  const handleOpenChat = async () => {
    if (openingChat) return;
    setOpeningChat(true);
    try {
      const room = await chatRepository.createOrGetRoom(detail.id);
      onClose();
      onOpenChatRoom(room.id);
    } catch (error) {
      const msg = error instanceof ApiException ? error.message : 'Gagal membuka ruang obrolan.';
      pushToast({ variant: 'error', title: 'Tidak dapat membuka obrolan', description: msg });
    } finally {
      setOpeningChat(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/50 p-4 backdrop-blur-[2px] overflow-y-auto">
      <GlassCard className="w-full max-w-2xl my-6 overflow-hidden flex flex-col max-h-[90dvh]">
        <div className="flex items-start justify-between gap-3 border-b border-neutral-200 bg-neutral-50 px-6 py-4 shrink-0">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <TypeBadge type={detail.type} />
              <StatusBadge status={detail.status} />
              <span className="font-mono text-[11px] tabular-nums text-neutral-500">
                #{detail.id.slice(0, 8)}
              </span>
            </div>
            <h3 className="text-base sm:text-lg font-semibold tracking-tight text-neutral-950 leading-snug">
              {detail.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-neutral-500 hover:bg-neutral-200/70 hover:text-neutral-950 cursor-pointer shrink-0"
            aria-label="Tutup detail laporan"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-white">
          {detailResource.isFromCache ? (
            <OfflineCacheBanner
              savedAt={detailResource.savedAt}
              onRefresh={() => void detailResource.reload()}
              isRefreshing={detailResource.isRefreshing}
            />
          ) : null}

          {detailResource.status === 'failure' ? (
            <div className="rounded-md border border-neutral-950 border-l-4 op-striped-alert bg-neutral-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-neutral-950 font-medium">
                {detailResource.error ?? 'Gagal memuat detail lengkap dari server. Menampilkan ringkasan kartu.'}
              </p>
              <GlassButton
                size="sm"
                variant="secondary"
                loading={detailResource.isRefreshing}
                onClick={() => void detailResource.reload()}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Coba Lagi
              </GlassButton>
            </div>
          ) : null}

          {detail.imageUrl && !imageFailed ? (
            <div className="rounded-lg border border-neutral-200 bg-neutral-50 overflow-hidden">
              <img
                src={detail.imageUrl}
                alt={detail.title}
                onError={() => setImageFailed(true)}
                className="w-full max-h-72 object-contain bg-neutral-100"
              />
              <div className="border-t border-neutral-200 px-3.5 py-2 flex items-center justify-between text-xs text-neutral-600 bg-white">
                <span>Lampiran Foto Barang</span>
                <a
                  href={detail.imageUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-neutral-950 hover:underline"
                >
                  Buka Gambar Asli
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-neutral-200 bg-neutral-50 py-6 px-4 flex flex-col items-center justify-center gap-1.5 text-neutral-500">
              <ImageOff className="h-5 w-5" />
              <span className="text-xs">
                {imageFailed ? 'Gambar gagal dimuat.' : 'Tidak ada lampiran foto barang.'}
              </span>
              {detail.imageUrl ? (
                <a
                  href={detail.imageUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-neutral-950 underline"
                >
                  Coba Buka Tautan Gambar
                  <ExternalLink className="h-3 w-3" />
                </a>
              ) : null}
            </div>
          )}

          <div className="rounded-lg border border-neutral-200 divide-y divide-neutral-200">
            <div className="p-4 space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                Rincian Barang & Lokasi
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="flex items-start gap-2 text-neutral-700">
                  <MapPin className="h-3.5 w-3.5 text-neutral-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-neutral-500">Lokasi Kejadian / Temuan</p>
                    <p className="font-medium text-neutral-950">{detail.location}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2 text-neutral-700">
                  <Tag className="h-3.5 w-3.5 text-neutral-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-neutral-500">Kategori</p>
                    <p className="font-medium text-neutral-950">{detail.category ?? '—'}</p>
                  </div>
                </div>
              </div>
              <div className="pt-1 text-xs">
                <p className="text-neutral-500 mb-0.5">Deskripsi</p>
                <p className="text-neutral-900 leading-relaxed whitespace-pre-line">
                  {detail.description || 'Tidak ada deskripsi tambahan.'}
                </p>
              </div>
            </div>

            <div className="p-4 space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                Informasi Pelapor & Kontak
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="flex items-start gap-2">
                  <User className="h-3.5 w-3.5 text-neutral-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-neutral-500">Nama Pelapor</p>
                    <p className="font-semibold text-neutral-950">{reporterName}</p>
                    <p className="text-neutral-600 mt-0.5">
                      {[reporterType, reporterUnit].filter(Boolean).join(' • ') || '—'}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Phone className="h-3.5 w-3.5 text-neutral-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-neutral-500">Nomor / Info Kontak</p>
                    <p className="font-medium tabular-nums text-neutral-950">
                      {detailResource.status === 'loading' && !reporterPhone
                        ? 'Memuat kontak...'
                        : reporterPhone || 'Tidak dicantumkan'}
                    </p>
                    {detail.reporter?.identityNumber ? (
                      <p className="text-neutral-600 tabular-nums mt-0.5">
                        ID: {detail.reporter.identityNumber}
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>

            <div className="p-4 space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                Status Pos Satpam & Loker
              </p>
              {postName || detail.storageLockerNumber ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="flex items-start gap-2">
                    <Building2 className="h-3.5 w-3.5 text-neutral-500 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-neutral-500">Pos Satpam</p>
                      <p className="font-medium text-neutral-950">{postName ?? '—'}</p>
                      {postLocation ? (
                        <p className="text-neutral-600 mt-0.5">{postLocation}</p>
                      ) : null}
                      {postPhone ? (
                        <p className="font-mono text-[11px] tabular-nums text-neutral-700 mt-0.5">
                          Ext. {postPhone}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Archive className="h-3.5 w-3.5 text-neutral-950 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-neutral-500">Nomor Loker & Intake</p>
                      <p className="font-mono font-semibold tabular-nums text-neutral-950">
                        {detail.storageLockerNumber ? `Loker ${detail.storageLockerNumber}` : '—'}
                      </p>
                      {detail.securityReceivedAt ? (
                        <p className="text-neutral-600 tabular-nums mt-0.5">
                          Diterima: {formatDateTime(detail.securityReceivedAt)}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-neutral-600">
                  Belum tercatat disimpan di Pos Satpam.
                </p>
              )}
            </div>

            <div className="p-4 bg-neutral-50/70 space-y-1.5 text-xs">
              <div className="flex items-center gap-2 text-neutral-600">
                <Clock className="h-3.5 w-3.5 text-neutral-500 shrink-0" />
                <span className="tabular-nums">
                  Dilaporkan: <strong className="text-neutral-950 font-medium">{formatDateTime(detail.createdAt)}</strong>
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-500 pl-5">
                <span className="tabular-nums">Diperbarui: {formatDateTime(detail.updatedAt)}</span>
                <span className="font-mono">#{detail.id.slice(0, 8)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-neutral-200 bg-neutral-50 px-6 py-3.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap gap-1.5">
            {canStartChat ? (
              <GlassButton
                size="sm"
                variant="primary"
                loading={openingChat}
                onClick={() => void handleOpenChat()}
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Hubungi
              </GlassButton>
            ) : isOwnItem && detail.status !== 'resolved' && detail.status !== 'cancelled' ? (
              <GlassButton
                size="sm"
                variant="secondary"
                onClick={() => {
                  onClose();
                  onOpenItemChats(detail.id);
                }}
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Obrolan Masuk
              </GlassButton>
            ) : null}

            {officer && detail.status === 'active' ? (
              <GlassButton
                size="sm"
                variant="primary"
                onClick={() => {
                  onClose();
                  onTriggerAction(detail, 'intake');
                }}
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                Intake Pos
              </GlassButton>
            ) : null}

            {officer &&
            (detail.status === 'stored_at_security' || detail.status === 'in_claim_process') ? (
              <>
                <GlassButton
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    onClose();
                    onTriggerAction(detail, 'relocate');
                  }}
                >
                  <MoveRight className="h-3.5 w-3.5" />
                  Relokasi
                </GlassButton>
                <GlassButton
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    onClose();
                    onTriggerAction(detail, 'bast');
                  }}
                >
                  <ClipboardCheck className="h-3.5 w-3.5" />
                  Terbitkan BAST
                </GlassButton>
              </>
            ) : null}
          </div>

          <GlassButton size="sm" variant="secondary" onClick={onClose}>
            Tutup
          </GlassButton>
        </div>
      </GlassCard>
    </div>
  );
}
