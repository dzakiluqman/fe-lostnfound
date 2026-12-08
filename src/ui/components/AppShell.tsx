import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  ClipboardPlus,
  CloudOff,
  CloudUpload,
  FileCheck2,
  Home,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  PackageSearch,
  ShieldCheck,
  UserCircle2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useAuth } from '@/state/AuthContext';
import { useNetworkSync } from '@/state/NetworkSyncContext';
import { getRoleLabel, isSecurityOfficer } from '../utils/format';
import { GlassButton, GlassCard } from './GlassPrimitives';
import { OfflineQueueDrawer } from './OfflineQueueDrawer';

export type NavTab = 'inventory' | 'report' | 'claims' | 'overview' | 'chat' | 'profile';

interface NavItemConfig {
  id: NavTab;
  path: string;
  label: string;
  section: string;
  icon: typeof PackageSearch;
}

function isNavItemActive(itemPath: string, pathname: string): boolean {
  if (itemPath === '/') {
    return pathname === '/';
  }
  return pathname === itemPath || pathname.startsWith(`${itemPath}/`);
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { isOnline, pendingCount, failedCount, isSyncing, syncNow } = useNetworkSync();
  const location = useLocation();
  const navigate = useNavigate();
  const [queueDrawerOpen, setQueueDrawerOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [syncingBeforeLogout, setSyncingBeforeLogout] = useState(false);

  const officer = isSecurityOfficer(user?.role);

  const navItems: NavItemConfig[] = useMemo(() => {
    if (officer) {
      return [
        { id: 'inventory', path: '/', label: 'Inventaris & Intake', section: 'Operasional', icon: PackageSearch },
        { id: 'report', path: '/lapor', label: 'Form Laporan', section: 'Pencatatan', icon: ClipboardPlus },
        { id: 'claims', path: '/bast', label: 'Arsip BAST', section: 'Verifikasi', icon: FileCheck2 },
        { id: 'overview', path: '/pos-analitik', label: 'Pos & Analitik', section: 'Monitoring', icon: BarChart3 },
        { id: 'chat', path: '/obrolan', label: 'Obrolan', section: 'Koordinasi', icon: MessageSquare },
        { id: 'profile', path: '/profil', label: 'Profil', section: 'Akun', icon: UserCircle2 },
      ];
    }

    return [
      { id: 'inventory', path: '/', label: 'Beranda', section: 'Beranda', icon: Home },
      { id: 'report', path: '/lapor', label: 'Form Laporan', section: 'Pelaporan', icon: ClipboardPlus },
      { id: 'chat', path: '/obrolan', label: 'Obrolan', section: 'Koordinasi', icon: MessageSquare },
      { id: 'profile', path: '/profil', label: 'Profil', section: 'Akun', icon: UserCircle2 },
    ];
  }, [officer]);

  const handleRequestLogout = () => {
    setMobileMenuOpen(false);
    setLogoutModalOpen(true);
  };

  useEffect(() => {
    if (!logoutModalOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !syncingBeforeLogout) {
        setLogoutModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [logoutModalOpen, syncingBeforeLogout]);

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

  const activeNav =
    navItems.find((item) => isNavItemActive(item.path, location.pathname)) ?? navItems[0];

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between px-4 py-6">
      <div className="space-y-8">
        <div className="flex items-center gap-3 px-1">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-neutral-950">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold tracking-tight text-white leading-none">
              Lost & Found
            </p>
            <p className="mt-1 text-xs text-neutral-400">
              {officer ? 'Pos Satpam Kampus' : 'Portal Civitas'}
            </p>
          </div>
        </div>

        <nav className="space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isNavItemActive(item.path, location.pathname);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (!active || location.pathname !== item.path) {
                    navigate(item.path);
                  }
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 rounded-full px-4 py-2.5 text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                  active
                    ? 'bg-white text-neutral-950 shadow-sm'
                    : 'text-neutral-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="rounded-2xl border border-white/12 bg-white/[0.06] p-4 space-y-3 backdrop-blur-sm">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-white truncate">
            {user?.fullName ?? 'Pengguna'}
          </p>
          <p className="text-[11px] text-neutral-400 truncate">{user?.email}</p>
          <div className="pt-1">
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${
                officer
                  ? 'bg-white text-neutral-950 border-white'
                  : 'bg-white/10 text-neutral-200 border-white/20'
              }`}
            >
              {user ? getRoleLabel(user.role) : '—'}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleRequestLogout}
          className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-white/20 bg-white/5 hover:bg-white hover:text-neutral-950 px-3.5 py-2 text-xs font-medium text-white transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          Keluar Akun
        </button>
      </div>
    </div>
  );

  return (
    <div className="h-dvh overflow-hidden shell-dark-gradient text-white flex">
      <aside className="hidden lg:block w-64 shrink-0 h-full">
        {renderSidebarContent()}
      </aside>

      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden bg-neutral-950/70 backdrop-blur-xs">
          <div className="w-68 h-full shell-dark-gradient border-r border-white/15 relative">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-3 top-5 rounded-full p-1.5 text-neutral-300 hover:bg-white/10 hover:text-white cursor-pointer"
              aria-label="Tutup navigasi"
            >
              <X className="h-4 w-4" />
            </button>
            {renderSidebarContent()}
          </div>
        </div>
      ) : null}

      <div className="flex-1 min-w-0 min-h-0 flex flex-col sm:pr-5 sm:pb-5">
        <header className="px-4 sm:px-1 h-16 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden rounded-full border border-white/20 bg-white/10 p-2 text-white hover:bg-white/20 cursor-pointer"
              aria-label="Buka menu navigasi"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
              <span className="hidden sm:inline text-neutral-400">{activeNav.section}</span>
              <span className="hidden sm:inline text-neutral-600">/</span>
              <span className="font-semibold tracking-tight text-white truncate">
                {activeNav.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium ${
                isOnline
                  ? 'border-white/20 bg-white/10 text-white'
                  : 'border-white bg-white text-neutral-950'
              }`}
            >
              {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              <span>{isOnline ? 'Online' : 'Offline'}</span>
            </div>

            <button
              type="button"
              onClick={() => setQueueDrawerOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium tabular-nums cursor-pointer transition-colors ${
                failedCount > 0 || pendingCount > 0
                  ? 'border-white bg-white text-neutral-950 hover:bg-neutral-200'
                  : 'border-white/20 bg-white/10 text-neutral-200 hover:bg-white/20 hover:text-white'
              }`}
            >
              <CloudUpload className="h-3.5 w-3.5" />
              <span>Antrean: {pendingCount}</span>
            </button>

            {pendingCount > 0 ? (
              <button
                type="button"
                disabled={isSyncing}
                onClick={() => void syncNow()}
                className="inline-flex items-center gap-1.5 rounded-full bg-white hover:bg-neutral-200 text-neutral-950 px-3.5 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {isSyncing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                Sinkronkan
              </button>
            ) : null}
          </div>
        </header>

        <div className="flex-1 min-h-0 bg-white text-neutral-950 rounded-t-3xl sm:rounded-[28px] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.75)] flex flex-col overflow-hidden">
          {!isOnline ? (
            <div className="border-b border-neutral-950 bg-neutral-950 px-5 py-2.5 text-center text-xs text-white flex items-center justify-center gap-2 shrink-0">
              <CloudOff className="h-3.5 w-3.5 shrink-0" />
              <span>
                Mode offline aktif. Data baca diambil dari cache lokal dan perubahan akan dikirim saat koneksi kembali normal.
              </span>
            </div>
          ) : null}

          <div data-app-scroll className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
            <main className="p-5 sm:p-8 max-w-6xl w-full mx-auto">
              {children}
            </main>
          </div>
        </div>
      </div>

      <OfflineQueueDrawer open={queueDrawerOpen} onClose={() => setQueueDrawerOpen(false)} />

      {logoutModalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/60 p-4 backdrop-blur-[2px]"
          onClick={() => {
            if (!syncingBeforeLogout) {
              setLogoutModalOpen(false);
            }
          }}
        >
          <div className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <GlassCard className="w-full p-6 space-y-4 text-neutral-950">
              {pendingCount > 0 ? (
                <>
                  <h3 id="logout-modal-title" className="text-base font-semibold tracking-tight text-neutral-950">
                    Masih Ada <span className="tabular-nums">{pendingCount}</span> Antrean Belum Terkirim
                  </h3>
                  <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
                    Terdapat data yang belum dikirim ke server. Pilih tindakan sebelum keluar agar data tetap aman.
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
                      disabled={syncingBeforeLogout}
                      onClick={() => {
                        setLogoutModalOpen(false);
                        logout({ clearPendingQueue: false });
                      }}
                    >
                      Keluar (Pertahankan Antrean di Perangkat)
                    </GlassButton>
                    <GlassButton
                      variant="danger"
                      disabled={syncingBeforeLogout}
                      onClick={() => {
                        setLogoutModalOpen(false);
                        logout({ clearPendingQueue: true });
                      }}
                    >
                      Keluar & Hapus Antrean
                    </GlassButton>
                    <GlassButton
                      variant="ghost"
                      disabled={syncingBeforeLogout}
                      onClick={() => setLogoutModalOpen(false)}
                    >
                      Batal
                    </GlassButton>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-neutral-200 bg-neutral-50 text-neutral-950">
                      <LogOut className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <h3 id="logout-modal-title" className="text-base font-semibold tracking-tight text-neutral-950">
                        Konfirmasi Keluar Akun
                      </h3>
                      <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
                        Apakah Anda yakin ingin keluar dari akun{' '}
                        <span className="font-medium text-neutral-950">
                          {user?.email ?? 'saat ini'}
                        </span>
                        ? Anda perlu masuk kembali untuk melanjutkan aktivitas.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200">
                    <GlassButton
                      variant="secondary"
                      size="sm"
                      onClick={() => setLogoutModalOpen(false)}
                    >
                      Batal
                    </GlassButton>
                    <GlassButton
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        setLogoutModalOpen(false);
                        logout();
                      }}
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Ya, Keluar
                    </GlassButton>
                  </div>
                </>
              )}
            </GlassCard>
          </div>
        </div>
      ) : null}
    </div>
  );
}
