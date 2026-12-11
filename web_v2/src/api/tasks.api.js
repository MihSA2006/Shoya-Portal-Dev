import apiClient from './client';

export const tasksApi = {
  list: (params = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== 'all')
    );
    return apiClient.get('/tasks', { params: cleanParams });
  },

  get: (code) => apiClient.get(`/tasks/${encodeURIComponent(code)}`),

  create: (data) => apiClient.post('/tasks', data),

  update: (code, data) => apiClient.patch(`/tasks/${encodeURIComponent(code)}`, data),

  updateSubtasks: (code, acceptanceCriteria) =>
    apiClient.patch(`/tasks/${encodeURIComponent(code)}/subtasks`, { acceptanceCriteria }),

  delete: (code) => apiClient.delete(`/tasks/${encodeURIComponent(code)}`),

  cycles: () => apiClient.get('/cycles'),

  currentCycle: () => apiClient.get('/cycles/current'),

  createCycle: (data) => apiClient.post('/cycles', data),
};

export default tasksApi;
