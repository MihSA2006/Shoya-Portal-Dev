import apiClient from './client';

/**
 * API du journal d'audit.
 * Toutes les routes nécessitent un token ADMIN (filtré côté serveur).
 */
const activityApi = {
  /**
   * Récupère la liste des événements d'audit.
   * @param {object} params
   * @param {string}  [params.type]       - Préfixe du type (ex. "audit.")
   * @param {string}  [params.result]     - success | warning | failed
   * @param {number}  [params.actorId]    - Filtrer par auteur
   * @param {number}  [params.projectId]  - Filtrer par projet
   * @param {number}  [params.before]     - Curseur (id) pour la pagination infinie
   * @param {number}  [params.limit]      - Nombre max d'entrées (défaut 50, max 200)
   * @param {'1'|undefined} [params.audit] - Passer '1' pour inclure les événements audit.*
   */
  list: (params = {}) =>
    apiClient.get('/activity', {
      params: {
        audit: '1',
        type: params.type,
        result: params.result || undefined,
        actorId: params.actorId,
        projectId: params.projectId,
        before: params.before,
        limit: params.limit,
      },
    }),

  /**
   * Récupère tous les acteurs distincts présents dans les événements d'audit.
   * On réutilise /users pour peupler le filtre Utilisateur.
   */
  actors: () => apiClient.get('/users'),
};

export default activityApi;
