import { useState, type ReactNode } from 'react';
import {
  BarChart3,
  ClipboardPlus,
  CloudOff,
  CloudUpload,
  FileCheck2,
  LogOut,
  PackageSearch,
  ShieldCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useAuth } from '@/state/AuthContext';
import { useNetworkSync } from '@/state/NetworkSyncContext';
import { getRoleLabel, isSecurityOfficer } from '../utils/format';
import { GlassButton, GlassCard } from './GlassPrimitives';
import { OfflineQueueDrawer } from './OfflineQueueDrawer';

export type NavTab = 'inventory' | 'report' | 'claims' | 'overview';

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof PackageSearch }> = [
  { id: 'inventory', label: 'Inventaris & Intake', icon: PackageSearch },
  { id: 'report', label: 'Form Laporan', icon: ClipboardPlus },
  { id: 'claims', label: 'Arsip BAST', icon: FileCheck2 },
  { id: 'overview', label: 'Pos & Analitik', icon: BarChart3 },
];

export function AppShell({
  activeTab,
  onChangeTab,
  children,
}: {
  activeTab: NavTab;
  onChangeTab: (tab: NavTab) => void;
  children: ReactNode;
}) {
  const { user, logout } = useAuth();
  const { isOnline, pendingCount, failedCount, isSyncing, syncNow } = useNetworkSync();
  const [queueDrawerOpen, setQueueDrawerOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [syncingBeforeLogout, setSyncingBeforeLogout] = useState(false);

  const handleRequestLogout = () => {
    if (pendingCount > 0) {
      setLogoutModalOpen(true);
      return;
    }
    logout();
  };

  const handleSyncAndLogout = async () => {
    setSyncingBeforeLogout(true);
    try {
      const result = await syncNow();
      if (result.remainingCount === 0) {
        setLogoutModalOpen(false);
        logout();
      }
    } finally {
      setSyncingBeforeLogout(false);
    }
  };

  const officer = isSecurityOfficer(user?.role);

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-slate-950/75 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 border border-sky-400/35 text-sky-300 shadow-[0_0_24px_-6px_rgba(56,189,248,0.6)]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-semibold tracking-tight text-white">
                  Lost & Found Kampus
                </h1>
                <span className="rounded-md bg-sky-500/15 border border-sky-400/30 px-1.5 py-0.5 text-[10px] font-mono text-sky-300">
                  v0.4
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Pos Satpam & Manajemen BAST Digital
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className={`glass-pill rounded-full px-3 py-1.5 text-xs flex items-center gap-1.5 ${
                isOnline ? 'text-emerald-200 border-emerald-400/30' : 'text-amber-200 border-amber-400/35'
              }`}
            >
              {isOnline ? <Wifi className="h-3.5 w-3.5 text-emerald-300" /> : <WifiOff className="h-3.5 w-3.5 text-amber-300" />}
              <span>{isOnline ? 'Online' : 'Offline'}</span>
            </div>

            <button
              type="button"
              onClick={() => setQueueDrawerOpen(true)}
              className={`glass-pill rounded-full px-3 py-1.5 text-xs flex items-center gap-1.5 cursor-pointer transition hover:border-sky-300/40 ${
                failedCount > 0
                  ? 'border-rose-400/40 text-rose-200'
                  : pendingCount > 0
                    ? 'border-amber-400/40 text-amber-200'
                    : 'text-slate-300'
              }`}
            >
              <CloudUpload className="h-3.5 w-3.5" />
              <span>Antrean: {pendingCount}</span>
            </button>

            {pendingCount > 0 ? (
              <GlassButton
                size="sm"
                variant="secondary"
                loading={isSyncing}
                onClick={() => void syncNow()}
              >
                Sinkronkan
              </GlassButton>
            ) : null}

            <div className="hidden md:flex items-center gap-2 glass-pill rounded-full px-3 py-1.5 text-xs text-slate-200">
              <span className="font-medium truncate max-w-[140px]">{user?.fullName}</span>
              <span className="text-slate-500">•</span>
              <span className={officer ? 'text-sky-300 font-medium' : 'text-amber-300'}>
                {user ? getRoleLabel(user.role) : '—'}
              </span>
            </div>

            <GlassButton size="sm" variant="ghost" onClick={handleRequestLogout}>
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Keluar</span>
            </GlassButton>
          </div>
        </div>

        <nav className="mx-auto max-w-7xl px-4 sm:px-6 pb-3 flex items-center gap-1.5 overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTab(item.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-medium whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-sky-500/20 text-sky-200 border border-sky-400/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
                    : 'text-slate-300 hover:bg-white/6 hover:text-white border border-transparent'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {!isOnline ? (
        <div className="border-b border-amber-400/25 bg-amber-500/10 px-4 py-2 text-center text-xs text-amber-200 flex items-center justify-center gap-2">
          <CloudOff className="h-3.5 w-3.5" />
          Mode offline terdeteksi. Pembacaan memakai cache lokal dan aksi tulis akan masuk antrean sinkronisasi.
        </div>
      ) : null}

      {user && !officer ? (
        <div className="border-b border-sky-400/20 bg-sky-500/8 px-4 py-2 text-center text-xs text-sky-200">
          Anda masuk sebagai <span className="font-semibold">{getRoleLabel(user.role)}</span>. Endpoint khusus Petugas Satpam (Intake, Arsip BAST, Analitik KPI) akan mengembalikan <span className="font-mono">403 Forbidden</span> sesuai RBAC backend.
        </div>
      ) : null}

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 py-6">{children}</main>

      <OfflineQueueDrawer open={queueDrawerOpen} onClose={() => setQueueDrawerOpen(false)} />

      {logoutModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <GlassCard className="w-full max-w-md p-6 space-y-4">
            <h3 className="text-base font-semibold text-white">
              Masih Ada {pendingCount} Antrean Offline
            </h3>
            <p className="text-sm text-slate-300">
              Terdapat perubahan yang belum tersinkron ke server. Pilih tindakan sebelum keluar agar data tidak hilang.
            </p>
            <div className="flex flex-col gap-2 pt-2">
              {isOnline ? (
                <GlassButton
                  loading={syncingBeforeLogout}
                  onClick={() => void handleSyncAndLogout()}
                >
                  Sinkronkan Semua & Keluar
                </GlassButton>
              ) : null}
              <GlassButton
                variant="secondary"
                onClick={() => {
                  setLogoutModalOpen(false);
                  logout({ clearPendingQueue: false });
                }}
              >
                Keluar (Pertahankan Antrean di Perangkat)
              </GlassButton>
              <GlassButton
                variant="danger"
                onClick={() => {
                  setLogoutModalOpen(false);
                  logout({ clearPendingQueue: true });
                }}
              >
                Keluar & Hapus Antrean
              </GlassButton>
              <GlassButton variant="ghost" onClick={() => setLogoutModalOpen(false)}>
                Batal
              </GlassButton>
            </div>
          </GlassCard>
        </div>
      ) : null}
    </div>
  );
}
