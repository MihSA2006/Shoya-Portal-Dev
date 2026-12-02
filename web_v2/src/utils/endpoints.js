import { ENDPOINTS_BY_PROJECT } from '../constants/endpoints';
import { getEndpointSlug } from './documentation';

/** Catégories d'endpoints d'un projet ([] si aucune). */
export const getCategories = (projectId) => ENDPOINTS_BY_PROJECT[projectId] ?? [];

/** Retrouve un endpoint (et sa catégorie) par son slug dans la liste des catégories. */
export const findEndpointBySlug = (categories, endpointSlug) => {
  for (const category of categories) {
    const endpoint = category.endpoints.find((e) => getEndpointSlug(e) === endpointSlug);
    if (endpoint) return { ...endpoint, category };
  }
  return null;
};

export const summarizeEndpoints = (categories) => {
  const endpoints = categories.flatMap((category) => category.endpoints);
  const withCompleteness = endpoints.filter((endpoint) =>
    endpoint.completeness != null && Number.isFinite(Number(endpoint.completeness))
  );
  const complete = withCompleteness.filter((endpoint) => Number(endpoint.completeness) >= 100).length;
  const inReview = endpoints.filter((endpoint) => endpoint.reviewState === 'IN_REVIEW').length;

  return {
    total: endpoints.length,
    complete,
    inReview,
    coverage: withCompleteness.length
      ? Math.round(withCompleteness.reduce((sum, endpoint) => sum + Number(endpoint.completeness), 0) / withCompleteness.length)
      : null,
    hasLiveData: endpoints.length === 0 || withCompleteness.length > 0,
  };
};
