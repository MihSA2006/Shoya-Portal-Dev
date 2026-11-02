import apiClient from './client';

export const projectsApi = {
  list: () => apiClient.get('/projects'),
};

export default projectsApi;
