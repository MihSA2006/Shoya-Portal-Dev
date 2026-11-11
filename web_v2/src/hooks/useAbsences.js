import { useCallback, useEffect, useState } from 'react';
import { absencesApi } from '../api/absences.api';
import { usersApi } from '../api/users.api';
import { EMPLOYEES, INITIAL_ABSENCES } from '../constants/absences';

/**
 * Normalise une absence issue de l'API pour les composants React.
 */
export const normalizeAbsence = (a) => ({
  id: a.id,
  userId: a.userId,
  employeeId: a.userId,
  employee: a.user ? { id: a.userId, label: a.user.name, role: 'Membre' } : null,
  employeeName: a.user?.name ?? '',
  type: (a.type || 'conge').toLowerCase(),
  typeLabel: a.typeLabel ?? a.type,
  startDate: a.startDate,
  endDate: a.endDate,
  fullDay: a.fullDay !== undefined ? a.fullDay : !a.halfDay,
  halfDay: a.halfDay !== undefined ? a.halfDay : !a.fullDay,
  startTime: a.startTime ?? '08:00',
  endTime: a.endTime ?? '17:00',
  days: a.days ?? 1,
  reason: a.reason ?? '',
  attachment: a.attachment ?? null,
  validatorId: a.validatorId ?? (a.reviewer ? String(a.reviewer.id) : ''),
  reviewer: a.reviewer ?? null,
  validatorName: a.reviewer?.name ?? null,
  status: (a.status || 'pending').toLowerCase(),
  statusLabel: a.statusLabel ?? a.status,
  reviewNote: a.reviewNote ?? '',
  decisionNote: a.reviewNote ?? '',
  reviewedAt: a.reviewedAt ?? null,
  decidedAt: a.reviewedAt ? a.reviewedAt.slice(0, 10) : null,
  createdAt: a.createdAt,
  submittedAt: a.createdAt ? a.createdAt.slice(0, 10) : a.startDate,
  updatedAt: a.updatedAt,
});

