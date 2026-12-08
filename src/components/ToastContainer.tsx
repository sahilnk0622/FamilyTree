import { CheckCircle2, X, XCircle } from 'lucide-react';
import { useFamily } from '../context/FamilyContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useFamily();
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl border bg-[#151C17] text-sm ${
            toast.type === 'success'
              ? 'border-[#22C55E]/40 text-[#F5F5F5]'
              : 'border-[#DC2626]/50 text-[#F5F5F5]'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" />
          ) : (
            <XCircle className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5" />
          )}
          <span className="flex-1 leading-snug">{toast.message}</span>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
            className="text-[#A3A3A3] hover:text-[#F5F5F5] p-0.5 rounded transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
