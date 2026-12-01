import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';
import { useToast, type ToastVariant } from '@/state/ToastContext';

const VARIANT_STYLES: Record<ToastVariant, string> = {
  success: 'bg-neutral-950 text-white border-neutral-950',
  info: 'bg-white text-neutral-950 border-neutral-300',
  warning: 'bg-neutral-50 text-neutral-950 border-neutral-950 border-l-4',
  error: 'bg-white text-neutral-950 border-neutral-950 border-l-4 op-striped-alert',
};

function ToastIcon({ variant }: { variant: ToastVariant }) {
  if (variant === 'success') return <CheckCircle2 className="h-4 w-4 text-white shrink-0" />;
  if (variant === 'warning') return <TriangleAlert className="h-4 w-4 text-neutral-950 shrink-0" />;
  if (variant === 'error') return <AlertCircle className="h-4 w-4 text-neutral-950 shrink-0" />;
  return <Info className="h-4 w-4 text-neutral-700 shrink-0" />;
}

export function ToastContainer() {
  const { toasts, dismissToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0">
      {toasts.map((toast) => {
        const isDark = toast.variant === 'success';
        return (
          <div
            key={toast.id}
            className={`rounded-lg border px-4 py-3 flex items-start gap-3 shadow-sm ${VARIANT_STYLES[toast.variant]}`}
          >
            <div className="mt-0.5">
              <ToastIcon variant={toast.variant} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs sm:text-sm font-medium">{toast.title}</p>
              {toast.description ? (
                <p className={`mt-0.5 text-xs ${isDark ? 'text-neutral-300' : 'text-neutral-600'}`}>
                  {toast.description}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className={`rounded p-1 cursor-pointer ${
                isDark
                  ? 'text-neutral-400 hover:bg-neutral-800 hover:text-white'
                  : 'text-neutral-500 hover:bg-neutral-100 hover:text-neutral-950'
              }`}
              aria-label="Tutup notifikasi"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
