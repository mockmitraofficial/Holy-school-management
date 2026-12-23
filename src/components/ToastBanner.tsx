import React, { useEffect } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

export interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'error';
}

export const ToastBanner: React.FC<{
  toast: ToastState | null;
  onDismiss: () => void;
}> = ({ toast, onDismiss }) => {
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onDismiss, 4200);
    return () => clearTimeout(t);
  }, [toast, onDismiss]);

  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed top-16 right-4 z-50 flex max-w-sm items-center gap-2.5 rounded-xl border px-4 py-3 text-sm shadow-lg transition-transform lg:top-5 ${
        toast.tone === 'success'
          ? 'border-emerald-200 bg-white text-[#111827] dark:border-emerald-500/30 dark:bg-[#1C1F26] dark:text-[#F1F3F7]'
          : 'border-red-200 bg-white text-[#111827] dark:border-red-500/30 dark:bg-[#1C1F26] dark:text-[#F1F3F7]'
      }`}
    >
      {toast.tone === 'success' ? (
        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#15803D] dark:text-emerald-400" />
      ) : (
        <AlertCircle className="h-4 w-4 shrink-0 text-[#B91C1C] dark:text-red-400" />
      )}
      <span className="flex-1 text-[13px] font-medium">{toast.message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="rounded p-0.5 text-[#6B7485] hover:bg-[#F0F2F5] dark:hover:bg-[#242832]"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};
