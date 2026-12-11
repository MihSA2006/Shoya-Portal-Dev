import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { RealtimeContext } from './realtimeContext';
import { useAuth } from '../hooks/useAuth';
import { useToast } from './toastContext';
import apiClient from '../api/client';

const POLL_INTERVAL_MS = 5000;
const TOAST_DEDUP_MS = 2500;

function resolveSocketOrigin() {
  const apiUrl = import.meta.env.VITE_API_URL;
  if (apiUrl && /^https?:\/\//i.test(apiUrl)) {
    try {
      const parsed = new URL(apiUrl);
      return parsed.origin;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

export const RealtimeProvider = ({ children }) => {
  const { user, token, checkSession, logout } = useAuth();
  const toast = useToast();
  const [mode, setMode] = useState('offline'); // 'ws' | 'polling' | 'offline'
  const [lastEventAt, setLastEventAt] = useState(null);
  const listenersRef = useRef(new Map());
  const socketRef = useRef(null);
  const recentToastsRef = useRef(new Map());

  const showDedupToast = useCallback(
    (type, message) => {
      if (!message || !toast?.[type]) return;
      const now = Date.now();
      const key = `${type}:${message}`;
      const prev = recentToastsRef.current.get(key);
      if (prev && now - prev < TOAST_DEDUP_MS) return;
      recentToastsRef.current.set(key, now);
      // Nettoyage léger des anciennes clés
      if (recentToastsRef.current.size > 50) {
        for (const [k, ts] of recentToastsRef.current.entries()) {
          if (now - ts > TOAST_DEDUP_MS * 4) recentToastsRef.current.delete(k);
        }
      }
      toast[type](message);
    },
    [toast],
  );

  const subscribe = useCallback((eventName, handler) => {
    const map = listenersRef.current;
    if (!map.has(eventName)) map.set(eventName, new Set());
    const set = map.get(eventName);
    set.add(handler);
    return () => {
      set.delete(handler);
      if (set.size === 0) map.delete(eventName);
    };
  }, []);

  const dispatchEvent = useCallback(
    (eventName, payload) => {
      setLastEventAt(Date.now());

      // Synchronisation session si l'utilisateur courant est modifié
      if (eventName === 'user:updated' && user && payload?.id === user.id) {
        if (payload.active === false) {
          logout();
          return;
        }
        checkSession();
      }

      // Notifications Toast temps réel
      if (eventName === 'github:event') {
        const suffix = payload?.taskCode ? ` (${payload.taskCode})` : '';
        if (payload?.type === 'create') {
          showDedupToast('info', `GitHub : branche ${payload.branch || ''} créée${suffix}`);
        } else if (payload?.type === 'push') {
          showDedupToast('info', `GitHub : nouveaux commits sur ${payload.branch || 'branche'}${suffix}`);
        } else if (['pull_request.opened', 'pull_request.reopened', 'pull_request.ready_for_review'].includes(payload?.type)) {
          showDedupToast('info', `GitHub : PR #${payload.prNumber ?? ''} ouverte${suffix}`);
        } else if (payload?.type === 'pull_request.closed') {
          showDedupToast('success', `GitHub : PR #${payload.prNumber ?? ''} mise à jour${suffix}`);
        } else if (payload?.type === 'deployment_status') {
          showDedupToast('success', `GitHub : déploiement terminé sur ${payload.repo || 'le projet'}`);
        }
      } else if (eventName === 'integrations:openapi_imported') {
        showDedupToast(
          'success',
          `OpenAPI ${payload?.projectKey || ''} importé (${payload?.added ?? 0} ajouté(s), ${payload?.changed ?? 0} modifié(s))`,
        );
      } else if (eventName === 'absence:updated' && user && payload?.userId === user.id && ['APPROVED', 'REJECTED'].includes(payload?.status)) {
        const label = payload.status === 'APPROVED' ? 'validée' : 'refusée';
        showDedupToast(payload.status === 'APPROVED' ? 'success' : 'error', `Votre demande d'absence a été ${label}`);
      } else if (eventName === 'activity:new' && payload?.message) {
        const isOtherActor = !user || payload.actor?.id !== user.id;
        const type = String(payload.type || '');
        const isAlreadyHandled = type.startsWith('github.') || type.startsWith('openapi.');
        if (isOtherActor && !isAlreadyHandled) {
          if (type === 'absence.approved') showDedupToast('success', payload.message);
          else if (type === 'absence.rejected') showDedupToast('error', payload.message);
          else showDedupToast('info', payload.message);
        }
      }

      const handlers = listenersRef.current.get(eventName);
      if (handlers) {
        handlers.forEach((fn) => {
          try {
            fn(payload, eventName);
          } catch (err) {
            console.error(`Erreur listener temps réel (${eventName})`, err);
          }
        });
      }

      const wildcard = listenersRef.current.get('*');
      if (wildcard) {
        wildcard.forEach((fn) => {
          try {
            fn(payload, eventName);
          } catch (err) {
            console.error(`Erreur listener temps réel (* ${eventName})`, err);
          }
        });
      }
    },
    [user, checkSession, logout, showDedupToast],
  );

  const isActiveSession = Boolean(user && token && !user.mustSetup2fa);

  useEffect(() => {
    if (!isActiveSession) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      return;
    }

    let disposed = false;
    let pollTimer = null;
    let lastSeenActivityId = null;
    let wsFailures = 0;

    const runPoll = async () => {
      if (disposed) return;
      try {
        const rows = await apiClient.get('/activity', { params: { limit: 15 } });
        if (disposed || !Array.isArray(rows)) return;
        setMode((prev) => (prev === 'ws' ? prev : 'polling'));

        if (lastSeenActivityId === null) {
          lastSeenActivityId = rows.reduce((max, r) => Math.max(max, Number(r.id) || 0), 0);
          return;
        }

        const fresh = rows
          .filter((r) => (Number(r.id) || 0) > lastSeenActivityId)
          .sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0));

        for (const item of fresh) {
          lastSeenActivityId = Math.max(lastSeenActivityId, Number(item.id) || 0);
          dispatchEvent('activity:new', item);

          const type = String(item.type || '');
          const data = item.data || {};
          if (type.startsWith('github.')) {
            dispatchEvent('github:event', {
              id: item.id,
              type: type.replace('github.', ''),
              taskCode: data.task ?? null,
              branch: data.branch ?? null,
              actor: item.actor?.name ?? 'GitHub',
            });
            dispatchEvent('task:updated', { code: data.task ?? null, source: 'github' });
            dispatchEvent('endpoint:lifecycle', { source: 'github' });
          } else if (type.startsWith('openapi.')) {
            dispatchEvent('integrations:openapi_imported', {});
            dispatchEvent('endpoint:updated', { source: 'openapi' });
          } else if (type.startsWith('task.')) {
            dispatchEvent('task:updated', { code: data.task ?? null });
          } else if (type.startsWith('cycle.')) {
            dispatchEvent('cycle:created', {});
          } else if (type.startsWith('endpoint.')) {
            dispatchEvent('endpoint:updated', { id: data.endpointId ?? null });
          } else if (type.startsWith('project.')) {
            dispatchEvent('project:updated', {});
          } else if (type.startsWith('guide.')) {
            dispatchEvent('guide:updated', {});
          } else if (type.startsWith('absence.')) {
            dispatchEvent('absence:updated', { id: data.absenceId ?? null });
          }
        }
      } catch {
        if (!disposed) setMode((prev) => (prev === 'ws' ? prev : 'offline'));
      }
    };

    const startPollingFallback = () => {
      if (disposed || pollTimer) return;
      runPoll();
      pollTimer = window.setInterval(runPoll, POLL_INTERVAL_MS);
    };

    const stopPollingFallback = () => {
      if (pollTimer) {
        window.clearInterval(pollTimer);
        pollTimer = null;
      }
    };

    const origin = resolveSocketOrigin();
    const namespaceUrl = origin ? `${origin}/realtime` : '/realtime';

    const socket = io(namespaceUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1500,
      reconnectionDelayMax: 15000,
    });

    socketRef.current = socket;

    // Si le backend est sur Vercel (sans WebSocket persistant), bascule en Sync HTTP après 3s
    const fallbackTimeout = window.setTimeout(() => {
      if (!disposed && !socket.connected) {
        startPollingFallback();
      }
    }, 3000);

    socket.on('connect', () => {
      wsFailures = 0;
      stopPollingFallback();
      if (!disposed) setMode('ws');
    });

    socket.on('realtime:ready', () => {
      wsFailures = 0;
      stopPollingFallback();
      if (!disposed) setMode('ws');
    });

    socket.on('disconnect', () => {
      if (!disposed) {
        setMode('offline');
        startPollingFallback();
      }
    });

    socket.on('connect_error', () => {
      wsFailures += 1;
      if (!disposed && wsFailures >= 1) {
        startPollingFallback();
      }
    });

    socket.onAny((eventName, payload) => {
      dispatchEvent(eventName, payload);
    });

    return () => {
      disposed = true;
      window.clearTimeout(fallbackTimeout);
      stopPollingFallback();
      socket.disconnect();
      if (socketRef.current === socket) socketRef.current = null;
    };
  }, [isActiveSession, token, dispatchEvent]);

  const effectiveMode = isActiveSession ? mode : 'offline';

  const value = useMemo(
    () => ({
      connected: effectiveMode === 'ws' || effectiveMode === 'polling',
      mode: effectiveMode,
      lastEventAt,
      subscribe,
    }),
    [effectiveMode, lastEventAt, subscribe],
  );

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
};

export default RealtimeProvider;
