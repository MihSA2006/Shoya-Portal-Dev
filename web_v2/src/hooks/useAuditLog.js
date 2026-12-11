import { useState, useEffect, useCallback, useMemo } from 'react';
import { useRealtimeEvent } from './useRealtime';
import activityApi from '../api/activity.api';
import usersApi from '../api/users.api';
import projectsApi from '../api/projects.api';

/**
 * Mappe un événement brut de l'API vers la forme attendue par les composants d'audit.
 *
 * Shape de sortie :
 * {
 *   id        : string          – identifiant unique affiché ("evt-00042")
 *   time      : number          – timestamp ms (pour formatTimestamp)
 *   type      : string          – ex. "audit.login"
 *   actionKey : string          – clé canonique pour ACTIONS (dérivée du type)
 *   userId    : string          – id de l'acteur (pour le filtre)
 *   userName  : string
 *   userRole  : string
 *   resource  : string          – type + message condensé
 *   project   : string | null
 *   ip        : string
 *   result    : 'success'|'warning'|'failed'
 * }
 */
function mapEvent(row, usersById) {
  const actor = usersById[row.actorId] ?? row.actor;
  return {
    id: `evt-${String(row.id).padStart(5, '0')}`,
    rawId: row.id,
    time: new Date(row.createdAt).getTime(),
    type: row.type,
    actionKey: row.type,       // utilisé tel quel – AuditRow/AuditFilters se basent sur ACTIONS[actionKey]
    userId: actor ? String(actor.id) : 'unknown',
    userName: actor?.name ?? 'Inconnu',
    userRole: actor?.role ?? '—',
    resource: row.message,
    project: row.projectId ? String(row.projectId) : null,
    ip: row.ip ?? '—',
    result: row.result ?? 'success',
  };
}

/**
 * Hook principal du journal d'audit.
 *
 * Retourne :
 *  - events      : tableau d'événements mappés (toutes les pages chargées)
 *  - loading     : premier chargement en cours
 *  - loadingMore : chargement de page suivante en cours
 *  - error       : message d'erreur ou null
 *  - hasMore     : il reste des pages à charger
 *  - loadMore    : fonction pour charger la page suivante (infinite scroll ou bouton)
 *  - refresh     : recharge depuis le début
 *  - users       : liste { value, label } pour le filtre Utilisateur
 *  - projects    : liste { value, label } pour le filtre Projet
 */
const useAuditLog = () => {
  const [rawEvents, setRawEvents] = useState([]);
  const [usersById, setUsersById] = useState({});   // { [id]: { id, name, role } }
  const [usersList, setUsersList] = useState([]);    // [{ id, name, role }]
  const [projectsList, setProjectsList] = useState([]); // [{ id, name }]
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [cursor, setCursor] = useState(null);        // id du dernier événement chargé
  const [hasMore, setHasMore] = useState(true);

  const PAGE_SIZE = 100;

  // ── Charge les référentiels (users + projects) une seule fois ─────────────
  useEffect(() => {
    Promise.all([
      usersApi.list().catch(() => []),
      projectsApi.list().catch(() => []),
    ]).then(([users, projects]) => {
      const byId = {};
      (users ?? []).forEach((u) => {
        byId[u.id] = { id: u.id, name: u.name, role: u.role ?? '—' };
      });
      setUsersById(byId);
      setUsersList(users ?? []);
      setProjectsList(projects ?? []);
    });
  }, []);

  // ── Chargement initial ────────────────────────────────────────────────────
  const load = useCallback(async (beforeId = null, append = false) => {
    if (append) setLoadingMore(true);
    else setLoading(true);
    setError(null);

    try {
      const rows = await activityApi.list({ limit: PAGE_SIZE, before: beforeId });
      setRawEvents((prev) => (append ? [...prev, ...rows] : rows));
      setHasMore(rows.length === PAGE_SIZE);
      if (rows.length > 0) {
        setCursor(rows[rows.length - 1].id);
      }
    } catch (e) {
      setError(e.message ?? 'Erreur lors du chargement du journal');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useRealtimeEvent('audit:new', () => {
    load(null, false);
  }, 200);

  const refresh = useCallback(() => {
    setCursor(null);
    setHasMore(true);
    load(null, false);
  }, [load]);

  const loadMore = useCallback(() => {
    if (!loadingMore && hasMore) load(cursor, true);
  }, [load, cursor, hasMore, loadingMore]);

  // ── Mapping vers la shape des composants ──────────────────────────────────
  const events = useMemo(
    () => rawEvents.map((row) => mapEvent(row, usersById)),
    [rawEvents, usersById],
  );

  // ── Options de filtres dynamiques ─────────────────────────────────────────
  const userOptions = useMemo(
    () => usersList.map((u) => ({ value: String(u.id), label: u.name })),
    [usersList],
  );

  const projectOptions = useMemo(
    () => projectsList.map((p) => ({ value: p.name ?? String(p.id), label: p.name ?? `Projet ${p.id}` })),
    [projectsList],
  );

  return {
    events,
    loading,
    loadingMore,
    error,
    hasMore,
    loadMore,
    refresh,
    userOptions,
    projectOptions,
  };
};

export default useAuditLog;
