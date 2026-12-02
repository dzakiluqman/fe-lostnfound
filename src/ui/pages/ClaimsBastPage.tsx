import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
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
  const [searchParams, setSearchParams] = useSearchParams();

  const appliedSearch = searchParams.get('search') ?? '';
  const postFilter = searchParams.get('post') ?? '';
  const rawPage = Number(searchParams.get('page') ?? '1');
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const selectedClaimId = searchParams.get('claim');

  const [search, setSearch] = useState(appliedSearch);
  const [claimDetail, setClaimDetail] = useState<ClaimValidation | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);

  useEffect(() => {
    setSearch(appliedSearch);
  }, [appliedSearch]);

  const updateQuery = (mutator: (next: URLSearchParams) => void) => {
    const next = new URLSearchParams(searchParams);
    mutator(next);
    setSearchParams(next);
  };

  useEffect(() => {
    if (!selectedClaimId) {
      setClaimDetail(null);
      setDetailError(null);
      setDetailLoading(false);
      return;
    }

    let active = true;
    setClaimDetail(null);
    setDetailError(null);
    setDetailLoading(true);
    claimsRepository
      .getClaim(selectedClaimId)
      .then((res) => {
        if (active) setClaimDetail(res.data);
      })
      .catch((error) => {
        if (active) {
          setDetailError(
            error instanceof ApiException ? error.message : 'Gagal memuat detail BAST.',
          );
        }
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedClaimId]);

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

  const openDetail = (id: string) => {
    updateQuery((next) => {
      next.set('claim', id);
    });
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-neutral-200 pb-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-neutral-950">
            Arsip Klaim & BAST Digital
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-neutral-600">
            Riwayat serah terima barang beserta rincian pengklaim dan ekspor dokumen PDF resmi.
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

      <GlassCard className="p-3.5 bg-neutral-50">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateQuery((next) => {
              const trimmed = search.trim();
              if (trimmed) next.set('search', trimmed);
              else next.delete('search');
              next.delete('page');
            });
          }}
          className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
        >
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-neutral-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama pengklaim, NIM/NIP, nomor BAST..."
              className="op-input w-full rounded-md pl-9 pr-3 py-2 text-xs sm:text-sm placeholder:text-neutral-400"
            />
          </div>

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
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-neutral-200 bg-neutral-50 text-neutral-950">
                    <FileText className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold font-mono text-neutral-950 truncate">
                      {claim.bastNumber ?? `BAST-${claim.id.slice(0, 8)}`}
                    </p>
                    <p className="text-xs text-neutral-500 tabular-nums">
                      {formatDateTime(claim.validatedAt ?? claim.createdAt)}
                    </p>
                  </div>
                </div>
                <span className="rounded border border-neutral-950 bg-neutral-950 px-2 py-0.5 text-[11px] font-medium text-white">
                  Valid
                </span>
              </div>

              <div className="space-y-1 text-xs text-neutral-700 pt-1">
                <div className="flex items-center gap-2">
                  <UserCheck className="h-3.5 w-3.5 text-neutral-500 shrink-0" />
                  <span>
                    <span className="font-semibold text-neutral-950">{claim.claimantName}</span>{' '}
                    <span className="tabular-nums text-neutral-600">
                      ({claim.claimantIdentityNumber})
                    </span>
                  </span>
                </div>
                {claim.item?.title ? (
                  <p className="text-neutral-700">Barang: {claim.item.title}</p>
                ) : null}
                {claim.securityPost?.postName ? (
                  <p className="text-neutral-500">{claim.securityPost.postName}</p>
                ) : null}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-100">
                <GlassButton
                  size="sm"
                  variant="secondary"
                  onClick={() => openDetail(claim.id)}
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
          <div className="flex items-center justify-between pt-3 border-t border-neutral-200">
            <span className="text-xs text-neutral-600 tabular-nums">
              Halaman {meta.page} dari {meta.totalPages} ({meta.total} BAST)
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

      {selectedClaimId ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/40 p-4 backdrop-blur-[2px]">
          <GlassCard className="w-full max-w-lg overflow-hidden">
            <div className="flex items-center justify-between border-b border-neutral-200 bg-neutral-50 px-6 py-4">
              <h3 className="text-sm sm:text-base font-semibold tracking-tight text-neutral-950">
                Detail BAST Digital
              </h3>
              <button
                type="button"
                onClick={() =>
                  updateQuery((next) => {
                    next.delete('claim');
                  })
                }
                className="rounded-md p-1.5 text-neutral-500 hover:bg-neutral-200/70 hover:text-neutral-950 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6">
              {detailLoading ? (
                <p className="text-sm text-neutral-600 py-6 text-center">Memuat rincian BAST...</p>
              ) : detailError ? (
                <p className="text-sm font-medium text-neutral-950 py-4">{detailError}</p>
              ) : claimDetail ? (
                <div className="space-y-3 text-xs sm:text-sm text-neutral-700">
                  <p>
                    <span className="text-neutral-500">Nomor BAST:</span>{' '}
                    <span className="font-mono font-medium text-neutral-950">
                      {claimDetail.bastNumber ?? claimDetail.id}
                    </span>
                  </p>
                  <p>
                    <span className="text-neutral-500">Pengklaim:</span>{' '}
                    <span className="text-neutral-950 font-semibold">{claimDetail.claimantName}</span>{' '}
                    <span className="tabular-nums">
                      ({claimDetail.claimantIdentityNumber} • {claimDetail.claimantUserType})
                    </span>
                  </p>
                  <p className="tabular-nums">
                    <span className="text-neutral-500">Telepon:</span> {claimDetail.claimantPhone}
                  </p>
                  <p>
                    <span className="text-neutral-500">Bukti Kepemilikan:</span>{' '}
                    {claimDetail.proofDescription}
                  </p>
                  {claimDetail.officerNotes ? (
                    <p>
                      <span className="text-neutral-500">Catatan Petugas:</span>{' '}
                      {claimDetail.officerNotes}
                    </p>
                  ) : null}
                  <div className="flex flex-wrap gap-3 pt-3 border-t border-neutral-100">
                    {claimDetail.handoverPhotoUrl ? (
                      <a
                        href={claimDetail.handoverPhotoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-neutral-950 underline font-medium text-xs"
                      >
                        Lihat Foto Serah Terima
                      </a>
                    ) : null}
                    {claimDetail.claimantIdPhotoUrl ? (
                      <a
                        href={claimDetail.claimantIdPhotoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-neutral-950 underline font-medium text-xs"
                      >
                        Lihat Foto KTM/Identitas
                      </a>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>
          </GlassCard>
        </div>
      ) : null}
    </div>
  );
}
