export const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

export const LIFECYCLE = {
  production: { label: 'En production', tone: 'accent' },
  test: { label: 'En test', tone: 'doc' },
  development: { label: 'En développement', tone: 'lead' },
  planned: { label: 'Planifié', tone: 'muted' },
  deprecated: { label: 'Déprécié', tone: 'danger' },
  unknown: { label: 'Non renseigné', tone: 'muted' },
};

export const DOC_STATUS = {
  complete: { label: 'Complète', tone: 'accent' },
  review: { label: 'En relecture', tone: 'admin' },
  progress: { label: 'En cours', tone: 'lead' },
  incomplete: { label: 'Incomplète', tone: 'danger' },
  unknown: { label: 'Non renseignée', tone: 'muted' },
};
