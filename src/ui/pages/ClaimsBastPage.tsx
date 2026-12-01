import { useState } from 'react';
import {
  Download,
  Eye,
  FileText,
  RefreshCw,
  Search,
  UserCheck,
  X,
} from 'lucide-react';
import { ApiException } from '@/core/errors';
import type { ClaimValidation } from '@/core/types';
import { claimsRepository } from '@/data/claimsRepository';
import { securityRepository } from '@/data/securityRepository';
import { useNetworkSync } from '@/state/NetworkSyncContext';
import { useToast } from '@/state/ToastContext';
import { useAsyncResource } from '@/state/useAsyncResource';
import { GlassButton, GlassCard, ResourceStateFrame } from '../components/GlassPrimitives';
import { formatDateTime } from '../utils/format';

export function ClaimsBastPage() {
  const { syncVersion } = useNetworkSync();
  const { pushToast } = useToast();

  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [postFilter, setPostFilter] = useState('');
  const [page, setPage] = useState(1);

  const [selectedClaimId, setSelectedClaimId] = useState<string | null>(null);
  const [claimDetail, setClaimDetail] = useState<ClaimValidation | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);

  const postsResource = useAsyncResource(
    () => securityRepository.listPosts(false),
    (posts) => posts.length === 0,
    [],
  );

  const claimsResource = useAsyncResource(
    () =>
      claimsRepository.listClaims({
        search: appliedSearch || undefined,
        securityPostId: postFilter || undefined,
        page,
        limit: 12,
      }),
    (payload) => payload.claims.length === 0,
    [appliedSearch, postFilter, page, syncVersion],
  );

  const posts = postsResource.data ?? [];
  const claims = claimsResource.data?.claims ?? [];
  const meta = claimsResource.data?.meta;

  const openDetail = async (id: string) => {
    setSelectedClaimId(id);
    setClaimDetail(null);
    setDetailError(null);
    setDetailLoading(true);
    try {
      const res = await claimsRepository.getClaim(id);
      setClaimDetail(res.data);
    } catch (error) {
      setDetailError(error instanceof ApiException ? error.message : 'Gagal memuat detail BAST.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleExportPdf = async (claim: ClaimValidation) => {
    if (exportingId) return;
    setExportingId(claim.id);
    try {
      const blob = await claimsRepository.exportClaimPdf(claim.id);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${(claim.bastNumber ?? `BAST-${claim.id.slice(0, 8)}`).replace(/\//g, '-')}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      pushToast({ variant: 'success', title: 'Dokumen PDF BAST diunduh' });
    } catch (error) {
      const msg = error instanceof ApiException ? error.message : 'Gagal mengunduh PDF BAST.';
      pushToast({ variant: 'error', title: 'Ekspor PDF gagal', description: msg });
    } finally {
      setExportingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-semibold text-white">
            Arsip Klaim & BAST Digital
          </h2>
          <p className="text-xs sm:text-sm text-slate-400">
            Riwayat serah terima barang beserta tautan bukti foto privat dan ekspor dokumen resmi PDF.
          </p>
        </div>
        <GlassButton
          size="sm"
          variant="secondary"
          loading={claimsResource.isRefreshing}
          onClick={() => void claimsResource.reload()}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Muat Ulang
        </GlassButton>
      </div>

      <GlassCard className="p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setAppliedSearch(search.trim());
          }}
          className="grid grid-cols-1 sm:grid-cols-3 gap-3"
        >
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama pengklaim, NIM/NIP, nomor BAST..."
              className="glass-input w-full rounded-xl pl-9 pr-3 py-2 text-sm text-white placeholder:text-slate-500"
            />
          </div>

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
        status={claimsResource.status}
        error={claimsResource.error}
        errorStatus={claimsResource.errorStatus}
        isFromCache={claimsResource.isFromCache}
        savedAt={claimsResource.savedAt}
        isRefreshing={claimsResource.isRefreshing}
        onRefresh={() => void claimsResource.reload()}
        emptyTitle="Belum Ada Arsip BAST"
        emptyDescription="Belum ada klaim yang divalidasi atau tidak ada data BAST yang sesuai pencarian."
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {claims.map((claim) => (
            <GlassCard key={claim.id} interactive className="p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-300">
                    <FileText className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {claim.bastNumber ?? `BAST-${claim.id.slice(0, 8)}`}
                    </p>
                    <p className="text-xs text-slate-400">
                      {formatDateTime(claim.validatedAt ?? claim.createdAt)}
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-0.5 text-[11px] font-medium text-emerald-200">
                  Valid
                </span>
              </div>

              <div className="space-y-1 text-xs text-slate-300">
                <div className="flex items-center gap-2">
                  <UserCheck className="h-3.5 w-3.5 text-sky-300 shrink-0" />
                  <span>
                    <span className="font-medium text-white">{claim.claimantName}</span> (
                    {claim.claimantIdentityNumber})
                  </span>
                </div>
                {claim.item?.title ? (
                  <p className="text-slate-300">Barang: {claim.item.title}</p>
                ) : null}
                {claim.securityPost?.postName ? (
                  <p className="text-slate-400">{claim.securityPost.postName}</p>
                ) : null}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
                <GlassButton
                  size="sm"
                  variant="secondary"
                  onClick={() => void openDetail(claim.id)}
                >
                  <Eye className="h-3.5 w-3.5" />
                  Detail
                </GlassButton>
                <GlassButton
                  size="sm"
                  loading={exportingId === claim.id}
                  onClick={() => void handleExportPdf(claim)}
                >
                  <Download className="h-3.5 w-3.5" />
                  Unduh PDF
                </GlassButton>
              </div>
            </GlassCard>
          ))}
        </div>

        {meta && meta.totalPages > 1 ? (
          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-slate-400">
              Halaman {meta.page} dari {meta.totalPages} ({meta.total} BAST)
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

      {selectedClaimId ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <GlassCard className="w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-base font-semibold text-white">Detail BAST Digital</h3>
              <button
                type="button"
                onClick={() => setSelectedClaimId(null)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {detailLoading ? (
              <p className="text-sm text-slate-300 py-6 text-center">Memuat rincian BAST...</p>
            ) : detailError ? (
              <p className="text-sm text-rose-300 py-4">{detailError}</p>
            ) : claimDetail ? (
              <div className="space-y-3 text-xs sm:text-sm text-slate-300">
                <p>
                  <span className="text-slate-400">Nomor BAST:</span>{' '}
                  <span className="font-mono text-white">
                    {claimDetail.bastNumber ?? claimDetail.id}
                  </span>
                </p>
                <p>
                  <span className="text-slate-400">Pengklaim:</span>{' '}
                  <span className="text-white font-medium">{claimDetail.claimantName}</span> (
                  {claimDetail.claimantIdentityNumber} • {claimDetail.claimantUserType})
                </p>
                <p>
                  <span className="text-slate-400">Telepon:</span> {claimDetail.claimantPhone}
                </p>
                <p>
                  <span className="text-slate-400">Bukti Kepemilikan:</span>{' '}
                  {claimDetail.proofDescription}
                </p>
                {claimDetail.officerNotes ? (
                  <p>
                    <span className="text-slate-400">Catatan Petugas:</span>{' '}
                    {claimDetail.officerNotes}
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-3 pt-2">
                  {claimDetail.handoverPhotoUrl ? (
                    <a
                      href={claimDetail.handoverPhotoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-sky-300 underline text-xs"
                    >
                      Lihat Foto Serah Terima
                    </a>
                  ) : null}
                  {claimDetail.claimantIdPhotoUrl ? (
                    <a
                      href={claimDetail.claimantIdPhotoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-sky-300 underline text-xs"
                    >
                      Lihat Foto KTM/Identitas
                    </a>
                  ) : null}
                </div>
              </div>
            ) : null}
          </GlassCard>
        </div>
      ) : null}
    </div>
  );
}
