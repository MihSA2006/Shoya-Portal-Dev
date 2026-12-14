import { useCallback, useEffect, useState } from 'react';
import { Bell, Check, CheckCheck, ExternalLink, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import alertsApi from '../api/alerts.api';
import { useRealtimeEvent } from '../hooks/useRealtime';

const RULE_LABELS = {
  'pr-too-old': 'Pull request trop ancienne',
  'task-inactive': 'Tâche inactive',
  'invalid-task-branch': 'Branche de tâche invalide',
  'prod-doc-incomplete': 'Documentation de production incomplète',
};

const dateTime = (value) => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));

export default function Notifications() {
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try {
      const result = await alertsApi.notifications();
      setItems(result.items);
      setUnreadCount(result.unreadCount);
      setError('');
    } catch (requestError) {
      setError(requestError.message || 'Impossible de charger les notifications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    alertsApi.notifications()
      .then((result) => {
        if (!active) return;
        setItems(result.items);
        setUnreadCount(result.unreadCount);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Impossible de charger les notifications.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  useRealtimeEvent('alert:notification', refresh);

  const markRead = async (id) => {
    setError('');
    try {
      await alertsApi.markRead(id);
      setItems((current) => current.map((item) => item.id === id ? { ...item, readAt: new Date().toISOString() } : item));
      setUnreadCount((count) => Math.max(0, count - 1));
      window.dispatchEvent(new Event('alerts:read'));
    } catch (requestError) {
      setError(requestError.message || 'Impossible de marquer cette notification comme lue.');
    }
  };

  const markAllRead = async () => {
    setError('');
    try {
      await alertsApi.markAllRead();
      const now = new Date().toISOString();
      setItems((current) => current.map((item) => ({ ...item, readAt: item.readAt ?? now })));
      setUnreadCount(0);
      window.dispatchEvent(new Event('alerts:read'));
    } catch (requestError) {
      setError(requestError.message || 'Impossible de marquer les notifications comme lues.');
    }
  };

  return (
    <div className="page-content-enter space-y-5">
      <header className="cut-frame flex flex-wrap items-center justify-between gap-4 px-5 py-4 [--frame-bg:var(--surface)]">
        <div className="flex items-center gap-4">
          <Bell size={34} className="shrink-0 text-[var(--accent)]" />
          <div>
            <h1 className="font-display text-3xl font-semibold text-[var(--text)]">Notifications</h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              {unreadCount ? `${unreadCount} notification${unreadCount === 1 ? '' : 's'} non lue${unreadCount === 1 ? '' : 's'}` : 'Toutes vos alertes du portail.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={markAllRead}
          disabled={!unreadCount}
          className="inline-flex items-center gap-2 border border-[var(--border-strong)] px-3 py-2 text-sm text-[var(--text-soft)] hover:text-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <CheckCheck size={16} /> Tout marquer comme lu
        </button>
      </header>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 border border-[var(--danger)] px-4 py-3 text-sm text-[var(--danger)]" role="alert">
          <span>{error}</span>
          <button type="button" onClick={refresh} className="inline-flex items-center gap-2 hover:underline">
            <RefreshCw size={15} /> Réessayer
          </button>
        </div>
      )}

      <section className="cut-open [--frame-bg:var(--surface)]">
        {loading ? (
          <p className="p-8 text-center text-sm text-[var(--text-muted)]">Chargement des notifications…</p>
        ) : items.length ? (
          <ul className="divide-y divide-[var(--border)]">
            {items.map((item) => (
              <li key={item.id} className={`flex flex-wrap items-start gap-4 p-5 ${item.readAt ? '' : 'bg-[var(--accent-tint)]/20'}`}>
                <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${item.readAt ? 'bg-[var(--border-strong)]' : 'bg-[var(--accent)]'}`} />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--accent)]">{RULE_LABELS[item.rule] ?? item.rule}</p>
                  <p className="mt-1 text-sm font-medium text-[var(--text)]">{item.message}</p>
                  <p className="mt-2 text-xs text-[var(--text-muted)]">{dateTime(item.createdAt)}</p>
                </div>
                <div className="flex items-center gap-3">
                  {item.targetPath && (
                    <Link to={item.targetPath} className="inline-flex items-center gap-1 text-xs text-[var(--accent)] hover:underline">
                      Ouvrir <ExternalLink size={14} />
                    </Link>
                  )}
                  {!item.readAt && (
                    <button
                      type="button"
                      onClick={() => markRead(item.id)}
                      aria-label="Marquer comme lue"
                      className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--accent)]"
                    >
                      <Check size={15} /> Lu
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-10 text-center text-sm text-[var(--text-muted)]">Aucune notification pour le moment.</p>
        )}
      </section>
    </div>
  );
}
