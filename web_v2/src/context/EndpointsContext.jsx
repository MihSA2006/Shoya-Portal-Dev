import { useCallback, useEffect, useMemo, useState } from 'react';
import { ENDPOINTS_BY_PROJECT } from '../constants/endpoints';
import endpointsApi from '../api/endpoints.api';
import { EndpointsContext } from './endpointsContext';

export const mapStatusToLifecycle = (status) => {
  switch (status) {
    case 'IN_PROD':
    case 'DOCUMENTED':
      return 'production';
    case 'IN_TEST':
      return 'test';
    case 'IN_DEV':
      return 'development';
    case 'DEPRECATED':
      return 'deprecated';
    case 'PLANNED':
    default:
      return 'planned';
  }
};

export const mapLifecycleToStatus = (lifecycle) => {
  switch (lifecycle) {
    case 'production':
    case 'active':
      return 'IN_PROD';
    case 'test':
      return 'IN_TEST';
    case 'development':
    case 'dev':
      return 'IN_DEV';
    case 'deprecated':
      return 'DEPRECATED';
    case 'planned':
    case 'draft':
    default:
      return 'PLANNED';
  }
};

export const mapCompletenessToDoc = (completeness, reviewState) => {
  if (completeness >= 100) return 'complete';
  if (reviewState === 'IN_REVIEW') return 'review';
  if (completeness > 50) return 'progress';
  return 'incomplete';
};

/** Catalogue d'endpoints branché sur l'API : partagé par l'espace Saisie et les formulaires. */
export const EndpointsProvider = ({ children }) => {
  const [catalog, setCatalog] = useState({});
  const [endpointsList, setEndpointsList] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadEndpoints = useCallback(async () => {
    try {
      const [tree, list] = await Promise.all([
        endpointsApi.getTree().catch((err) => {
          console.warn('Erreur chargement tree API:', err);
          return [];
        }),
        endpointsApi.list().catch((err) => {
          console.warn('Erreur chargement list API:', err);
          return [];
        }),
      ]);

      const listMap = new Map((Array.isArray(list) ? list : []).map((e) => [e.id, e]));

      if (Array.isArray(tree) && tree.length > 0) {
        const newCatalog = {};
        tree.forEach((proj) => {
          newCatalog[proj.id] = (proj.sections || []).map((sec) => ({
            id: sec.id,
            name: sec.name,
            icon: 'box',
            endpoints: (sec.endpoints || []).map((ep) => {
              const full = listMap.get(ep.id) || ep;
              return {
                id: ep.id,
                name: ep.title,
                method: ep.method,
                path: ep.path,
                version: ep.version || 'v1',
                status: ep.status === 'DEPRECATED' ? 'deprecated' : ep.status === 'PLANNED' ? 'draft' : 'active',
                completeness: ep.completeness,
                reviewState: ep.reviewState,
                raw: full,
                meta: {
                  lifecycle: mapStatusToLifecycle(ep.status),
                  doc: mapCompletenessToDoc(ep.completeness, ep.reviewState),
                  owner: full.owner?.name
                    ? `@${full.owner.name.toLowerCase().replace(/\s+/g, '')}`
                    : (proj.docOwner || '@dev'),
                  minutes: full.updatedAt
                    ? Math.max(0, Math.floor((Date.now() - new Date(full.updatedAt).getTime()) / 60000))
                    : 0,
                  version: ep.version || 'v1',
                },
              };
            }),
          }));
        });
        setCatalog(newCatalog);
        setEndpointsList(list);
      } else {
        setCatalog(ENDPOINTS_BY_PROJECT);
      }
    } catch (err) {
      console.warn('Impossible de charger les endpoints depuis l’API, utilisation du cache initial', err);
      setCatalog((curr) => (Object.keys(curr).length > 0 ? curr : ENDPOINTS_BY_PROJECT));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEndpoints();
  }, [loadEndpoints]);

  const getCategories = useCallback((projectId) => catalog[projectId] ?? [], [catalog]);

  /** Crée un endpoint via l'API. `project` = objet projet. */
  const addEndpoint = useCallback(
    async ({
      project,
      section,
      sectionId,
      method,
      path,
      name,
      title,
      version,
      status = 'planned',
      description,
      authRequired,
      taskId,
      taskIds,
      params,
      examples,
      errorCodes,
    }) => {
      const cleanTitle = (title || name || '').trim();
      const cleanPath = (path || '').trim();
      const payload = {
        projectId: Number(project.id),
        sectionId: sectionId ? Number(sectionId) : undefined,
        section: section || undefined,
        method: (method || 'GET').toUpperCase(),
        path: cleanPath.startsWith('/') ? cleanPath : `/${cleanPath}`,
        title: cleanTitle,
        version: version || 'v1',
        status: mapLifecycleToStatus(status),
        description: description || undefined,
        authRequired: authRequired || undefined,
        taskId: taskId ? Number(taskId) : undefined,
        taskIds: Array.isArray(taskIds)
          ? taskIds.map(Number)
          : taskId
          ? [Number(taskId)]
          : undefined,
        params: Array.isArray(params) ? params : undefined,
        examples: Array.isArray(examples) ? examples : undefined,
        errorCodes: Array.isArray(errorCodes) ? errorCodes : undefined,
      };

      try {
        const created = await endpointsApi.create(payload);
        await loadEndpoints();
        return created;
      } catch (err) {
        console.error('Erreur lors de la création de l’endpoint via l’API', err);
        throw err;
      }
    },
    [loadEndpoints]
  );

  const deleteEndpoint = useCallback(
    async (id) => {
      try {
        await endpointsApi.delete(id);
        await loadEndpoints();
      } catch (err) {
        console.error('Erreur lors de la suppression de l’endpoint', err);
        throw err;
      }
    },
    [loadEndpoints]
  );

  const value = useMemo(
    () => ({
      catalog,
      endpointsList,
      loading,
      refreshEndpoints: loadEndpoints,
      getCategories,
      addEndpoint,
      deleteEndpoint,
    }),
    [catalog, endpointsList, loading, loadEndpoints, getCategories, addEndpoint, deleteEndpoint]
  );

  return <EndpointsContext.Provider value={value}>{children}</EndpointsContext.Provider>;
};
