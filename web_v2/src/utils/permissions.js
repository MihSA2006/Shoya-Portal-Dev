import { PERMISSIONS, MODULES, SYSTEM_ROLES } from '../constants/permissions';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export const CREATED_AT = new Date(2026, 7, 15, 10, 24).getTime();

export const isRestricted = (p) => p.risk === 'high' || p.risk === 'critical';
export const isGranted = (matrix, code, roleId) => !!matrix[code]?.[roleId];

/** matrix[code][roleId] = true | false (le Super Admin dispose toujours de tout). */
export function createInitialMatrix(roles = SYSTEM_ROLES) {
  const matrix = {};
  PERMISSIONS.forEach((p) => {
    matrix[p.code] = {};
    roles.forEach((r) => {
      matrix[p.code][r.id] = r.letter === 'S' || p.grants.includes(r.letter);
    });
  });
  return matrix;
}

export function createInitialMeta() {
  const meta = {};
  PERMISSIONS.forEach((p) => {
    meta[p.code] = { modifiedAt: CREATED_AT, modifiedBy: 'Admin User' };
  });
  return meta;
}

/**
 * Construit la matrice depuis les données API.
 * @param {Array} apiRoles - rôles retournés par GET /roles, chacun avec { id, actions: string[] }
 * @param {Array} knownPermissions - liste des permissions à inclure (PERMISSIONS par défaut)
 * @returns {Record<string, Record<string, boolean>>}
 */
export function matrixFromApiRoles(apiRoles, knownPermissions = PERMISSIONS) {
  const matrix = {};
  knownPermissions.forEach((p) => {
    matrix[p.code] = {};
    apiRoles.forEach((role) => {
      matrix[p.code][role.id] = Array.isArray(role.actions) && role.actions.includes(p.code);
    });
  });
  return matrix;
}

/**
 * Fusionne la matrice locale (codes du catalogue UI) avec les actions API inconnues du catalogue.
 * Les actions API non présentes dans le catalogue sont ajoutées telles quelles.
 * @param {Record<string, Record<string, boolean>>} matrix
 * @param {Array} apiRoles
 * @param {Array} knownPermissions
 */
export function mergeUnknownActions(matrix, apiRoles, knownPermissions = PERMISSIONS) {
  const knownCodes = new Set(knownPermissions.map((p) => p.code));
  const result = { ...matrix };

  apiRoles.forEach((role) => {
    if (!Array.isArray(role.actions)) return;
    role.actions.forEach((code) => {
      if (!knownCodes.has(code)) {
        if (!result[code]) result[code] = {};
        result[code][role.id] = true;
      }
    });
  });

  return result;
}

export const roleGrantCount = (matrix, roleId) =>
  PERMISSIONS.reduce((n, p) => n + (isGranted(matrix, p.code, roleId) ? 1 : 0), 0);

export function computeStats(roles, matrix) {
  return {
    roles: roles.length,
    permissions: PERMISSIONS.length,
    granted: roles.reduce((n, r) => n + roleGrantCount(matrix, r.id), 0),
    restricted: PERMISSIONS.filter(isRestricted).length,
  };
}

const isRecent = (code, changedCodes, meta) =>
  changedCodes.has(code) || (meta[code]?.modifiedAt ?? 0) > Date.now() - 7 * DAY;

/**
 * filters : { query, moduleId, roleId, access: ''|'granted'|'denied', risk, view: 'all'|'enabled'|'disabled'|'restricted'|'recent' }
 */
export function filterPermissions({ matrix, roles, filters, changedCodes, meta }) {
  const q = filters.query.trim().toLowerCase();
  const visibleRoles = filters.roleId ? roles.filter((r) => r.id === filters.roleId) : roles;

  return PERMISSIONS.filter((p) => {
    if (filters.moduleId && p.moduleId !== filters.moduleId) return false;
    if (filters.risk && p.risk !== filters.risk) return false;
    if (q && !`${p.code} ${p.label} ${p.moduleLabel} ${p.moduleShort}`.toLowerCase().includes(q)) return false;

    const grantedVisible = visibleRoles.some((r) => isGranted(matrix, p.code, r.id));
    if (filters.access === 'granted' && !grantedVisible) return false;
    if (filters.access === 'denied' && grantedVisible) return false;

    const grantedAny = roles.some((r) => isGranted(matrix, p.code, r.id));
    switch (filters.view) {
      case 'enabled': return grantedAny;
      case 'disabled': return !grantedAny;
      case 'restricted': return isRestricted(p);
      case 'recent': return isRecent(p.code, changedCodes, meta);
      default: return true;
    }
  });
}

/** Compteurs des filtres rapides (sur toutes les permissions). */
export function countViews({ matrix, roles, changedCodes, meta }) {
  const counts = { all: PERMISSIONS.length, enabled: 0, disabled: 0, restricted: 0, recent: 0 };
  PERMISSIONS.forEach((p) => {
    if (roles.some((r) => isGranted(matrix, p.code, r.id))) counts.enabled += 1;
    else counts.disabled += 1;
    if (isRestricted(p)) counts.restricted += 1;
    if (isRecent(p.code, changedCodes, meta)) counts.recent += 1;
  });
  return counts;
}

/** Regroupe une liste de permissions par module (ordre du catalogue). */
export function groupByModule(list) {
  return MODULES.map((module) => ({ module, permissions: list.filter((p) => p.moduleId === module.id) })).filter(
    (g) => g.permissions.length > 0
  );
}

export const formatDateTime = (ms) =>
  new Date(ms)
    .toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    .replace(',', '');
