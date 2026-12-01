import { useState, type ReactNode } from 'react';
import {
  BarChart3,
  ClipboardPlus,
  CloudOff,
  CloudUpload,
  FileCheck2,
  LogOut,
  Menu,
  PackageSearch,
  ShieldCheck,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useAuth } from '@/state/AuthContext';
import { useNetworkSync } from '@/state/NetworkSyncContext';
import { getRoleLabel, isSecurityOfficer } from '../utils/format';
import { GlassButton, GlassCard } from './GlassPrimitives';
import { OfflineQueueDrawer } from './OfflineQueueDrawer';

export type NavTab = 'inventory' | 'report' | 'claims' | 'overview';

const NAV_ITEMS: Array<{ id: NavTab; label: string; section: string; icon: typeof PackageSearch }> = [
  { id: 'inventory', label: 'Inventaris & Intake', section: 'Operasional', icon: PackageSearch },
  { id: 'report', label: 'Form Laporan', section: 'Pencatatan', icon: ClipboardPlus },
  { id: 'claims', label: 'Arsip BAST', section: 'Verifikasi', icon: FileCheck2 },
  { id: 'overview', label: 'Pos & Analitik', section: 'Monitoring', icon: BarChart3 },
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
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
  const activeNav = NAV_ITEMS.find((item) => item.id === activeTab) ?? NAV_ITEMS[0];

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between bg-neutral-50 border-r border-neutral-200">
      <div>
        <div className="editorial-grid border-b border-neutral-200 px-5 py-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-neutral-950 text-white">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-semibold tracking-tight text-neutral-950 leading-none">
                Lost & Found
              </p>
              <p className="mt-1 text-[11px] font-medium text-neutral-500 uppercase tracking-wider">
                Pos Satpam <span className="font-mono">v0.4</span>
              </p>
            </div>
          </div>
        </div>

        <nav className="p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onChangeTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 rounded-md px-3 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-neutral-950 text-white'
                    : 'text-neutral-600 hover:bg-neutral-200/60 hover:text-neutral-950'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-neutral-200 p-4 space-y-3 bg-white">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-neutral-950 truncate">
            {user?.fullName ?? 'Petugas'}
          </p>
          <p className="text-[11px] text-neutral-500 truncate">{user?.email}</p>
          <div className="pt-1">
            <span
              className={`inline-flex items-center rounded border px-2 py-0.5 text-[10px] font-medium ${
                officer
                  ? 'bg-neutral-950 text-white border-neutral-950'
                  : 'bg-neutral-100 text-neutral-800 border-neutral-300'
              }`}
            >
              {user ? getRoleLabel(user.role) : '—'}
            </span>
          </div>
        </div>

        <GlassButton
          size="sm"
          variant="secondary"
          className="w-full justify-start"
          onClick={handleRequestLogout}
        >
          <LogOut className="h-3.5 w-3.5" />
          Keluar Akun
        </GlassButton>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-white text-neutral-950 flex">
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden bg-neutral-950/35 backdrop-blur-[2px]">
          <div className="w-64 h-full bg-neutral-50 relative">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-3 top-4 rounded-md p-1.5 text-neutral-600 hover:bg-neutral-200 hover:text-neutral-950 cursor-pointer"
              aria-label="Tutup navigasi"
            >
              <X className="h-4 w-4" />
            </button>
            {renderSidebarContent()}
          </div>
        </div>
      ) : null}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 op-frosted-bar">
          <div className="px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden rounded-md border border-neutral-200 bg-white p-1.5 text-neutral-800 hover:bg-neutral-100 cursor-pointer"
                aria-label="Buka menu navigasi"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
                <span className="hidden sm:inline text-neutral-400">{activeNav.section}</span>
                <span className="hidden sm:inline text-neutral-300">/</span>
                <span className="font-semibold tracking-tight text-neutral-950 truncate">
                  {activeNav.label}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium ${
                  isOnline
                    ? 'border-neutral-200 bg-white text-neutral-800'
                    : 'border-neutral-950 bg-neutral-950 text-white'
                }`}
              >
                {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
                <span>{isOnline ? 'Online' : 'Offline'}</span>
              </div>

              <button
                type="button"
                onClick={() => setQueueDrawerOpen(true)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium tabular-nums cursor-pointer transition-colors ${
                  failedCount > 0 || pendingCount > 0
                    ? 'border-neutral-950 bg-neutral-100 text-neutral-950 hover:bg-neutral-200'
                    : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300'
                }`}
              >
                <CloudUpload className="h-3.5 w-3.5" />
                <span>Antrean: {pendingCount}</span>
              </button>

              {pendingCount > 0 ? (
                <GlassButton
                  size="sm"
                  loading={isSyncing}
                  onClick={() => void syncNow()}
                >
                  Sinkronkan
                </GlassButton>
              ) : null}
            </div>
          </div>
        </header>

        {!isOnline ? (
          <div className="border-b border-neutral-950 bg-neutral-950 px-4 py-2 text-center text-xs text-white flex items-center justify-center gap-2">
            <CloudOff className="h-3.5 w-3.5 shrink-0" />
            <span>
              Mode offline aktif. Data baca diambil dari cache lokal dan aksi tulis masuk ke antrean sinkronisasi.
            </span>
          </div>
        ) : null}

        {user && !officer ? (
          <div className="border-b border-neutral-200 bg-neutral-50 px-4 py-2 text-center text-xs text-neutral-700">
            Masuk sebagai <span className="font-semibold text-neutral-950">{getRoleLabel(user.role)}</span>. Endpoint operasional Satpam mengembalikan <span className="font-mono">403 Forbidden</span> sesuai RBAC backend.
          </div>
        ) : null}

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>

      <OfflineQueueDrawer open={queueDrawerOpen} onClose={() => setQueueDrawerOpen(false)} />

      {logoutModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/40 p-4 backdrop-blur-[2px]">
          <GlassCard className="w-full max-w-md p-6 space-y-4">
            <h3 className="text-base font-semibold tracking-tight text-neutral-950">
              Masih Ada <span className="tabular-nums">{pendingCount}</span> Antrean Offline
            </h3>
            <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
              Terdapat transaksi tulis yang belum dikirim ke server. Pilih tindakan sebelum keluar agar data tetap aman.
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
