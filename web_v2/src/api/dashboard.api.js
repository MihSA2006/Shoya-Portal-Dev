import apiClient from './client';

const dashboardApi = {
  overview: (cycleId, projectId) => apiClient.get('/dashboard', {
    params: {
      cycleId: cycleId || undefined,
      projectId: projectId || undefined,
    },
  }),
};

export default dashboardApi;
