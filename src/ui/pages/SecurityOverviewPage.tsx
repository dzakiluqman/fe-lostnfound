import { Building2, PhoneCall, RefreshCw } from 'lucide-react';
import { adminRepository } from '@/data/adminRepository';
import { securityRepository } from '@/data/securityRepository';
import { useNetworkSync } from '@/state/NetworkSyncContext';
import { useAsyncResource } from '@/state/useAsyncResource';
import { GlassButton, GlassCard, ResourceStateFrame } from '../components/GlassPrimitives';

export function SecurityOverviewPage({
  includeInactivePosts = false,
}: {
  includeInactivePosts?: boolean;
}) {
  const { syncVersion } = useNetworkSync();

  const postsResource = useAsyncResource(
    () => securityRepository.listPosts(includeInactivePosts),
    (posts) => posts.length === 0,
    [syncVersion, includeInactivePosts],
  );

  const metricsResource = useAsyncResource(
    () => adminRepository.getMetrics(),
    (metrics) => metrics.totalItems === 0 && metrics.totalClaimsValidated === 0,
    [syncVersion],
  );

  const hotspotsResource = useAsyncResource(
    () => adminRepository.getHotspots(undefined, 6),
    (rows) => rows.length === 0,
    [syncVersion],
  );

  const refreshAll = () => {
    void postsResource.reload();
    void metricsResource.reload();
    void hotspotsResource.reload();
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-neutral-200 pb-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-neutral-950">
            Pos Satpam & Analitik Operasional
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-neutral-600">
            Direktori pos penjagaan kampus, indikator pemulihan barang, dan sebaran lokasi kejadian.
          </p>
        </div>
        <GlassButton
          size="sm"
          variant="secondary"
          loading={
            postsResource.isRefreshing ||
            metricsResource.isRefreshing ||
            hotspotsResource.isRefreshing
          }
          onClick={refreshAll}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Muat Ulang Semua
        </GlassButton>
      </div>

      <section className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
          Ringkasan KPI Pemulihan
        </h3>
        <ResourceStateFrame
          status={metricsResource.status}
          error={metricsResource.error}
          errorStatus={metricsResource.errorStatus}
          isFromCache={metricsResource.isFromCache}
          savedAt={metricsResource.savedAt}
          isRefreshing={metricsResource.isRefreshing}
          onRefresh={() => void metricsResource.reload()}
          emptyTitle="Belum Ada Statistik KPI"
          emptyDescription="Belum ada laporan barang atau BAST yang tercatat pada sistem."
        >
          {metricsResource.data ? (
            <div className="op-surface rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-neutral-200 overflow-hidden">
              <div className="p-5">
                <p className="text-xs font-medium text-neutral-500">Total Laporan</p>
                <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-neutral-950">
                  {metricsResource.data.totalItems}
                </p>
                <p className="mt-1 text-[11px] text-neutral-600 tabular-nums">
                  Hilang {metricsResource.data.lostCount} • Temuan {metricsResource.data.foundCount}
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs font-medium text-neutral-500">Intake Hari Ini</p>
                <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-neutral-950">
                  {metricsResource.data.intakeToday}
                </p>
                <p className="mt-1 text-[11px] text-neutral-600">Diterima di Pos Satpam</p>
              </div>
              <div className="p-5">
                <p className="text-xs font-medium text-neutral-500">BAST Tervalidasi</p>
                <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-neutral-950">
                  {metricsResource.data.totalClaimsValidated}
                </p>
                <p className="mt-1 text-[11px] text-neutral-600 tabular-nums">
                  Hari ini: {metricsResource.data.resolvedToday}
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs font-medium text-neutral-500">Tingkat Pemulihan</p>
                <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-neutral-950">
                  {metricsResource.data.recoveryRatePercent}%
                </p>
                <p className="mt-1 text-[11px] text-neutral-600">Rasio barang kembali</p>
              </div>
            </div>
          ) : null}
        </ResourceStateFrame>
      </section>

      <section className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
          Daftar Pos Satpam Kampus
        </h3>
        <ResourceStateFrame
          status={postsResource.status}
          error={postsResource.error}
          errorStatus={postsResource.errorStatus}
          isFromCache={postsResource.isFromCache}
          savedAt={postsResource.savedAt}
          isRefreshing={postsResource.isRefreshing}
          onRefresh={() => void postsResource.reload()}
          emptyTitle="Tidak Ada Pos Satpam Aktif"
          emptyDescription="Belum ada data pos satpam yang tersedia."
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {(postsResource.data ?? []).map((post) => (
              <GlassCard key={post.id} interactive className="p-5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="text-sm font-semibold tracking-tight text-neutral-950">
                    {post.postName}
                  </h4>
                  <span
                    className={`shrink-0 rounded border px-2 py-0.5 text-[10px] font-medium ${
                      post.isActive
                        ? 'bg-neutral-950 text-white border-neutral-950'
                        : 'bg-neutral-100 text-neutral-600 border-neutral-300'
                    }`}
                  >
                    {post.isActive ? 'Aktif' : 'Nonaktif'}
                  </span>
                </div>
                <p className="text-xs text-neutral-600 flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
                  <span>{post.locationDescription}</span>
                </p>
                {post.phoneExtension ? (
                  <p className="text-xs font-mono tabular-nums text-neutral-950 flex items-center gap-1.5 pt-1">
                    <PhoneCall className="h-3.5 w-3.5 text-neutral-500 shrink-0" />
                    Ext. {post.phoneExtension}
                  </p>
                ) : null}
              </GlassCard>
            ))}
          </div>
        </ResourceStateFrame>
      </section>

      <section className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
          Lokasi Hotspot Insiden
        </h3>
        <ResourceStateFrame
          status={hotspotsResource.status}
          error={hotspotsResource.error}
          errorStatus={hotspotsResource.errorStatus}
          isFromCache={hotspotsResource.isFromCache}
          savedAt={hotspotsResource.savedAt}
          isRefreshing={hotspotsResource.isRefreshing}
          onRefresh={() => void hotspotsResource.reload()}
          emptyTitle="Belum Ada Data Hotspot"
          emptyDescription="Data sebaran lokasi insiden akan muncul setelah ada laporan barang."
        >
          <GlassCard className="divide-y divide-neutral-200 overflow-hidden">
            {(hotspotsResource.data ?? []).map((hotspot, idx) => (
              <div
                key={`${hotspot.location}-${idx}`}
                className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-neutral-50 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono text-xs tabular-nums text-neutral-400">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="text-sm font-medium text-neutral-950 truncate">
                    {hotspot.location}
                  </span>
                </div>
                <span className="font-mono text-xs font-semibold tabular-nums rounded border border-neutral-300 bg-neutral-50 px-2.5 py-0.5 text-neutral-950">
                  {hotspot.count}
                </span>
              </div>
            ))}
          </GlassCard>
        </ResourceStateFrame>
      </section>
    </div>
  );
}
