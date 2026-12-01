import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';
import { useToast, type ToastVariant } from '@/state/ToastContext';

const VARIANT_STYLES: Record<ToastVariant, string> = {
  success: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-100',
  info: 'border-sky-400/40 bg-sky-500/15 text-sky-100',
  warning: 'border-amber-400/40 bg-amber-500/15 text-amber-100',
  error: 'border-rose-400/40 bg-rose-500/15 text-rose-100',
};

function ToastIcon({ variant }: { variant: ToastVariant }) {
  if (variant === 'success') return <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" />;
  if (variant === 'warning') return <TriangleAlert className="h-4 w-4 text-amber-300 shrink-0" />;
  if (variant === 'error') return <AlertCircle className="h-4 w-4 text-rose-300 shrink-0" />;
  return <Info className="h-4 w-4 text-sky-300 shrink-0" />;
}

export function ToastContainer() {
  const { toasts, dismissToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`glass-surface rounded-xl px-4 py-3 flex items-start gap-3 ${VARIANT_STYLES[toast.variant]}`}
        >
          <div className="mt-0.5">
            <ToastIcon variant={toast.variant} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">{toast.title}</p>
            {toast.description ? (
              <p className="mt-0.5 text-xs opacity-85">{toast.description}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            className="rounded-lg p-1 opacity-70 hover:bg-white/10 hover:opacity-100 cursor-pointer"
            aria-label="Tutup notifikasi"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