const useAbsences = () => {
  const [absences, setAbsences] = useState([]);
  const [employees, setEmployees] = useState(EMPLOYEES);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // ── Chargement des absences et des collaborateurs ──
  const refresh = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      // Chargement en parallèle
      const [absencesRes, usersRes] = await Promise.allSettled([
        absencesApi.list(),
        usersApi.list(),
      ]);

      if (absencesRes.status === 'fulfilled' && Array.isArray(absencesRes.value)) {
        setAbsences(absencesRes.value.map(normalizeAbsence));
      } else {
        // Fallback démo si l'API n'a rien renvoyé ou est hors ligne
        setAbsences(INITIAL_ABSENCES);
      }

      if (usersRes.status === 'fulfilled' && Array.isArray(usersRes.value) && usersRes.value.length > 0) {
        const mappedUsers = usersRes.value.map((u) => ({
          id: u.id,
          label: u.name,
          role: u.role || 'Membre',
        }));
        setEmployees(mappedUsers);
      }
    } catch (err) {
      setError(err?.message ?? 'Erreur lors du chargement des absences');
      setAbsences(INITIAL_ABSENCES);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // ── Ajouter une absence ──
  const addAbsence = useCallback(async (values) => {
    let attachmentName = values.attachment ?? null;

    // Si un vrai fichier a été sélectionné, le téléverser sur le serveur
    if (values.file instanceof File || values.file instanceof Blob) {
      try {
        const uploadRes = await absencesApi.uploadAttachment(values.file);
        attachmentName = uploadRes.filename;
      } catch (uploadErr) {
        console.error('Erreur téléversement justificatif:', uploadErr);
        throw new Error(uploadErr?.message || 'Échec du téléversement du justificatif');
      }
    }

    const payload = {
      type: (values.type || 'CONGE').toUpperCase(),
      startDate: values.startDate,
      endDate: values.fullDay ? values.endDate : values.startDate,
      fullDay: values.fullDay ?? true,
      halfDay: !values.fullDay,
      startTime: !values.fullDay ? values.startTime : null,
      endTime: !values.fullDay ? values.endTime : null,
      reason: values.reason ?? '',
      attachment: attachmentName,
      validatorId: values.validatorId ?? null,
      ...(values.employeeId && !isNaN(Number(values.employeeId)) ? { userId: Number(values.employeeId) } : {}),
    };

    try {
      const created = await absencesApi.create(payload);
      const normalized = normalizeAbsence(created);
      setAbsences((prev) => [...prev, normalized]);
      return normalized;
    } catch (err) {
      // Si l'appel API échoue en mode offline/démo
      console.warn('Création API échouée, fallback local:', err);
      const mockCreated = {
        ...values,
        id: `ABS-${Date.now()}`,
        status: 'pending',
        submittedAt: new Date().toISOString().slice(0, 10),
      };
      setAbsences((prev) => [...prev, mockCreated]);
      return mockCreated;
    }
  }, []);

  // ── Mettre à jour une absence ──
  const updateAbsence = useCallback(async (id, values) => {
    let attachmentName = values.attachment;

    // Si un nouveau fichier a été sélectionné lors de la modification
    if (values.file instanceof File || values.file instanceof Blob) {
      try {
        const uploadRes = await absencesApi.uploadAttachment(values.file);
        attachmentName = uploadRes.filename;
      } catch (uploadErr) {
        console.error('Erreur téléversement justificatif:', uploadErr);
        throw new Error(uploadErr?.message || 'Échec du téléversement du justificatif');
      }
    }

    const payload = {
      ...(values.type ? { type: values.type.toUpperCase() } : {}),
      ...(values.startDate ? { startDate: values.startDate } : {}),
      ...(values.endDate ? { endDate: values.fullDay ? values.endDate : values.startDate } : {}),
      ...(values.fullDay !== undefined ? { fullDay: values.fullDay, halfDay: !values.fullDay } : {}),
      startTime: !values.fullDay ? values.startTime : null,
      endTime: !values.fullDay ? values.endTime : null,
      reason: values.reason ?? '',
      ...(attachmentName !== undefined ? { attachment: attachmentName } : {}),
      validatorId: values.validatorId ?? null,
    };

    try {
      const updated = await absencesApi.update(id, payload);
      const normalized = normalizeAbsence(updated);
      setAbsences((prev) => prev.map((a) => (String(a.id) === String(id) ? normalized : a)));
      return normalized;
    } catch (err) {
      console.warn('Mise à jour API échouée, fallback local:', err);
      setAbsences((prev) =>
        prev.map((a) => (String(a.id) === String(id) ? { ...a, ...values } : a))
      );
    }
  }, []);

  // ── Valider ou refuser (décision) ──
  const decide = useCallback(async (id, status, note = '') => {
    const decision = status.toUpperCase();
    try {
      const updated = await absencesApi.review(id, decision, note);
      const normalized = normalizeAbsence(updated);
      setAbsences((prev) => prev.map((a) => (String(a.id) === String(id) ? normalized : a)));
      return normalized;
    } catch (err) {
      console.warn('Décision API échouée, fallback local:', err);
      setAbsences((prev) =>
        prev.map((a) =>
          String(a.id) === String(id)
            ? { ...a, status, decidedAt: new Date().toISOString().slice(0, 10), decisionNote: note }
            : a
        )
      );
    }
  }, []);

  // ── Supprimer ou annuler ──
  const removeAbsence = useCallback(async (id) => {
    try {
      await absencesApi.delete(id);
      setAbsences((prev) => prev.filter((a) => String(a.id) !== String(id)));
    } catch (err) {
      console.warn('Suppression API échouée, fallback local:', err);
      setAbsences((prev) => prev.filter((a) => String(a.id) !== String(id)));
    }
  }, []);

  return {
    absences,
    employees,
    loading,
    error,
    refresh,
    addAbsence,
    updateAbsence,
    decide,
    removeAbsence,
  };
};

export default useAbsences;
