import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import type { EndpointStatus, Method, ReviewState, TaskStatus } from '../lib/types';
import { REVIEW_LABEL, STATUS_LABEL, TASK_LABEL } from '../lib/types';

export function MethodBadge({ method, small }: { method: Method; small?: boolean }) {
  return <span className={`method m-${method.toLowerCase()}${small ? ' small' : ''}`}>{method === 'DELETE' ? (small ? 'DEL' : 'DELETE') : method}</span>;
}

export function StatusBadge({ status }: { status: EndpointStatus }) {
  return <span className={`status s-${status.toLowerCase()}`}><i />{STATUS_LABEL[status]}</span>;
}

export function ReviewBadge({ state }: { state: ReviewState }) {
  return <span className={`review r-${state.toLowerCase()}`}>{REVIEW_LABEL[state]}</span>;
}

export function TaskBadge({ status }: { status: TaskStatus }) {
  return <span className={`status t-${status.toLowerCase()}`}><i />{TASK_LABEL[status]}</span>;
}

export function Progress({ value, label }: { value: number; label?: string }) {
  return (
    <span className="progress" role="meter" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={label ?? 'Complétude'}>
      <span className="bar"><span style={{ width: `${value}%` }} className={value === 100 ? 'full' : ''} /></span>
      <span className="pct">{value} %</span>
    </span>
  );
}

/** Coloration légère du JSON (sans dépendance). */
function highlightJson(src: string) {
  const esc = src.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return esc.replace(/("(?:\\u[a-fA-F0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)/g, (m) => {
    let cls = 'tk-num';
    if (/^"/.test(m)) cls = /:$/.test(m) ? 'tk-key' : 'tk-str';
    else if (/true|false/.test(m)) cls = 'tk-bool';
    else if (/null/.test(m)) cls = 'tk-null';
    return `<span class="${cls}">${m}</span>`;
  });
}

export function CodeBlock({ code, json, title, actions }: { code: string; json?: boolean; title?: ReactNode; actions?: ReactNode }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* presse-papiers indisponible */ }
  };
  return (
    <div className="code">
      <div className="code-head">
        <span className="code-title">{title}</span>
        <span className="code-actions">{actions}<button type="button" className="copy" onClick={copy}>{copied ? 'Copié' : 'Copier'}</button></span>
      </div>
      {json ? <pre dangerouslySetInnerHTML={{ __html: highlightJson(code) }} /> : <pre>{code}</pre>}
    </div>
  );
}

export function Markdown({ text }: { text: string | null | undefined }) {
  if (!text) return null;
  const html = DOMPurify.sanitize(marked.parse(text, { async: false, gfm: true, breaks: true }) as string);
  return <div className="md" dangerouslySetInnerHTML={{ __html: html }} />;
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="empty"><p className="empty-title">{title}</p>{children}</div>;
}

export function Spinner() {
  return <div className="spinner" role="status" aria-label="Chargement" />;
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    (ref.current?.querySelector<HTMLElement>('input,textarea,select') ?? ref.current?.querySelector<HTMLElement>('.modal-head ~ * button'))?.focus();
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="modal-head"><h2>{title}</h2><button className="icon-btn" onClick={onClose} aria-label="Fermer">✕</button></div>
        {children}
      </div>
    </div>
  );
}

// ----- Notifications -----
type Toast = { id: number; text: string; kind: 'ok' | 'error' };
const ToastCtx = createContext<(text: string, kind?: 'ok' | 'error') => void>(() => {});
export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const push = useCallback((text: string, kind: 'ok' | 'error' = 'ok') => {
    const id = Date.now() + Math.random();
    setList((l) => [...l, { id, text, kind }]);
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), kind === 'error' ? 6000 : 3000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" aria-live="polite">{list.map((t) => <div key={t.id} className={`toast ${t.kind}`}>{t.text}</div>)}</div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

/** Exécute une action et affiche le résultat. */
export function useAction() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = useCallback(async <T,>(fn: () => Promise<T>, success?: string): Promise<T | undefined> => {
    setBusy(true);
    try {
      const r = await fn();
      if (success) toast(success);
      return r;
    } catch (e) {
      toast((e as Error).message, 'error');
      return undefined;
    } finally {
      setBusy(false);
    }
  }, [toast]);
  return { busy, run };
}
