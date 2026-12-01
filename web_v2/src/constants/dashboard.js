import {
  Layers, Network, Server, FileText, GitBranch, CheckCircle2, Box,
} from 'lucide-react';

export const KPI_DEFS = [
  { id: 'projects',      label: 'Total projets',                  icon: Layers,       to: '/administration/projects' },
  { id: 'endpoints',     label: 'Total endpoints',                icon: Network,      to: '/documentation' },
  { id: 'production',    label: 'Endpoints en production',        icon: Server,       to: '/documentation' },
  { id: 'documentation', label: 'Complétion de la documentation', icon: FileText,     to: '/documentation', suffix: '%' },
  { id: 'pullRequests',  label: 'Pull requests ouvertes',         icon: GitBranch,    to: '/tasks' },
  { id: 'tasks',         label: 'Tâches actives',                 icon: CheckCircle2, to: '/tasks' },
];

export const PROJECT_STATUS = {
  on_track:    { label: 'Bien couverte',    tone: 'accent' },
  in_progress: { label: 'À compléter',      tone: 'lead' },
  at_risk:     { label: 'Faible couverture', tone: 'danger' },
};

export const ALERT_SEVERITY = {
  high:   { label: 'Élevée',  tone: 'danger' },
  medium: { label: 'Moyenne', tone: 'admin' },
  low:    { label: 'Faible',  tone: 'lead' },
  info:   { label: 'Info',    tone: 'accent' },
};

export const PROJECT_ICONS = [Layers, Box, Network];