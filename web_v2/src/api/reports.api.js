import apiClient from './client';

const reportsApi = {
  list: (params = {}) => apiClient.get('/reports', {
    params: {
      week: params.week || undefined,
      type: params.type || undefined,
      cycleNumber: params.cycleNumber || undefined,
      year: params.year || undefined,
      search: params.search || undefined,
    },
  }),
  latest: (type = 'weekly') => apiClient.get('/reports/latest', { params: { type } }),
  trigger: (payload = { type: 'weekly', sendEmail: true }) => apiClient.post('/reports/trigger', payload),
  sendEmail: (id) => apiClient.post(`/reports/${id}/send-email`),
};

export default reportsApi;
