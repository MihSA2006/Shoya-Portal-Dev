import apiClient from './client';

export const usersApi = {
  list: () => apiClient.get('/users'),
  create: (user) => apiClient.post('/users', user),
  update: (id, user) => apiClient.patch(`/users/${id}`, user),
  resetPassword: (id) => apiClient.post(`/users/${id}/reset-password`),
  reset2fa: (id) => apiClient.post(`/users/${id}/reset-2fa`),
};

export default usersApi;
