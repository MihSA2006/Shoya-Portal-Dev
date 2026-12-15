export const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

export const LIFECYCLE = {
  production: { label: 'En production', tone: 'accent' },
  documented: { label: 'Documenté', tone: 'accent' },
  test: { label: 'En test', tone: 'doc' },
  development: { label: 'En développement', tone: 'lead' },
  planned: { label: 'Planifié', tone: 'muted' },
  deprecated: { label: 'Déprécié', tone: 'danger' },
  unknown: { label: 'Non renseigné', tone: 'muted' },
};

export const DOC_STATUS = {
  complete: { label: 'Complète', tone: 'accent' },
  progress: { label: 'En cours', tone: 'lead' },
  incomplete: { label: 'Incomplète', tone: 'danger' },
  unknown: { label: 'Non renseignée', tone: 'muted' },
};

export const REVIEW_STATUS = {
  DRAFT: { label: 'Brouillon', tone: 'muted' },
  IN_REVIEW: { label: 'En relecture', tone: 'admin' },
  PUBLISHED: { label: 'Publiée', tone: 'accent' },
  unknown: { label: 'Non renseigné', tone: 'muted' },
};
