import apiClient from './client';

export const guidesApi = {
  /** Liste des guides (filtrage optionnel par ?projectId=) */
  list: (params) => apiClient.get('/guides', { params }),
  /** Récupère un guide par son ID */
  get: (id) => apiClient.get(`/guides/${id}`),
  /** Crée un nouveau guide : { projectId, title, content } */
  create: (data) => apiClient.post('/guides', data),
  /** Met à jour un guide : { title, content, order? } */
  update: (id, data) => apiClient.patch(`/guides/${id}`, data),
  /** Supprime un guide */
  delete: (id) => apiClient.delete(`/guides/${id}`),
};

export default guidesApi;
