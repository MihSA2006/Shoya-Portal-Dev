import apiClient from './client';

/**
 * Service API pour la gestion des rôles et permissions (RBAC).
 * Les codes d'actions utilisent la convention du backend : lowercase.dotted (ex: endpoints.create).
 */
const permissionsApi = {
  /**
   * Charge tous les rôles avec leurs permissions.
   * Réponse : [{ id, dbId, code, label, description, color, system, locked, actions: string[] }]
   */
  getRoles: () => apiClient.get('/roles'),

  /**
   * Charge toutes les actions disponibles (catalogue côté serveur).
   * Réponse : [{ id, code, label }]
   */
  getActions: () => apiClient.get('/actions'),

  /**
   * Crée un nouveau rôle.
   * @param {object} data - { label, description?, color?, copyFrom? }
   */
  createRole: (data) => apiClient.post('/roles', data),

  /**
   * Met à jour les informations d'un rôle (label, description, color).
   * @param {string|number} roleId - code ou id numérique du rôle
   * @param {object} data - { label?, description?, color? }
   */
  updateRole: (roleId, data) => apiClient.patch(`/roles/${roleId}`, data),

  /**
   * Supprime un rôle (uniquement les rôles non-système).
   * @param {string|number} roleId - code ou id numérique du rôle
   */
  deleteRole: (roleId) => apiClient.delete(`/roles/${roleId}`),

  /**
   * Remplace toutes les permissions d'un rôle.
   * @param {string|number} roleId - code ou id numérique du rôle
   * @param {string[]} actions - tableau de codes d'actions (ex: ['endpoints.create', 'tasks.view'])
   */
  updateRolePermissions: (roleId, actions) =>
    apiClient.post(`/roles/${roleId}/permissions`, { actions }),

  /**
   * Sauvegarde globale de la matrice rôles × permissions.
   * @param {Record<string, Record<string, boolean>>} matrix
   *   Clés : code d'action (lowercase.dotted), valeurs : { [roleId]: boolean }
   *   Ex : { 'endpoints.create': { admin: true, developer: false } }
   */
  saveMatrix: (matrix) => apiClient.post('/roles/matrix', { matrix }),
};

export default permissionsApi;
