import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createProject, mapApiProjectToFrontend } from '../constants/projects';
import projectsApi from '../api/projects.api';
import { useRealtimeEvent } from '../hooks/useRealtime';

const ProjectsContext = createContext(null);

/** Source unique des projets : partagée par l'administration, la documentation et la sidebar. */
export const ProjectsProvider = ({ children }) => {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadProjects = useCallback(async () => {
    try {
      const data = await projectsApi.list();
      if (Array.isArray(data)) {
        setProjects(data.map(mapApiProjectToFrontend));
      }
    } catch (err) {
      console.error('Impossible de charger les projets depuis l’API.', err);
      setProjects([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useRealtimeEvent(['project:created', 'project:updated', 'project:deleted'], loadProjects, 200);

  /** Création locale : ajoute un projet dans le frontend sans appel API immédiat */
  const addProject = useCallback(() => {
    const tempId = `new-${Date.now()}`;
    const project = createProject(tempId);
    setProjects((list) => [project, ...list]);
    return project;
  }, []);

  /** Sauvegarde dans la base de données au moment du clic sur Enregistrer */
  const saveProject = useCallback(async (draft) => {
    const isNew = Boolean(draft.isNew || String(draft.id).startsWith('new-'));
    const payload = {
      key: (draft.prefix || draft.key || '').trim().toUpperCase(),
      name: draft.name?.trim() || '',
      shortDescription: draft.tagline?.trim() || null,
      detailedDescription: draft.description?.details?.trim() || null,
      description: draft.tagline?.trim() || draft.description?.details?.trim() || null,
      techStack: draft.description?.stack || [],
      githubRepo: draft.repo?.trim() || null,
      baseUrls: draft.environments || {},
    };

    if (isNew) {
      const created = await projectsApi.create(payload);
      const mapped = mapApiProjectToFrontend(created);
      setProjects((list) => list.map((p) => (p.id === draft.id ? mapped : p)));
      return mapped;
    } else {
      const updated = await projectsApi.update(draft.id, payload);
      const mapped = mapApiProjectToFrontend(updated);
      setProjects((list) => list.map((p) => (p.id === draft.id ? mapped : p)));
      return mapped;
    }
  }, []);

  /** Suppression en base de données ou annulation d'un brouillon */
  const deleteProject = useCallback(async (id) => {
    const isNew = String(id).startsWith('new-');
    if (!isNew) {
      await projectsApi.delete(id);
    }
    setProjects((list) => list.filter((p) => p.id !== id));
  }, []);

  const value = useMemo(
    () => ({ projects, loading, refreshProjects: loadProjects, addProject, saveProject, deleteProject }),
    [projects, loading, loadProjects, addProject, saveProject, deleteProject]
  );

  return <ProjectsContext.Provider value={value}>{children}</ProjectsContext.Provider>;
};

export const useProjects = () => {
  const ctx = useContext(ProjectsContext);
  if (!ctx) throw new Error('useProjects doit être utilisé dans <ProjectsProvider>.');
  return ctx;
};
