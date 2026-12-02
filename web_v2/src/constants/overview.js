export const HEALTH_STATUS = {
  operational: { label: 'Opérationnel', tone: 'accent' },
  degraded: { label: 'Dégradé', tone: 'admin' },
  down: { label: 'Hors service', tone: 'danger' },
  unknown: { label: 'Non configuré', tone: 'muted' },
};

export const OVERALL_LABEL = {
  operational: 'Tous les systèmes opérationnels',
  degraded: 'Performances dégradées',
  down: 'Incident en cours',
  unknown: 'Statut indisponible',
};

export const RANGES = [
  { id: '24h', label: 'Dernières 24 h', days: 1, length: 25, labels: ['00:00', '06:00', '12:00', '18:00', '24:00'] },
  { id: '7d', label: '7 derniers jours', days: 7, length: 28, labels: ['J-7', 'J-5', 'J-3', 'J-1', "Aujourd'hui"] },
  { id: '30d', label: '30 derniers jours', days: 30, length: 30, labels: ['J-30', 'J-22', 'J-15', 'J-7', "Aujourd'hui"] },
];

export const EMPTY_OVERVIEW = {
  deployMinutes: null,
  openPRs: null,
  inReview: 0,
  health: {},
  quickStart: null,
  requests: null,
  changes: [],
};
