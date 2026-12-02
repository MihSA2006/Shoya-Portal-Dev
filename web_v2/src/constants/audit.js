import {
  UserPlus, UserCog, Upload, FileText, KeyRound, Users,
  Check, X, AlertTriangle, Zap, Calendar, Shield,
  LogIn, LogOut, ShieldAlert, Lock, Activity,
} from 'lucide-react';
import GithubIcon from '../components/ui/GithubIcon';

/**
 * Catalogue des types d'actions connus.
 * Clés = valeur du champ `type` en base (API).
 */
export const ACTIONS = {
  // ── Événements d'audit réels (API) ────────────────────────────────────────
  'audit.login':             { label: 'Connexion',                         icon: LogIn,       resources: [] },
  'audit.login_failed':      { label: 'Tentative de connexion échouée',    icon: ShieldAlert, resources: [] },
  'audit.logout':            { label: 'Déconnexion',                       icon: LogOut,      resources: [] },
  'audit.2fa_enabled':       { label: 'Double auth. activée',              icon: Shield,      resources: [] },
  'audit.2fa_failed':        { label: 'Code 2FA incorrect',                icon: ShieldAlert, resources: [] },
  'audit.password_changed':  { label: 'Mot de passe modifié',              icon: Lock,        resources: [] },
  'audit.user_created':      { label: 'Utilisateur créé',                  icon: UserPlus,    resources: [] },
  'audit.user_updated':      { label: 'Utilisateur modifié',               icon: UserCog,     resources: [] },
  'audit.role_changed':      { label: 'Rôle modifié',                      icon: UserCog,     resources: [] },
  'audit.access_changed':    { label: "Accès au projet modifié",           icon: Users,       resources: [] },
  'audit.token_rotated':     { label: 'Jeton API renouvelé',               icon: KeyRound,    resources: [] },
  'audit.endpoint_published':{ label: 'Endpoint publié',                   icon: Upload,      resources: [] },
  'audit.doc_restored':      { label: 'Documentation restaurée',           icon: FileText,    resources: [] },
  'audit.github_updated':    { label: 'Intégration GitHub mise à jour',    icon: GithubIcon,  resources: [] },

};

/** Action par défaut pour les types inconnus. */
export const UNKNOWN_ACTION = { label: 'Événement', icon: Activity };

/** Résout une clé d'action en tolérant les types inconnus. */
export const resolveAction = (key) => ACTIONS[key] ?? UNKNOWN_ACTION;

export const RESULTS = {
  success: { label: 'Succès',        tone: 'accent', icon: Check },
  warning: { label: 'Avertissement', tone: 'admin',  icon: AlertTriangle },
  failed:  { label: 'Échec',         tone: 'danger', icon: X },
};

const pad = (n) => String(n).padStart(2, '0');
export const formatTimestamp = (ms) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

/* ───── Options de filtres ───── */
const withIcon = (options, icon) => options.map((o) => ({ ...o, icon }));

export const ACTION_FILTER = withIcon(
  [{ value: '', label: 'Toutes les actions' }, ...Object.entries(ACTIONS).map(([value, a]) => ({ value, label: a.label }))],
  Zap
);
export const RANGE_FILTER = withIcon(
  [
    { value: 'day',   label: 'Dernières 24 heures' },
    { value: 'week',  label: '7 derniers jours'    },
    { value: 'month', label: '30 derniers jours'   },
    { value: 'all',   label: 'Toute la période'    },
  ],
  Calendar
);
export const RESULT_FILTER = withIcon(
  [{ value: '', label: 'Tous les résultats' }, ...Object.entries(RESULTS).map(([value, r]) => ({ value, label: r.label }))],
  Shield
);

const DAY = 24 * 60 * 60 * 1000;
export const RANGE_MS = { day: DAY, week: 7 * DAY, month: 30 * DAY, all: Infinity };
