import { useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import {
  AlertTriangle,
  DatabaseBackup,
  Inbox,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import type { ItemStatus, ItemType } from '@/core/types';
import type { ResourceStatus } from '@/state/useAsyncResource';
import { formatDateTime, getStatusLabel, getTypeLabel } from '../utils/format';

export function GlassCard({
  children,
  className = '',
  interactive = false,
}: {
  children: ReactNode;
  className?: string;
  interactive?: boolean;
}) {
  return (
    <div
      className={`glass-surface rounded-2xl ${interactive ? 'glass-surface-interactive' : ''} ${className}`}
    >
      {children}
    </div>
  );
}

interface GlassButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  loading?: boolean;
  size?: 'sm' | 'md';
}

export function GlassButton({
  children,
  variant = 'primary',
  loading = false,
  disabled,
  size = 'md',
  className = '',
  ...props
}: GlassButtonProps) {
  const isDisabled = Boolean(disabled || loading);
  const sizeClass = size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2.5 text-sm';

  const variantClasses: Record<NonNullable<GlassButtonProps['variant']>, string> = {
    primary:
      'bg-sky-500/85 hover:bg-sky-400/90 text-slate-950 font-semibold border border-sky-300/50 shadow-[0_6px_24px_-6px_rgba(56,189,248,0.55)]',
    secondary:
      'glass-pill hover:bg-white/15 text-slate-100 font-medium hover:border-sky-300/35',
    danger:
      'bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 font-medium border border-rose-400/35',
    ghost:
      'bg-transparent hover:bg-white/8 text-slate-300 hover:text-white border border-transparent',
  };

  return (
    <button
      {...props}
      disabled={isDisabled}
      className={`inline-flex items-center justify-center gap-2 rounded-xl transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${sizeClass} ${variantClasses[variant]} ${className}`}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
      {children}
    </button>
  );
}

export function StatusBadge({ status }: { status: ItemStatus }) {
  const tone: Record<ItemStatus, string> = {
    active: 'bg-sky-500/15 text-sky-200 border-sky-400/35',
    stored_at_security: 'bg-indigo-500/15 text-indigo-200 border-indigo-400/35',
    in_claim_process: 'bg-amber-500/15 text-amber-200 border-amber-400/35',
    resolved: 'bg-emerald-500/15 text-emerald-200 border-emerald-400/35',
    cancelled: 'bg-slate-500/20 text-slate-300 border-slate-400/25',
    archived_unclaimed: 'bg-purple-500/15 text-purple-200 border-purple-400/35',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${tone[status] ?? tone.active}`}
    >
      {getStatusLabel(status)}
    </span>
  );
}

export function TypeBadge({ type }: { type: ItemType }) {
  const cls =
    type === 'found'
      ? 'bg-teal-500/15 text-teal-200 border-teal-400/35'
      : 'bg-orange-500/15 text-orange-200 border-orange-400/35';

  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${cls}`}>
      {getTypeLabel(type)}
    </span>
  );
}

export function FieldErrorText({ errors }: { errors?: string[] }) {
  if (!errors || errors.length === 0) return null;
  return <p className="mt-1.5 text-xs text-rose-300">{errors[0]}</p>;
}

export function OfflineCacheBanner({
  savedAt,
  onRefresh,
  isRefreshing,
}: {
  savedAt: string | null;
  onRefresh: () => void;
  isRefreshing: boolean;
}) {
  return (
    <div className="glass-surface rounded-xl border-amber-400/35 bg-amber-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3 text-amber-100">
        <DatabaseBackup className="h-5 w-5 shrink-0 text-amber-300" />
        <div className="text-xs sm:text-sm">
          <span className="font-semibold">Menampilkan data cache offline.</span>{' '}
          <span className="text-amber-200/80">
            Terakhir disimpan: {formatDateTime(savedAt)}
          </span>
        </div>
      </div>
      <GlassButton size="sm" variant="secondary" loading={isRefreshing} onClick={onRefresh}>
        <RefreshCw className="h-3.5 w-3.5" />
        Coba Muat Ulang
      </GlassButton>
    </div>
  );
}

export function ResourceStateFrame({
  status,
  error,
  errorStatus,
  isFromCache,
  savedAt,
  isRefreshing,
  onRefresh,
  emptyTitle,
  emptyDescription,
  emptyAction,
  children,
}: {
  status: ResourceStatus;
  error: string | null;
  errorStatus: number | null;
  isFromCache: boolean;
  savedAt: string | null;
  isRefreshing: boolean;
  onRefresh: () => void;
  emptyTitle: string;
  emptyDescription: string;
  emptyAction?: ReactNode;
  children: ReactNode;
}) {
  const touchStartYRef = useRef<number | null>(null);
  const [pullDistance, setPullDistance] = useState(0);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (window.scrollY <= 4 && e.touches.length === 1) {
      touchStartYRef.current = e.touches[0].clientY;
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartYRef.current === null || e.touches.length !== 1) return;
    const delta = e.touches[0].clientY - touchStartYRef.current;
    if (delta > 0 && delta < 110) {
      setPullDistance(delta);
    }
  };

  const handleTouchEnd = () => {
    if (pullDistance >= 56 && !isRefreshing) {
      onRefresh();
    }
    touchStartYRef.current = null;
    setPullDistance(0);
  };

  return (
    <div
      className="space-y-4"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {pullDistance > 16 ? (
        <div className="flex items-center justify-center py-1 text-xs text-sky-300">
          <RefreshCw className={`mr-2 h-3.5 w-3.5 ${pullDistance >= 56 ? 'animate-spin' : ''}`} />
          {pullDistance >= 56 ? 'Lepas untuk memuat ulang' : 'Tarik ke bawah untuk memuat ulang'}
        </div>
      ) : null}

      {isFromCache ? (
        <OfflineCacheBanner
          savedAt={savedAt}
          onRefresh={onRefresh}
          isRefreshing={isRefreshing}
        />
      ) : null}

      {status === 'loading' ? (
        <div className="grid gap-3">
          {[1, 2, 3].map((idx) => (
            <GlassCard key={idx} className="p-5 animate-pulse">
              <div className="h-4 w-1/3 rounded bg-white/10" />
              <div className="mt-3 h-3 w-2/3 rounded bg-white/10" />
              <div className="mt-4 flex gap-2">
                <div className="h-6 w-20 rounded-full bg-white/10" />
                <div className="h-6 w-24 rounded-full bg-white/10" />
              </div>
            </GlassCard>
          ))}
        </div>
      ) : null}

      {status === 'failure' ? (
        <GlassCard className="p-8 text-center border-rose-400/30">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 border border-rose-400/30 text-rose-300">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h3 className="text-base font-semibold text-white">
            Gagal Memuat Data {errorStatus ? `(HTTP ${errorStatus})` : ''}
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-300">
            {error ?? 'Terjadi kendala saat mengambil data dari server.'}
          </p>
          <div className="mt-5 flex justify-center">
            <GlassButton variant="secondary" loading={isRefreshing} onClick={onRefresh}>
              <RefreshCw className="h-4 w-4" />
              Coba Lagi
            </GlassButton>
          </div>
        </GlassCard>
      ) : null}

      {status === 'empty' ? (
        <GlassCard className="p-10 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/8 border border-white/15 text-slate-300">
            <Inbox className="h-6 w-6" />
          </div>
          <h3 className="text-base font-semibold text-white">{emptyTitle}</h3>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-400">{emptyDescription}</p>
          {emptyAction ? <div className="mt-5 flex justify-center">{emptyAction}</div> : null}
        </GlassCard>
      ) : null}

      {status === 'success' ? children : null}
    </div>
  );
}
