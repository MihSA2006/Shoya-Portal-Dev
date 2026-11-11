import apiClient from './client';

/**
 * Service API pour la gestion des absences.
 */
export const absencesApi = {
  /**
   * Récupère la liste des absences.
   * @param {object} params - Filtres optionnels : from, to, userId, status, mine
   */
  list: (params = {}) => apiClient.get('/absences', { params }),

  /**
   * Crée une nouvelle demande d'absence.
   * @param {object} data - { type, startDate, endDate, fullDay, halfDay, startTime, endTime, reason, attachment, validatorId, userId? }
   */
  create: (data) => apiClient.post('/absences', data),

  /**
   * Met à jour une demande d'absence existante.
   * @param {number|string} id - ID de l'absence
   * @param {object} data - Champs modifiés
   */
  update: (id, data) => apiClient.patch(`/absences/${id}`, data),

  /**
   * Valide ou refuse une demande (ADMIN/LEAD).
   * @param {number|string} id - ID de l'absence
   * @param {'APPROVED'|'REJECTED'} decision
   * @param {string} [note] - Commentaire optionnel
   */
  review: (id, decision, note = '') => apiClient.post(`/absences/${id}/review`, { decision, note }),

  /**
   * Annule une absence.
   * @param {number|string} id - ID de l'absence
   */
  cancel: (id) => apiClient.post(`/absences/${id}/cancel`),

  /**
   * Supprime une absence en attente (ou l'annule si validée).
   * @param {number|string} id - ID de l'absence
   */
  delete: (id) => apiClient.delete(`/absences/${id}`),

  /**
   * Téléverse un fichier justificatif sur le serveur backend.
   * @param {File} file - Fichier sélectionné par l'utilisateur
   * @returns {Promise<{ filename: string, originalName: string, size: number, mimetype: string, url: string }>}
   */
  uploadAttachment: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiClient.post('/absences/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  /**
   * Télécharge un justificatif d'absence de manière sécurisée avec le token d'authentification.
   * @param {string} filename - Nom du fichier sur le serveur
   * @param {string} [downloadName] - Nom sous lequel enregistrer le fichier
   */
  downloadAttachment: async (filename, downloadName) => {
    const blob = await apiClient.get(`/absences/attachments/${encodeURIComponent(filename)}`, {
      responseType: 'blob',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = downloadName || filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },

  /**
   * Exporte les absences en CSV (ADMIN uniquement).
   * @param {number} [year] - Année à exporter
   */
  export: (year) =>
    apiClient.get('/absences/export', {
      params: year ? { year } : {},
      responseType: 'blob',
    }),
};

export default absencesApi;
