import apiClient from './client';

export const projectsApi = {
  list: () => apiClient.get('/projects'),
  create: (data) => apiClient.post('/projects', data),
  update: (id, data) => apiClient.patch(`/projects/${id}`, data),
  delete: (id) => apiClient.delete(`/projects/${id}`),
  testGithub: (repo, token) => apiClient.post('/projects/test-github', { repo, token }),
  getGithubActivity: (id) => apiClient.get(`/projects/${id}/github-activity`),
};

export default projectsApi;
