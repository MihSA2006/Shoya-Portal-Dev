export interface CatalogPermission {
  code: string;
  label: string;
  /** Rôles bénéficiaires par défaut : S=SUPER_ADMIN A=ADMIN M=LEAD D=DEV C=DOC R=READER */
  grants: string;
  risk?: string;
  description?: string;
}

/**
 * Catalogue canonique des permissions.
 * Les codes correspondent EXACTEMENT aux codes utilisés dans @RequirePermission().
 * Les `grants` indiquent les rôles qui reçoivent la permission par défaut au boot.
 */
export const CATALOG_PERMISSIONS: CatalogPermission[] = [
  // ── Utilisateurs ────────────────────────────────────────────────────────────
  { code: 'users.create',         label: 'Créer un compte utilisateur',                        grants: 'SA',    risk: 'medium' },
  { code: 'users.update',         label: "Modifier les informations d'un utilisateur",          grants: 'SA',    risk: 'medium' },
  { code: 'users.reset_password', label: "Réinitialiser le mot de passe d'un utilisateur",     grants: 'SA',    risk: 'high' },
  { code: 'users.reset_2fa',      label: "Réinitialiser la double authentification d'un utilisateur", grants: 'SA', risk: 'high' },

  // ── Rôles & permissions ──────────────────────────────────────────────────────
  { code: 'roles.view',           label: 'Voir les rôles',                                     grants: 'SAMDCR' },
  { code: 'roles.create',         label: 'Créer un rôle',                                      grants: 'S',     risk: 'critical' },
  { code: 'roles.update',         label: 'Modifier un rôle',                                   grants: 'S',     risk: 'critical' },
  { code: 'roles.delete',         label: 'Supprimer un rôle',                                  grants: 'S',     risk: 'critical' },
  { code: 'roles.permissions',    label: 'Attribuer des permissions à un rôle',                 grants: 'SA',    risk: 'critical' },

  // ── Projets ──────────────────────────────────────────────────────────────────
  { code: 'projects.create',           label: 'Créer un nouveau projet',                       grants: 'SA',    risk: 'medium' },
  { code: 'projects.update',           label: "Modifier les informations d'un projet",         grants: 'SAM',   risk: 'medium' },
  { code: 'projects.rotate_token',     label: "Renouveler le jeton d'accès CI d'un projet",   grants: 'SA',    risk: 'high' },
  { code: 'projects.delete',           label: 'Supprimer un projet',                           grants: 'SA',    risk: 'high' },
  { code: 'projects.sections.create',  label: 'Créer une section dans un projet',              grants: 'SAMDC' },
  { code: 'projects.guides.create',    label: 'Créer un guide dans un projet',                 grants: 'SAMDC' },
  { code: 'projects.errors.create',    label: "Ajouter un code d'erreur à un projet",          grants: 'SAM' },
  { code: 'projects.errors.delete',    label: "Supprimer un code d'erreur",                    grants: 'SAM',   risk: 'medium' },
  { code: 'projects.reorder',          label: 'Réorganiser les sections et les endpoints',     grants: 'SAM' },
  { code: 'sections.update',           label: 'Modifier une section',                          grants: 'SAM' },
  { code: 'sections.delete',           label: 'Supprimer une section',                         grants: 'SAM',   risk: 'medium' },
  { code: 'guides.update',             label: 'Modifier un guide',                             grants: 'SAMDC' },
  { code: 'guides.delete',             label: 'Supprimer un guide',                            grants: 'SAMDC', risk: 'medium' },

  // ── Endpoints ────────────────────────────────────────────────────────────────
  { code: 'endpoints.create',           label: 'Créer une fiche endpoint',                     grants: 'SAMDC' },
  { code: 'endpoints.update',           label: 'Modifier une fiche endpoint',                  grants: 'SAMDC' },
  { code: 'endpoints.params.update',    label: "Modifier les paramètres d'un endpoint",        grants: 'SAMDC' },
  { code: 'endpoints.examples.update',  label: "Modifier les exemples d'un endpoint",          grants: 'SAMDC' },
  { code: 'endpoints.submit',           label: 'Soumettre une fiche endpoint pour relecture',  grants: 'SAMDC' },
  { code: 'endpoints.publish',          label: 'Valider et publier une fiche endpoint',        grants: 'SAMC',  risk: 'high' },
  { code: 'endpoints.versions.restore', label: "Restaurer une version précédente d'un endpoint", grants: 'SAMC', risk: 'medium' },
  { code: 'endpoints.delete',           label: 'Supprimer une fiche endpoint',                 grants: 'SAM',   risk: 'high' },

  // ── Tâches & cycles ──────────────────────────────────────────────────────────
  { code: 'tasks.create',   label: 'Créer une tâche',                                          grants: 'SAM' },
  { code: 'tasks.update',   label: 'Modifier une tâche',                                       grants: 'SAM' },
  { code: 'tasks.delete',   label: 'Supprimer une tâche',                                      grants: 'SAM',  risk: 'medium' },
  { code: 'tasks.import',   label: 'Importer des tâches depuis un fichier CSV',                 grants: 'SAM' },
  { code: 'cycles.create',  label: 'Créer un cycle',                                           grants: 'SAM' },
  { code: 'cycles.update',  label: 'Modifier un cycle',                                        grants: 'SAM' },

  // ── Absences ─────────────────────────────────────────────────────────────────
  { code: 'absences.review', label: "Valider ou refuser une demande d'absence",                grants: 'SAM',  risk: 'medium' },
  { code: 'absences.export', label: "Exporter l'historique des absences",                      grants: 'SA',   risk: 'medium' },

  // ── Paramètres ───────────────────────────────────────────────────────────────
  { code: 'settings.update', label: 'Modifier les réglages du portail',                        grants: 'SA',   risk: 'high' },

  // ── Permissions génériques (UI / reporting) ──────────────────────────────────
  { code: 'users.view',         label: 'Voir les utilisateurs',                                grants: 'SAMDCR' },
  { code: 'projects.view',      label: 'Voir les projets',                                     grants: 'SAMDCR' },
  { code: 'endpoints.view',     label: 'Voir les endpoints',                                   grants: 'SAMDCR' },
  { code: 'tasks.view',         label: 'Voir les tâches',                                      grants: 'SAMDCR' },
  { code: 'absences.view',      label: 'Voir les absences',                                    grants: 'SAMDCR' },
  { code: 'absences.request',   label: 'Demander une absence',                                 grants: 'SAMDCR' },
  { code: 'absences.cancel',    label: 'Annuler une absence',                                  grants: 'SAMDCR' },
  { code: 'dashboard.view',     label: 'Voir le tableau de bord',                              grants: 'SAMDCR' },
  { code: 'audit.view',         label: "Consulter le journal d'audit",                         grants: 'SAM',  risk: 'medium' },
  { code: 'audit.export',       label: "Exporter le journal d'audit",                          grants: 'SA',   risk: 'high' },
  { code: 'settings.view',      label: 'Voir les paramètres',                                  grants: 'SAMDCR' },
  { code: 'github.view',        label: "Voir l'intégration GitHub",                            grants: 'SAMDCR' },
  { code: 'docs.search',        label: 'Rechercher dans la documentation',                     grants: 'SAMDCR' },
  { code: 'docs.changelog',     label: 'Consulter le changelog',                               grants: 'SAMDCR' },
  { code: 'docs.export',        label: 'Exporter la documentation',                            grants: 'SAMDCR' },
  { code: 'report.generate',    label: 'Générer un rapport',                                   grants: 'SAMDCR' },
  { code: 'report.download',    label: 'Télécharger un rapport',                               grants: 'SAMDCR' },
];
