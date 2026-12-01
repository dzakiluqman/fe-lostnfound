import { useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import {
  AlertCircle,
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
      className={`op-surface rounded-lg ${
        interactive ? 'transition-colors duration-150 hover:border-neutral-400' : ''
      } ${className}`}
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
      'bg-neutral-950 hover:bg-neutral-800 text-white font-medium border border-neutral-950',
    secondary:
      'bg-white hover:bg-neutral-100 text-neutral-950 font-medium border border-neutral-200 hover:border-neutral-300',
    danger:
      'bg-white hover:bg-neutral-950 text-neutral-950 hover:text-white font-medium border border-neutral-950',
    ghost:
      'bg-transparent hover:bg-neutral-100 text-neutral-600 hover:text-neutral-950 font-medium border border-transparent',
  };

  return (
    <button
      {...props}
      disabled={isDisabled}
      className={`inline-flex items-center justify-center gap-2 rounded-md transition-colors duration-150 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${sizeClass} ${variantClasses[variant]} ${className}`}
    >
      {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
      {children}
    </button>
  );
}

export function StatusBadge({ status }: { status: ItemStatus }) {
  const tone: Record<ItemStatus, string> = {
    active: 'bg-white text-neutral-950 border-neutral-300',
    stored_at_security: 'bg-neutral-100 text-neutral-950 border-neutral-400',
    in_claim_process: 'bg-neutral-100 text-neutral-950 border-neutral-950 border-dashed',
    resolved: 'bg-neutral-950 text-white border-neutral-950',
    cancelled: 'bg-neutral-50 text-neutral-500 border-neutral-200 line-through',
    archived_unclaimed: 'bg-neutral-50 text-neutral-600 border-neutral-200',
  };

  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium tracking-tight ${tone[status] ?? tone.active}`}
    >
      {getStatusLabel(status)}
    </span>
  );
}

export function TypeBadge({ type }: { type: ItemType }) {
  const cls =
    type === 'found'
      ? 'bg-neutral-900 text-white border-neutral-900'
      : 'bg-white text-neutral-950 border-neutral-900';

  return (
    <span className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${cls}`}>
      {getTypeLabel(type)}
    </span>
  );
}

export function FieldErrorText({ errors }: { errors?: string[] }) {
  if (!errors || errors.length === 0) return null;
  return (
    <p className="mt-1.5 flex items-center gap-1.5 border-l-2 border-neutral-950 pl-2 text-xs font-medium text-neutral-950">
      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
      <span>{errors[0]}</span>
    </p>
  );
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
    <div className="op-surface-muted op-striped-alert rounded-lg border-l-4 border-l-neutral-950 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3 text-neutral-950">
        <DatabaseBackup className="h-4 w-4 shrink-0" />
        <div className="text-xs sm:text-sm">
          <span className="font-semibold">Menampilkan data cache offline.</span>{' '}
          <span className="text-neutral-600 tabular-nums">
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
    const scrollContainer = e.currentTarget.closest('[data-app-scroll]');
    const scrollTop = scrollContainer ? scrollContainer.scrollTop : window.scrollY;
    if (scrollTop <= 4 && e.touches.length === 1) {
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
        <div className="flex items-center justify-center py-1 text-xs font-medium text-neutral-700">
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
              <div className="h-4 w-1/3 rounded bg-neutral-200" />
              <div className="mt-3 h-3 w-2/3 rounded bg-neutral-100" />
              <div className="mt-4 flex gap-2">
                <div className="h-5 w-20 rounded bg-neutral-100" />
                <div className="h-5 w-24 rounded bg-neutral-100" />
              </div>
            </GlassCard>
          ))}
        </div>
      ) : null}

      {status === 'failure' ? (
        <GlassCard className="p-8 text-center border-neutral-950 border-l-4 op-striped-alert">
          <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-md border border-neutral-950 bg-white text-neutral-950">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <h3 className="text-sm font-semibold tracking-tight text-neutral-950">
            Gagal Memuat Data{' '}
            {errorStatus ? (
              <span className="ml-1 font-mono text-xs border border-neutral-300 bg-neutral-100 px-1.5 py-0.5 rounded">
                HTTP {errorStatus}
              </span>
            ) : null}
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-xs sm:text-sm text-neutral-600">
            {error ?? 'Terjadi kendala saat mengambil data dari server.'}
          </p>
          <div className="mt-5 flex justify-center">
            <GlassButton variant="primary" size="sm" loading={isRefreshing} onClick={onRefresh}>
              <RefreshCw className="h-3.5 w-3.5" />
              Coba Lagi
            </GlassButton>
          </div>
        </GlassCard>
      ) : null}

      {status === 'empty' ? (
        <GlassCard className="p-10 text-center bg-neutral-50/70">
          <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-md border border-neutral-200 bg-white text-neutral-700">
            <Inbox className="h-5 w-5" />
          </div>
          <h3 className="text-sm font-semibold tracking-tight text-neutral-950">{emptyTitle}</h3>
          <p className="mx-auto mt-1.5 max-w-md text-xs sm:text-sm text-neutral-600">
            {emptyDescription}
          </p>
          {emptyAction ? <div className="mt-5 flex justify-center">{emptyAction}</div> : null}
        </GlassCard>
      ) : null}

      {status === 'success' ? children : null}
    </div>
  );
}
