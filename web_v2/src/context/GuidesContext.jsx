import { useCallback, useEffect, useMemo, useState } from 'react';
import { INITIAL_GUIDES, starterContent } from '../constants/guides';
import guidesApi from '../api/guides.api';
import { GuidesContext } from './guidesContext';

const newId = () => `g-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Source unique des guides : liste, création, enregistrement, consultation. */
export const GuidesProvider = ({ children }) => {
  const [guides, setGuides] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadGuides = useCallback(async () => {
    try {
      const data = await guidesApi.list();
      if (Array.isArray(data)) {
        setGuides(data.map((g) => ({ ...g, status: 'published' })));
      }
    } catch (err) {
      console.warn('Impossible de charger les guides depuis l’API, utilisation du cache initial', err);
      setGuides((curr) => (curr.length > 0 ? curr : INITIAL_GUIDES));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGuides();
  }, [loadGuides]);

  /** Crée un guide via l'API et le renvoie pour redirection vers l'éditeur. */
  const createGuide = useCallback(async ({ projectId, title, content }) => {
    const initialContent = content !== undefined ? content : starterContent(title);
    try {
      const created = await guidesApi.create({
        projectId: Number(projectId),
        title: title.trim(),
        content: initialContent,
      });
      const mapped = { ...created, status: 'published' };
      setGuides((list) => [mapped, ...list.filter((g) => g.id !== mapped.id)]);
      return mapped;
    } catch (err) {
      console.warn('Erreur lors de la création du guide via l’API, création en mémoire locale', err);
      const fallback = {
        id: newId(),
        projectId: Number(projectId),
        title: title.trim(),
        status: 'draft',
        updatedAt: Date.now(),
        content: initialContent,
      };
      setGuides((list) => [fallback, ...list]);
      return fallback;
    }
  }, []);

  /** Sauvegarde les modifications d'un guide (titre, contenu). */
  const saveGuide = useCallback(async (id, patch) => {
    const isTemp = typeof id === 'string' && id.startsWith('g-');
    if (!isTemp) {
      try {
        const updated = await guidesApi.update(id, {
          title: patch.title,
          content: patch.content,
        });
        const mapped = { ...updated, status: patch.status || 'published' };
        setGuides((list) => list.map((g) => (String(g.id) === String(id) ? { ...g, ...mapped } : g)));
        return mapped;
      } catch (err) {
        console.warn('Erreur lors de la mise à jour du guide via l’API', err);
      }
    }
    const updatedFallback = { ...patch, updatedAt: Date.now() };
    setGuides((list) => list.map((g) => (String(g.id) === String(id) ? { ...g, ...updatedFallback } : g)));
    return updatedFallback;
  }, []);

  /** Supprime un guide via l'API. */
  const deleteGuide = useCallback(async (id) => {
    const isTemp = typeof id === 'string' && id.startsWith('g-');
    if (!isTemp) {
      try {
        await guidesApi.delete(id);
      } catch (err) {
        console.warn('Erreur lors de la suppression du guide via l’API', err);
      }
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
        const mapped = { ...fetched, status: 'published' };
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
