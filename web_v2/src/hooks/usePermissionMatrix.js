import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRealtimeEvent } from './useRealtime';
import permissionsApi from '../api/permissions.api';
import { PERMISSIONS, enrichApiRole } from '../constants/permissions';
import { createInitialMatrix, createInitialMeta, matrixFromApiRoles } from '../utils/permissions';

const CURRENT_USER = 'Vous';

/**
 * État de la matrice rôles × permissions, connecté à l'API backend.
 * - Charge les rôles et leurs permissions au montage
 * - Gère les modifications locales (setGrant / setGrantMany)
 * - Sauvegarde via POST /roles/matrix
 * - Permet la création et suppression de rôle via l'API
 */
export default function usePermissionMatrix() {
  // ── État serveur (source de vérité) ──────────────────────────────────────
  const [roles, setRoles] = useState([]);
  const [matrix, setMatrix] = useState(() => createInitialMatrix([]));
  const [saved, setSaved] = useState(() => ({ matrix: createInitialMatrix(), meta: createInitialMeta() }));
  const [touched, setTouched] = useState({}); // { [code]: horodatage de la dernière modification }

  // ── États de chargement ───────────────────────────────────────────────────
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const loadedRef = useRef(false);

  // ── Chargement initial depuis l'API ───────────────────────────────────────
  useEffect(() => {
    if (loadedRef.current) return;
    loadedRef.current = true;

    setLoading(true);
    setError(null);

    permissionsApi.getRoles()
      .then((apiRoles) => {
        if (!Array.isArray(apiRoles)) throw new Error('Réponse des rôles invalide.');

        // Enrichir les rôles API avec les métadonnées UI (icône, couleur, lettre)
        const enriched = apiRoles.map(enrichApiRole);
        setRoles(enriched);

        // Construire la matrice à partir des permissions réelles
        const apiMatrix = matrixFromApiRoles(apiRoles, PERMISSIONS);
        setMatrix(apiMatrix);
        setSaved({ matrix: apiMatrix, meta: createInitialMeta() });
      })
      .catch((err) => {
        console.error('[usePermissionMatrix] Chargement API échoué :', err);
        setError(err?.message || 'Erreur de chargement des permissions');
        setRoles([]);
        const emptyMatrix = createInitialMatrix([]);
        setMatrix(emptyMatrix);
        setSaved({ matrix: emptyMatrix, meta: createInitialMeta() });
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  // ── Différences par rapport au dernier enregistrement ────────────────────
  const changed = useMemo(() => {
    const codes = new Set();
    let cells = 0;
    PERMISSIONS.forEach((p) =>
      roles.forEach((r) => {
        if (!!matrix[p.code]?.[r.id] !== !!saved.matrix[p.code]?.[r.id]) {
          codes.add(p.code);
          cells += 1;
        }
      })
    );
    useRealtimeEvent(
    'role:updated',
    () => {
      if (!changed) reload();
    },
    200,
  );

  return { codes, cells };
  }, [matrix, saved, roles]);

  // Métadonnées affichées : modifiées dans la session → « Vous », sinon dernier enregistrement
  const meta = useMemo(() => {
    const out = {};
    PERMISSIONS.forEach((p) => {
      out[p.code] = changed.codes.has(p.code)
        ? { modifiedAt: touched[p.code], modifiedBy: CURRENT_USER }
        : saved.meta[p.code];
    });
    return out;
  }, [changed, touched, saved]);

  const isLocked = useCallback((roleId) => !!roles.find((r) => r.id === roleId)?.locked, [roles]);

  const setGrantMany = useCallback(
    (codes, roleId, value) => {
      if (isLocked(roleId)) return;
      const now = Date.now();
      setMatrix((m) => {
        const next = { ...m };
        codes.forEach((code) => { next[code] = { ...m[code], [roleId]: value }; });
        return next;
      });
      setTouched((t) => {
        const next = { ...t };
        codes.forEach((code) => { next[code] = now; });
        return next;
      });
    },
    [isLocked]
  );

  const setGrant = useCallback((code, roleId, value) => setGrantMany([code], roleId, value), [setGrantMany]);

  const reset = useCallback(() => {
    setMatrix(saved.matrix);
    setTouched({});
  }, [saved]);

  // ── Sauvegarde via l'API ──────────────────────────────────────────────────
  const save = useCallback(async () => {
    setSaving(true);
    setError(null);
    try {
      // Construire la matrice pour l'API : { [actionCode]: { [roleId]: boolean } }
      // On n'envoie que les permissions connues du catalogue
      const apiMatrix = {};
      PERMISSIONS.forEach((p) => {
        apiMatrix[p.code] = {};
        roles.forEach((r) => {
          apiMatrix[p.code][r.id] = !!matrix[p.code]?.[r.id];
        });
      });

      await permissionsApi.saveMatrix(apiMatrix);

      const nextMeta = { ...saved.meta };
      changed.codes.forEach((code) => {
        nextMeta[code] = { modifiedAt: touched[code] ?? Date.now(), modifiedBy: CURRENT_USER };
      });
      setSaved({ matrix, meta: nextMeta });
      setTouched({});
    } catch (err) {
      const msg = err?.message || 'Erreur lors de la sauvegarde';
      setError(msg);
      throw err; // Remonter pour que la page puisse afficher un toast
    } finally {
      setSaving(false);
    }
  }, [saved, changed, touched, matrix, roles]);

  // ── Création de rôle via l'API ────────────────────────────────────────────
  const createRole = useCallback(async ({ label, description, color, copyFrom }) => {
    setError(null);
    try {
      const apiRole = await permissionsApi.createRole({ label, description, color, copyFrom });
      const enriched = enrichApiRole(apiRole);

      // Initialiser les colonnes de ce rôle dans la matrice
      const withRole = (m) => {
        const next = {};
        PERMISSIONS.forEach((p) => {
          next[p.code] = {
            ...m[p.code],
            [enriched.id]: Array.isArray(apiRole.actions) && apiRole.actions.includes(p.code),
          };
        });
        return next;
      };

      setRoles((r) => [...r, enriched]);
      setMatrix(withRole);
      setSaved((s) => ({ ...s, matrix: withRole(s.matrix) }));
      return enriched.id;
    } catch (err) {
      const msg = err?.message || 'Erreur lors de la création du rôle';
      setError(msg);
      throw err;
    }
  }, []);

  // ── Suppression de rôle via l'API ─────────────────────────────────────────
  const deleteRole = useCallback(async (id) => {
    const role = roles.find((r) => r.id === id);
    if (!role) return;
    setError(null);

    try {
      // Utiliser le dbId si disponible, sinon le code en uppercase
      const identifier = role.dbId ?? id.toUpperCase();
      await permissionsApi.deleteRole(identifier);

      const without = (m) => {
        const next = {};
        PERMISSIONS.forEach((p) => {
          next[p.code] = Object.fromEntries(
            Object.entries(m[p.code] ?? {}).filter(([roleId]) => roleId !== id)
          );
        });
        return next;
      };

      setRoles((r) => r.filter((role) => role.id !== id));
      setMatrix(without);
      setSaved((s) => ({ ...s, matrix: without(s.matrix) }));
    } catch (err) {
      const msg = err?.message || 'Erreur lors de la suppression du rôle';
      setError(msg);
      throw err;
    }
  }, [roles]);

  // ── Rechargement manuel depuis l'API ──────────────────────────────────────
  const reload = useCallback(() => {
    loadedRef.current = false;
    setLoading(true);
    setError(null);

    permissionsApi.getRoles()
      .then((apiRoles) => {
        if (!Array.isArray(apiRoles)) throw new Error('Réponse des rôles invalide.');
        const enriched = apiRoles.map(enrichApiRole);
        setRoles(enriched);
        const apiMatrix = matrixFromApiRoles(apiRoles, PERMISSIONS);
        setMatrix(apiMatrix);
        setSaved({ matrix: apiMatrix, meta: createInitialMeta() });
        setTouched({});
      })
      .catch((err) => {
        setError(err?.message || 'Erreur de rechargement');
      })
      .finally(() => {
        setLoading(false);
        loadedRef.current = true;
      });
  }, []);

  useRealtimeEvent(
    'role:updated',
    () => {
      if (!changed) reload();
    },
    200,
  );

  return {
    // Données
    roles,
    matrix,
    meta,
    changed,
    // États
    loading,
    saving,
    error,
    // Actions locales
    setGrant,
    setGrantMany,
    reset,
    // Actions API
    save,
    createRole,
    deleteRole,
    reload,
  };
}
