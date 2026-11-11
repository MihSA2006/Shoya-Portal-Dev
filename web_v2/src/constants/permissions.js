import {
  Crown, ShieldCheck, Users, Code2, BookOpen, Eye, UserCog, FileText, Layers, CheckSquare,
  CalendarOff, Bell, ScrollText, LayoutDashboard, GitBranch, Settings, Lock, Download, RefreshCw,
} from 'lucide-react';

/* ───────── Rôles système ───────── */
// letter : code court utilisé dans le catalogue ci-dessous (S, A, M, D, C, R)
// id     : correspond à role.code.toLowerCase() retourné par l'API
export const SYSTEM_ROLES = [
  { id: 'super_admin', letter: 'S', label: 'Super Admin',               short: 'Super Admin', description: 'Contrôle total du système',                 icon: Crown,       color: 'var(--role-doc)',   system: true, locked: true },
  { id: 'admin',       letter: 'A', label: 'Admin',                     short: 'Admin',       description: "Administration de l'application",           icon: ShieldCheck, color: 'var(--role-lead)',  system: true },
  { id: 'lead',        letter: 'M', label: 'Manager / Lead Dev',        short: 'Lead',        description: 'Gestion des équipes et des opérations',     icon: Users,       color: 'var(--accent)',     system: true },
  { id: 'dev',         letter: 'D', label: 'Développeur',               short: 'Dév.',        description: 'Opérations de développement et techniques', icon: Code2,       color: 'var(--role-admin)', system: true },
  { id: 'doc',         letter: 'C', label: 'Responsable documentation', short: 'Resp. doc',   description: 'Gestion et publication de la documentation', icon: BookOpen,    color: 'var(--role-doc)',   system: true },
  { id: 'reader',      letter: 'R', label: 'Lecteur',                   short: 'Lecteur',     description: 'Accès en lecture seule',                    icon: Eye,         color: 'var(--cyan)',       system: true },
];

export const ROLE_COLORS = [
  { id: 'accent', label: 'Vert',   value: 'var(--accent)' },
  { id: 'lead',   label: 'Bleu',   value: 'var(--role-lead)' },
  { id: 'doc',    label: 'Violet', value: 'var(--role-doc)' },
  { id: 'admin',  label: 'Or',     value: 'var(--role-admin)' },
  { id: 'cyan',   label: 'Cyan',   value: 'var(--cyan)' },
  { id: 'danger', label: 'Rouge',  value: 'var(--danger)' },
];

export const RISK_META = {
  low:      { label: 'Faible',   tone: 'accent' },
  medium:   { label: 'Moyen',    tone: 'lead' },
  high:     { label: 'Élevé',    tone: 'admin' },
  critical: { label: 'Critique', tone: 'danger' },
};

/* ───────── Catalogue des permissions ───────── */
// Les codes correspondent EXACTEMENT aux codes backend (@RequirePermission / catalog.ts).
// grants : lettres des rôles bénéficiaires par défaut (S=Super Admin, A=Admin, M=Lead, D=Dev, C=Doc, R=Reader)
const P = (code, label, grants, risk = 'low', description = '') => ({ code, label, grants, risk, description });

