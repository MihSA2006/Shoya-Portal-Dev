import apiClient from './client';

export const endpointsApi = {
  /** Liste des endpoints avec filtres optionnels (?projectId=, ?sectionId=, ?status=, ?method=, ?q=) */
  list: (params) => apiClient.get('/endpoints', { params }),
  /** Récupère un endpoint complet par son ID */
  get: (id) => apiClient.get(`/endpoints/${id}`),
  /** Crée un endpoint : { projectId, section/sectionId, method, path, title, version, description, authRequired, status, params, examples, errorCodes, taskIds } */
  create: (data) => apiClient.post('/endpoints', data),
  /** Met à jour un endpoint */
  update: (id, data) => apiClient.patch(`/endpoints/${id}`, data),
  /** Remplace les paramètres d'un endpoint */
  setParams: (id, params) => apiClient.put(`/endpoints/${id}/params`, { params }),
  /** Remplace les exemples d'un endpoint */
  setExamples: (id, examples) => apiClient.put(`/endpoints/${id}/examples`, { examples }),
  /** Soumet une fiche complétée pour relecture */
  submit: (id) => apiClient.post(`/endpoints/${id}/submit`),
  /** Publie une fiche relue */
  publish: (id, data = {}) => apiClient.post(`/endpoints/${id}/publish`, data),
  /** Supprime un endpoint */
  delete: (id) => apiClient.delete(`/endpoints/${id}`),
  /** Arborescence complète de documentation : projets > sections > endpoints */
  getTree: () => apiClient.get('/docs/tree'),
  /** Sections d'un projet */
  getSections: (projectId) => apiClient.get(`/projects/${projectId}/sections`),
  /** Crée une section dans un projet */
  createSection: (projectId, data) => apiClient.post(`/projects/${projectId}/sections`, data),
};

export default endpointsApi;
