import apiClient from './client';

const alertsApi = {
  getConfig: () => apiClient.get('/settings/alert-rules'),
  saveConfig: (config) => apiClient.put('/settings/alert-rules', config),
  notifications: () => apiClient.get('/alerts/notifications'),
  markRead: (id) => apiClient.put(`/alerts/notifications/${id}/read`),
  markAllRead: () => apiClient.put('/alerts/notifications/read-all'),
};

export default alertsApi;
