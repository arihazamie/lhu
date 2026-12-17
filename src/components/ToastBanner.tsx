import { useEffect } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

export interface ToastMessage {
  kind: 'success' | 'error';
  text: string;
  fileName?: string;
}

interface ToastBannerProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function ToastBanner({ toast, onDismiss }: ToastBannerProps) {
  useEffect(() => {
    if (!toast) return;
    const timeoutMs = toast.kind === 'error' ? 6000 : 3500;
    const id = window.setTimeout(onDismiss, timeoutMs);
    return () => window.clearTimeout(id);
  }, [toast, onDismiss]);

  if (!toast) return null;

  const isSuccess = toast.kind === 'success';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`no-print fixed left-1/2 bottom-5 z-50 flex max-w-md -translate-x-1/2 items-start gap-2.5 rounded-[10px] border px-4 py-2.5 shadow-lg ${
        isSuccess
          ? 'border-[var(--line)] bg-[var(--ink)] text-[var(--bg)]'
          : 'border-[var(--bad-ink)] bg-[var(--bad-bg)] text-[var(--bad-ink)]'
      }`}
    >
      {isSuccess ? (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand)]" />
      ) : (
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      )}
      <div className="min-w-0 flex-1 text-[13px] leading-snug">
        <p className="font-semibold">{toast.text}</p>
        {toast.fileName && (
          <p className="mt-0.5 truncate text-[12px] opacity-80" title={toast.fileName}>
            {toast.fileName}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Tutup notifikasi"
        className="rounded p-0.5 opacity-65 transition hover:opacity-100 cursor-pointer"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
