import { X } from 'lucide-react';
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

const ToastContext = createContext(null);

const TONE_LEFT_BLOCK = {
  success: 'border-l-[6px] border-l-success',
  danger: 'border-l-[6px] border-l-danger',
  accent: 'border-l-[6px] border-l-accent',
  primary: 'border-l-[6px] border-l-primary',
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());

  const dismissToast = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const scheduleDismiss = useCallback(
    (id) => {
      const existing = timersRef.current.get(id);
      if (existing) clearTimeout(existing);
      const timer = setTimeout(() => dismissToast(id), 4000);
      timersRef.current.set(id, timer);
    },
    [dismissToast]
  );

  const pauseDismiss = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
  }, []);

  const addToast = useCallback(
    ({ title, message, tone = 'success' }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, message, tone }]);
      scheduleDismiss(id);
      return id;
    },
    [scheduleDismiss]
  );

  const value = useMemo(() => ({ addToast, dismissToast }), [addToast, dismissToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        role="region"
        aria-label="Notifications"
        aria-live="polite"
        className="fixed top-4 right-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2.5 pointer-events-none no-print"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            onMouseEnter={() => pauseDismiss(toast.id)}
            onMouseLeave={() => scheduleDismiss(toast.id)}
            onFocus={() => pauseDismiss(toast.id)}
            onBlur={() => scheduleDismiss(toast.id)}
            className={`pointer-events-auto animate-toast-in bg-surface border-[2px] border-border shadow-hard p-3.5 flex items-start justify-between gap-3 ${
              TONE_LEFT_BLOCK[toast.tone] || TONE_LEFT_BLOCK.success
            }`}
          >
            <div className="min-w-0">
              {toast.title && (
                <p className="font-mono text-xs font-semibold uppercase tracking-[0.04em] text-text">
                  {toast.title}
                </p>
              )}
              <p className="font-body text-sm text-text mt-0.5">{toast.message}</p>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center border border-border bg-surface-2 text-text hover:bg-accent hover:text-on-accent cursor-pointer shrink-0"
            >
              <X
                className="h-3.5 w-3.5"
                strokeWidth={2}
                strokeLinecap="square"
                strokeLinejoin="miter"
                aria-hidden="true"
              />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}
