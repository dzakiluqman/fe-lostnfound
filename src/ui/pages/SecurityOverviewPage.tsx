import { Building2, Flame, PhoneCall, RefreshCw, Shield } from 'lucide-react';
import { adminRepository } from '@/data/adminRepository';
import { securityRepository } from '@/data/securityRepository';
import { useNetworkSync } from '@/state/NetworkSyncContext';
import { useAsyncResource } from '@/state/useAsyncResource';
import { GlassButton, GlassCard, ResourceStateFrame } from '../components/GlassPrimitives';

export function SecurityOverviewPage() {
  const { syncVersion } = useNetworkSync();

  const postsResource = useAsyncResource(
    () => securityRepository.listPosts(false),
    (posts) => posts.length === 0,
    [syncVersion],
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-semibold text-white">
            Pos Satpam & Analitik Operasional
          </h2>
          <p className="text-xs sm:text-sm text-slate-400">
            Status seluruh pos penjagaan kampus, KPI pemulihan barang, dan titik rawan kehilangan.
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
        <h3 className="text-sm font-semibold text-slate-200">KPI Keamanan & Pemulihan</h3>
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
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <GlassCard className="p-4">
                <p className="text-xs text-slate-400">Total Laporan</p>
                <p className="mt-1 text-2xl font-semibold text-white">
                  {metricsResource.data.totalItems}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  Hilang: {metricsResource.data.lostCount} • Temuan: {metricsResource.data.foundCount}
                </p>
              </GlassCard>
              <GlassCard className="p-4">
                <p className="text-xs text-slate-400">Intake Hari Ini</p>
                <p className="mt-1 text-2xl font-semibold text-sky-300">
                  {metricsResource.data.intakeToday}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">Diterima di Pos Satpam</p>
              </GlassCard>
              <GlassCard className="p-4">
                <p className="text-xs text-slate-400">BAST Tervalidasi</p>
                <p className="mt-1 text-2xl font-semibold text-emerald-300">
                  {metricsResource.data.totalClaimsValidated}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  Hari ini: {metricsResource.data.resolvedToday}
                </p>
              </GlassCard>
              <GlassCard className="p-4">
                <p className="text-xs text-slate-400">Tingkat Pemulihan</p>
                <p className="mt-1 text-2xl font-semibold text-indigo-300">
                  {metricsResource.data.recoveryRatePercent}%
                </p>
                <p className="mt-1 text-[11px] text-slate-400">Rasio barang kembali</p>
              </GlassCard>
            </div>
          ) : null}
        </ResourceStateFrame>
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">Daftar Pos Satpam Kampus</h3>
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(postsResource.data ?? []).map((post) => (
              <GlassCard key={post.id} interactive className="p-5 flex items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 border border-sky-400/30 text-sky-300">
                  <Shield className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-semibold text-white truncate">{post.postName}</h4>
                    <span className="rounded-full bg-emerald-500/15 border border-emerald-400/30 px-2 py-0.5 text-[10px] text-emerald-200">
                      {post.isActive ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span>{post.locationDescription}</span>
                  </p>
                  {post.phoneExtension ? (
                    <p className="text-xs font-mono text-sky-300 flex items-center gap-1.5">
                      <PhoneCall className="h-3.5 w-3.5 shrink-0" />
                      Ext. {post.phoneExtension}
                    </p>
                  ) : null}
                </div>
              </GlassCard>
            ))}
          </div>
        </ResourceStateFrame>
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">Lokasi Hotspot Insiden</h3>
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(hotspotsResource.data ?? []).map((hotspot, idx) => (
              <GlassCard key={`${hotspot.location}-${idx}`} className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Flame className="h-4 w-4 text-orange-300 shrink-0" />
                  <span className="text-sm text-white truncate">{hotspot.location}</span>
                </div>
                <span className="font-mono text-xs rounded-full bg-orange-500/15 border border-orange-400/30 px-2.5 py-0.5 text-orange-200">
                  {hotspot.count}
                </span>
              </GlassCard>
            ))}
          </div>
        </ResourceStateFrame>
      </section>
    </div>
  );
}
