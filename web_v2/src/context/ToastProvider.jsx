import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CircleAlert, CircleCheck, Info, X } from 'lucide-react';
import { ToastContext } from './toastContext';

const DEFAULT_DURATION = 4500;

const TOAST_STYLES = {
  success: {
    icon: CircleCheck,
    tone: 'text-[var(--accent)]',
    role: 'status',
    live: 'polite',
  },
  error: {
    icon: CircleAlert,
    tone: 'text-[var(--danger)]',
    role: 'alert',
    live: 'assertive',
  },
  info: {
    icon: Info,
    tone: 'text-[var(--cyan)]',
    role: 'status',
    live: 'polite',
  },
};

const ToastItem = ({ toast, onDismiss }) => {
  const { icon: Icon, tone, role, live } = TOAST_STYLES[toast.type];

  return (
    <div
      role={role}
      aria-live={live}
      className="anim-pop flex w-full max-w-sm items-start gap-3 border border-[var(--border-strong)] bg-[var(--surface)] p-4 text-sm text-[var(--text)] shadow-2xl"
    >
      <Icon size={19} className={`mt-0.5 shrink-0 ${tone}`} aria-hidden="true" />
      <p className="min-w-0 flex-1 whitespace-pre-line">{toast.message}</p>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Fermer la notification"
        className="icon-btn -mr-2 -mt-2 h-8 w-8 shrink-0"
      >
        <X size={16} />
      </button>
    </div>
  );
};

const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());

  useEffect(() => () => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current.clear();
  }, []);

  const dismiss = useCallback((id) => {
    const timer = timers.current.get(id);
    if (timer) window.clearTimeout(timer);
    timers.current.delete(id);
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const notify = useCallback((type, message, duration = DEFAULT_DURATION) => {
    if (!TOAST_STYLES[type]) throw new Error(`Type de notification invalide : ${type}`);
    if (!message) return;
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((current) => [...current, { id, type, message: String(message) }]);
    if (duration > 0) {
      timers.current.set(id, window.setTimeout(() => dismiss(id), duration));
    }
    return id;
  }, [dismiss]);

  const success = useCallback((message, duration) => notify('success', message, duration), [notify]);
  const error = useCallback((message, duration) => notify('error', message, duration), [notify]);
  const info = useCallback((message, duration) => notify('info', message, duration), [notify]);

  const value = useMemo(() => ({ notify, success, error, info, dismiss }), [notify, success, error, info, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed right-4 top-4 z-[100] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-3 sm:right-6 sm:top-6">
        {toasts.map((toast) => (
          <div key={toast.id} className="pointer-events-auto">
            <ToastItem toast={toast} onDismiss={dismiss} />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export default ToastProvider;