export const MODULES = [
  {
    id: 'users', label: 'Gestion des utilisateurs', short: 'Utilisateurs', icon: Users, resource: 'Utilisateur',
    permissions: [
      P('users.view',         'Voir les utilisateurs',                                 'SAMDCR'),
      P('users.create',       'Créer un compte utilisateur',                           'SA',     'medium'),
      P('users.update',       "Modifier les informations d'un utilisateur",            'SA',     'medium'),
      P('users.reset_password',"Réinitialiser le mot de passe d'un utilisateur",      'SA',     'high',     'Génère un nouveau mot de passe temporaire pour l\'utilisateur.'),
      P('users.reset_2fa',    "Réinitialiser la double authentification d'un utilisateur", 'SA', 'high',    "Désactive et réinitialise la 2FA d'un utilisateur."),
    ],
  },
  {
    id: 'roles', label: 'Gestion des rôles & permissions', short: 'Rôles', icon: UserCog, resource: 'Rôle',
    permissions: [
      P('roles.view',        'Voir les rôles',                                         'SAMDCR'),
      P('roles.create',      'Créer un rôle',                                          'SA',     'critical', 'Permet de créer de nouveaux rôles applicatifs.'),
      P('roles.update',      'Modifier un rôle',                                       'SA',     'critical'),
      P('roles.delete',      'Supprimer un rôle',                                      'S',      'critical'),
      P('roles.permissions', 'Attribuer des permissions à un rôle',                    'SA',     'critical', 'Permet de modifier les permissions accordées à chaque rôle.'),
    ],
  },
  {
    id: 'projects', label: 'Gestion des projets', short: 'Projets', icon: Layers, resource: 'Projet',
    permissions: [
      P('projects.view',           'Voir les projets',                                 'SAMDCR'),
      P('projects.create',         'Créer un nouveau projet',                          'SA',     'medium'),
      P('projects.update',         "Modifier les informations d'un projet",            'SAM',    'medium'),
      P('projects.delete',         'Supprimer un projet',                              'SA',     'high',     'Permet de supprimer un projet et toutes ses données associées.'),
      P('projects.rotate_token',   "Renouveler le jeton d'accès CI d'un projet",      'SA',     'high',     "Renouvelle le jeton API utilisé par la CI/CD."),
      P('projects.reorder',        'Réorganiser les sections et les endpoints',        'SAM'),
      P('projects.sections.create','Créer une section dans un projet',                 'SAMDC'),
      P('projects.guides.create',  'Créer un guide dans un projet',                   'SAMDC'),
      P('projects.errors.create',  "Ajouter un code d'erreur à un projet",            'SAM'),
      P('projects.errors.delete',  "Supprimer un code d'erreur",                      'SAM',    'medium'),
    ],
  },
  {
    id: 'sections', label: 'Sections de documentation', short: 'Sections', icon: Layers, resource: 'Section',
    permissions: [
      P('sections.update', 'Modifier une section',    'SAM'),
      P('sections.delete', 'Supprimer une section',   'SAM', 'medium'),
    ],
  },
  {
    id: 'guides', label: 'Guides de documentation', short: 'Guides', icon: BookOpen, resource: 'Guide',
    permissions: [
      P('guides.update', 'Modifier un guide',   'SAMDC'),
      P('guides.delete', 'Supprimer un guide',  'SAMDC', 'medium'),
    ],
  },
  {
    id: 'endpoints', label: 'Documentation API – Endpoints', short: 'Endpoints', icon: FileText, resource: 'Endpoint',
    permissions: [
      P('endpoints.view',             'Voir les endpoints',                             'SAMDCR'),
      P('endpoints.create',           'Créer une fiche endpoint',                       'SAMDC',  'medium'),
      P('endpoints.update',           'Modifier une fiche endpoint',                    'SAMDC',  'medium'),
      P('endpoints.params.update',    "Modifier les paramètres d'un endpoint",          'SAMDC'),
      P('endpoints.examples.update',  "Modifier les exemples d'un endpoint",            'SAMDC'),
      P('endpoints.submit',           'Soumettre une fiche endpoint pour relecture',    'SAMDC'),
      P('endpoints.publish',          'Valider et publier une fiche endpoint',          'SAMC',   'high', "Valide la documentation d'un endpoint et la publie dans la doc officielle."),
      P('endpoints.versions.restore', "Restaurer une version précédente d'un endpoint",'SAMC',   'medium'),
      P('endpoints.delete',           'Supprimer une fiche endpoint',                   'SAM',    'high',  'Supprime définitivement une fiche endpoint et son historique.'),
    ],
  },
  {
    id: 'tasks', label: 'Gestion des tâches & cycles', short: 'Tâches', icon: CheckSquare, resource: 'Tâche',
    permissions: [
      P('tasks.view',    'Voir les tâches',                                 'SAMDCR'),
      P('tasks.create',  'Créer une tâche',                                 'SAM'),
      P('tasks.update',  'Modifier une tâche',                              'SAM'),
      P('tasks.delete',  'Supprimer une tâche',                             'SAM',  'medium'),
      P('tasks.import',  'Importer des tâches depuis un fichier CSV',       'SAM'),
      P('cycles.create', 'Créer un cycle',                                  'SAM'),
      P('cycles.update', 'Modifier un cycle',                               'SAM'),
    ],
  },
  {
    id: 'absences', label: 'Gestion des absences', short: 'Absences', icon: CalendarOff, resource: 'Absence',
    permissions: [
      P('absences.view',    'Voir les absences',                            'SAMDCR'),
      P('absences.request', 'Demander une absence',                         'SAMDCR'),
      P('absences.cancel',  'Annuler une absence',                          'SAMDCR'),
      P('absences.review',  "Valider ou refuser une demande d'absence",     'SAM',    'medium'),
      P('absences.export',  "Exporter l'historique des absences",           'SA',     'medium'),
    ],
  },
  {
    id: 'audit', label: 'Audit et journaux', short: 'Audit', icon: ScrollText, resource: "Journal d'audit",
    permissions: [
      P('audit.view',    "Consulter le journal d'audit",        'SAM', 'medium'),
      P('audit.export',  "Exporter le journal d'audit",         'SA',  'high',   "Permet d'exporter le journal d'audit au format CSV."),
    ],
  },
  {
    id: 'dashboard', label: 'Tableau de bord', short: 'Tableau de bord', icon: LayoutDashboard, resource: 'Tableau de bord',
    permissions: [
      P('dashboard.view', 'Voir le tableau de bord', 'SAMDCR'),
    ],
  },
  {
    id: 'github', label: 'Intégration GitHub', short: 'GitHub', icon: GitBranch, resource: 'Dépôt GitHub',
    permissions: [
      P('github.view', "Voir l'intégration GitHub", 'SAMDCR'),
    ],
  },
  {
    id: 'docs', label: 'Documentation publique', short: 'Docs', icon: BookOpen, resource: 'Documentation',
    permissions: [
      P('docs.search',    'Rechercher dans la documentation', 'SAMDCR'),
      P('docs.changelog', 'Consulter le changelog',           'SAMDCR'),
      P('docs.export',    'Exporter la documentation',        'SAMDCR'),
    ],
  },
  {
    id: 'settings', label: 'Paramètres', short: 'Paramètres', icon: Settings, resource: 'Paramètre',
    permissions: [
      P('settings.view',   'Voir les paramètres',          'SAMDCR'),
      P('settings.update', 'Modifier les réglages du portail', 'SA', 'high'),
    ],
  },
  {
    id: 'reports', label: 'Rapports et exports', short: 'Rapports', icon: Download, resource: 'Rapport',
    permissions: [
      P('report.generate', 'Générer un rapport',         'SAMDCR'),
      P('report.download', 'Télécharger un rapport',     'SAMDCR'),
    ],
  },
];

