import { useCallback, useEffect, useMemo, useState } from 'react';
import endpointsApi from '../api/endpoints.api';
import { EndpointsContext } from './endpointsContext';
import { useRealtimeEvent } from '../hooks/useRealtime';

export const mapStatusToLifecycle = (status) => {
  switch (status) {
    case 'IN_PROD':
      return 'production';
    case 'DOCUMENTED':
      return 'documented';
    case 'IN_TEST':
      return 'test';
    case 'IN_DEV':
      return 'development';
    case 'DEPRECATED':
      return 'deprecated';
    case 'PLANNED':
      return 'planned';
    default:
      return 'unknown';
  }
};

export const mapLifecycleToStatus = (lifecycle) => {
  switch (lifecycle) {
    case 'production':
    case 'active':
      return 'IN_PROD';
    case 'documented':
      return 'DOCUMENTED';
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

export const mapCompletenessToDoc = (completeness) => {
  if (completeness == null) return 'unknown';
  if (completeness >= 100) return 'complete';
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
              const status = full.status ?? ep.status;
              const completeness = full.completeness ?? ep.completeness;
              const reviewState = full.reviewState ?? ep.reviewState ?? 'DRAFT';
              return {
                id: ep.id,
                name: ep.title || ep.path,
                method: ep.method,
                path: ep.path,
                version: ep.version || '',
                status: status === 'DEPRECATED' ? 'deprecated' : status === 'PLANNED' ? 'draft' : status ? 'active' : '',
                completeness,
                reviewState,
                raw: full,
                meta: {
                  lifecycle: mapStatusToLifecycle(status),
                  doc: mapCompletenessToDoc(completeness),
                  reviewState,
                  owner: full.owner?.name
                    ? `@${full.owner.name.toLowerCase().replace(/\s+/g, '')}`
                    : '',
                  minutes: full.updatedAt
                    ? Math.max(0, Math.floor((Date.now() - new Date(full.updatedAt).getTime()) / 60000))
                    : null,
                  version: ep.version || '',
                },
              };
            }),
          }));
        });
        setCatalog(newCatalog);
      } else {
        const newCatalog = {};
        (Array.isArray(list) ? list : []).forEach((endpoint) => {
          if (endpoint.projectId == null) return;
          const projectId = endpoint.projectId;
          const sectionId = endpoint.sectionId ?? endpoint.section?.id ?? 'uncategorized';
          const sectionName = endpoint.section?.name ?? endpoint.sectionName ?? 'Endpoints';
          const sections = newCatalog[projectId] ?? (newCatalog[projectId] = []);
          let section = sections.find((item) => String(item.id) === String(sectionId));
          if (!section) {
            section = { id: sectionId, name: sectionName, icon: 'box', endpoints: [] };
            sections.push(section);
          }
          section.endpoints.push({
            id: endpoint.id,
            name: endpoint.title || endpoint.name || endpoint.path,
            method: endpoint.method,
            path: endpoint.path,
            version: endpoint.version || '',
            status: endpoint.status === 'DEPRECATED' ? 'deprecated' : endpoint.status === 'PLANNED' ? 'draft' : endpoint.status ? 'active' : '',
            completeness: endpoint.completeness,
            reviewState: endpoint.reviewState ?? 'DRAFT',
            raw: endpoint,
            meta: {
              lifecycle: mapStatusToLifecycle(endpoint.status),
              doc: mapCompletenessToDoc(endpoint.completeness),
              reviewState: endpoint.reviewState ?? 'DRAFT',
              owner: endpoint.owner?.name ? `@${endpoint.owner.name.toLowerCase().replace(/\s+/g, '')}` : '',
              minutes: endpoint.updatedAt
                ? Math.max(0, Math.floor((Date.now() - new Date(endpoint.updatedAt).getTime()) / 60000))
                : null,
              version: endpoint.version || '',
            },
          });
        });
        setCatalog(newCatalog);
      }
      setEndpointsList(Array.isArray(list) ? list : []);
    } catch (err) {
      console.error('Impossible de charger les endpoints depuis l’API.', err);
      setCatalog({});
      setEndpointsList([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEndpoints();
  }, [loadEndpoints]);

  useRealtimeEvent(
    [
      'endpoint:created',
      'endpoint:updated',
      'endpoint:deleted',
      'endpoint:lifecycle',
      'integrations:openapi_imported',
      'project:created',
      'project:updated',
      'project:deleted',
    ],
    loadEndpoints,
    250,
  );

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
        version: version || undefined,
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
