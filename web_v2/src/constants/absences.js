export const ABSENCE_TYPES = [
  { id: 'conge', label: 'Congé', tone: 'accent' },
  { id: 'maladie', label: 'Maladie', tone: 'danger' },
  { id: 'permission', label: 'Permission', tone: 'lead' },
  { id: 'autre', label: 'Autre absence', tone: 'doc' },
];

export const ABSENCE_STATUSES = [
  { id: 'pending', label: 'En attente de validation', tone: 'admin' },
  { id: 'approved', label: 'Validée', tone: 'accent' },
  { id: 'rejected', label: 'Refusée', tone: 'danger' },
  { id: 'cancelled', label: 'Annulée', tone: 'muted' },
];

const toMap = (list) => Object.fromEntries(list.map((item) => [item.id, item]));
export const ABSENCE_TYPES_BY_ID = toMap(ABSENCE_TYPES);
export const ABSENCE_STATUSES_BY_ID = toMap(ABSENCE_STATUSES);
export const EMPLOYEES_BY_ID = {};
export const VALIDATORS_BY_ID = {};

export const CALENDAR_VIEWS = [
  { id: 'month', label: 'Mois' },
  { id: 'week', label: 'Semaine' },
  { id: 'list', label: 'Liste' },
];

export const PERIOD_FILTERS = [
  { id: 'month', label: 'Ce mois-ci' },
  { id: 'upcoming', label: 'À venir' },
];

export const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
export const DEFAULT_HOURS = { start: '08:00', end: '17:00' };
export const DEFAULT_REQUEST_FILTERS = { search: '', status: 'all', type: 'all', employee: 'all', period: 'all' };
export const REQUESTS_PER_PAGE = 6;
export const MAX_LANES = 2;

export const FORM_FIELDS = [
  'employeeId', 'type', 'startDate', 'endDate', 'fullDay',
  'startTime', 'endTime', 'reason', 'attachment', 'validatorId',
];