/** Liste à plat (avec les infos du module). */
export const PERMISSIONS = MODULES.flatMap((m) =>
  m.permissions.map((p) => ({
    ...p,
    moduleId: m.id,
    moduleLabel: m.label,
    moduleShort: m.short,
    resource: m.resource,
    description: p.description || `Autorise l'action « ${p.label} » sur la ressource « ${m.resource} ».`,
  }))
);

/** Map code → permission (accès rapide). */
export const PERMISSIONS_BY_CODE = Object.fromEntries(PERMISSIONS.map((p) => [p.code, p]));

/**
 * Enrichit un rôle retourné par l'API avec les métadonnées UI (icône, couleur, lettre).
 * Les rôles système sont mappés par code (ex: 'ADMIN' → id: 'admin').
 * Les rôles personnalisés héritent de couleurs par défaut.
 */
export function enrichApiRole(apiRole) {
  const systemMatch = SYSTEM_ROLES.find(
    (r) => r.id === apiRole.id || r.id === apiRole.code?.toLowerCase()
  );
  if (systemMatch) {
    return {
      ...systemMatch,
      id: apiRole.id,
      dbId: apiRole.dbId,
      label: apiRole.label ?? systemMatch.label,
      description: apiRole.description ?? systemMatch.description,
      color: apiRole.color ?? systemMatch.color,
      system: apiRole.system ?? systemMatch.system,
      locked: apiRole.locked ?? systemMatch.locked,
    };
  }
  // Rôle personnalisé
  return {
    id: apiRole.id,
    dbId: apiRole.dbId,
    letter: apiRole.code?.[0]?.toUpperCase() ?? '?',
    label: apiRole.label,
    short: apiRole.label,
    description: apiRole.description ?? '',
    icon: RefreshCw,
    color: apiRole.color ?? 'var(--accent)',
    system: false,
    locked: false,
  };
}
