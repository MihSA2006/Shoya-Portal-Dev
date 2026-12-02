// Statuts du board alignés sur les statuts Prisma.
export const TASK_STATUSES = [
  { id: 'TODO', label: 'Planifié', tone: 'muted' },
  { id: 'IN_DEV', label: 'En développement', tone: 'lead' },
  { id: 'IN_TEST', label: 'En test', tone: 'admin' },
  { id: 'MERGED', label: 'Code fusionné', tone: 'doc' },
  { id: 'DONE', label: 'Terminé', tone: 'accent' },
];

export const normalizeTaskStatus = (status) => {
  if (!status) return 'TODO';
  const map = {
    planned: 'TODO',
    in_development: 'IN_DEV',
    in_test: 'IN_TEST',
    in_review: 'MERGED',
    done: 'DONE',
  };
  return map[status] || status;
};

export const DESCRIPTION_MAX_LENGTH = 1000;
export const TASKS_ROUTE = '/tasks';
export const DOCS_ROUTE = '/documentation';
export const taskPath = (key) => `${TASKS_ROUTE}/${encodeURIComponent(key)}`;

export const STATUSES_BY_ID = Object.fromEntries(
  TASK_STATUSES.flatMap((status) => [
    [status.id, status],
    ...(status.id === 'TODO' ? [['planned', status]] : []),
    ...(status.id === 'IN_DEV' ? [['in_development', status]] : []),
    ...(status.id === 'IN_TEST' ? [['in_test', status]] : []),
    ...(status.id === 'MERGED' ? [['in_review', status]] : []),
    ...(status.id === 'DONE' ? [['done', status]] : []),
  ]),
);

export const METHOD_TONES = { GET: 'dev', POST: 'lead', PUT: 'admin', PATCH: 'admin', DELETE: 'danger' };

export const EDITABLE_FIELDS = ['title', 'description', 'status', 'assigneeId', 'cycleId', 'acceptanceCriteria'];
export const FIELD_LABELS = {
  title: 'titre',
  description: 'description',
  status: 'statut',
  assigneeId: 'assigné',
  cycleId: 'cycle',
  acceptanceCriteria: "critères d'acceptation",
};
