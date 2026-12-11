import { useCallback, useEffect, useMemo, useState } from 'react';
import { starterContent } from '../constants/guides';
import guidesApi from '../api/guides.api';
import { GuidesContext } from './guidesContext';
import { useRealtimeEvent } from '../hooks/useRealtime';

/** Source unique des guides : liste, création, enregistrement, consultation. */
export const GuidesProvider = ({ children }) => {
  const [guides, setGuides] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadGuides = useCallback(async () => {
    try {
      const data = await guidesApi.list();
      if (Array.isArray(data)) {
        setGuides(data);
      }
    } catch (err) {
      console.error('Impossible de charger les guides depuis l’API.', err);
      setGuides([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGuides();
  }, [loadGuides]);

  useRealtimeEvent(['guide:created', 'guide:updated', 'guide:deleted', 'project:deleted'], loadGuides, 200);

  /** Crée un guide via l'API et le renvoie pour redirection vers l'éditeur. */
  const createGuide = useCallback(async ({ projectId, title, content }) => {
    const initialContent = content !== undefined ? content : starterContent(title);
    try {
      const created = await guidesApi.create({
        projectId: Number(projectId),
        title: title.trim(),
        content: initialContent,
      });
      const mapped = created;
      setGuides((list) => [mapped, ...list.filter((g) => g.id !== mapped.id)]);
      return mapped;
    } catch (err) {
      console.error('Erreur lors de la création du guide via l’API.', err);
      throw err;
    }
  }, []);

  /** Sauvegarde les modifications d'un guide (titre, contenu). */
  const saveGuide = useCallback(async (id, patch) => {
    try {
      const updated = await guidesApi.update(id, {
        title: patch.title,
        content: patch.content,
      });
      const mapped = updated;
      setGuides((list) => list.map((g) => (String(g.id) === String(id) ? { ...g, ...mapped } : g)));
      return mapped;
    } catch (err) {
      console.error('Erreur lors de la mise à jour du guide via l’API.', err);
      throw err;
    }
  }, []);

  /** Supprime un guide via l'API. */
  const deleteGuide = useCallback(async (id) => {
    try {
      await guidesApi.delete(id);
    } catch (err) {
      console.error('Erreur lors de la suppression du guide via l’API.', err);
      throw err;
    }
    setGuides((list) => list.filter((g) => String(g.id) !== String(id)));
  }, []);

  /** Récupère un guide par ID (en cache local ou via l'API). */
  const getGuide = useCallback(
    async (id) => {
      const found = guides.find((g) => String(g.id) === String(id));
      if (found) return found;
      try {
        const fetched = await guidesApi.get(id);
        const mapped = fetched;
        setGuides((list) => [mapped, ...list.filter((g) => g.id !== mapped.id)]);
        return mapped;
      } catch (err) {
        console.warn(`Impossible de récupérer le guide ${id} depuis l’API`, err);
        return null;
      }
    },
    [guides]
  );

  const value = useMemo(
    () => ({
      guides,
      loading,
      refreshGuides: loadGuides,
      createGuide,
      saveGuide,
      deleteGuide,
      getGuide,
    }),
    [guides, loading, loadGuides, createGuide, saveGuide, deleteGuide, getGuide]
  );

  return <GuidesContext.Provider value={value}>{children}</GuidesContext.Provider>;
};
