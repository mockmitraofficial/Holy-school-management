import React from 'react';
import { AlertTriangle } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = true,
  loading = false,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md rounded-xl border border-[#E3E6EC] bg-white p-6 shadow-xl dark:border-[#2D323E] dark:bg-[#1C1F26]">
        <div className="flex items-start gap-3">
          <div
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
              destructive
                ? 'bg-red-50 text-[#B91C1C] dark:bg-red-500/15 dark:text-red-400'
                : 'bg-blue-50 text-[#2563EB] dark:bg-blue-500/15 dark:text-blue-400'
            }`}
          >
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h3
              id="confirm-dialog-title"
              className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F3F7]"
            >
              {title}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#525B6B] dark:text-[#A4ACBA]">
              {description}
            </p>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="rounded-lg border border-[#E3E6EC] px-4 py-2 text-sm font-medium text-[#374151] hover:bg-[#F5F6F8] dark:border-[#323846] dark:text-[#D1D5DB] dark:hover:bg-[#242832]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-60 ${
              destructive
                ? 'bg-[#DC2626] hover:bg-red-700'
                : 'bg-[#2563EB] hover:bg-blue-700'
            }`}
          >
            {loading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
