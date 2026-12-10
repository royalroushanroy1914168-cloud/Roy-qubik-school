import React from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export interface ToastMessage {
  type: 'success' | 'error';
  text: string;
}

interface ToastBannerProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export const ToastBanner: React.FC<ToastBannerProps> = ({ toast, onDismiss }) => {
  if (!toast) return null;
  const isSuccess = toast.type === 'success';
  return (
    <div
      className={`no-print fixed bottom-5 right-5 z-50 flex max-w-md items-start gap-3 rounded-lg border px-4 py-3 shadow-lg ${
        isSuccess
          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
          : 'border-rose-200 bg-rose-50 text-rose-900'
      }`}
      role="alert"
    >
      {isSuccess ? (
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
      ) : (
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
      )}
      <p className="text-sm font-medium leading-snug">{toast.text}</p>
      <button
        type="button"
        onClick={onDismiss}
        className="ml-2 rounded p-0.5 opacity-70 hover:opacity-100"
        aria-label="Close message"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};
