import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { useReviewStore } from "../store/useReviewStore";

export function ToastContainer() {
  const toasts = useReviewStore((s) => s.toasts);
  const dismissToast = useReviewStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((toast) => {
        const icon =
          toast.variant === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-accent shrink-0" />
          ) : toast.variant === "error" ? (
            <AlertCircle className="w-4 h-4 text-cls-blunder shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-cls-great shrink-0" />
          );

        return (
          <div
            key={toast.id}
            role="status"
            className="pointer-events-auto flex items-center gap-3 rounded-xl bg-surface-elevated border border-border-strong px-3.5 py-2.5 text-sm text-ink-primary shadow-[var(--shadow-popover)] animate-toast-in"
          >
            {icon}
            <span className="flex-1 leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="p-1 rounded-md text-ink-muted hover:text-ink-primary hover:bg-surface-hover transition-colors"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
