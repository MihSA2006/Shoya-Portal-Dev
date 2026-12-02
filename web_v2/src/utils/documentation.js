export const isConnected = (project) => Boolean(project.repo || project.githubRepo);

export const currentVersion = (project) => project.apiVersion || project.docs.versions.at(-1) || '';

export const slugify = (value = '') =>
  value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export const getProjectSlug = (project) => slugify(project.name) || 'projet';

export const getProjectKeySlug = (project) => slugify(project.key || project.prefix) || getProjectSlug(project);

export const getGuideSlug = (guide) => slugify(guide.tag || guide.title) || 'guide';

export const getGuidePath = (guide, project) => {
  const projectTag = project
    ? getProjectSlug(project)
    : slugify(guide.project?.name) || 'projet';
  return `/guides/${projectTag}/${getGuideSlug(guide)}`;
};

export const getEndpointSlug = (endpoint) =>
  slugify(endpoint.name) || slugify(endpoint.path) || 'endpoint';

/** Chiffres de l'en-tête "Écosystème API". */
export const summarize = (projects) => {
  const connected = projects.filter(isConnected);
  const versions = new Set(projects.flatMap((p) => p.docs.versions));
  const covered = projects.filter((p) => p.docs.coverage != null);
  const syncs = connected.map((p) => p.docs.syncMinutes).filter(Number.isFinite);
  return {
    projects: projects.length,
    endpoints: projects.reduce((sum, p) => sum + p.docs.endpoints, 0),
    versions: versions.size,
    coverage: covered.length
      ? Math.round(covered.reduce((sum, p) => sum + p.docs.coverage, 0) / covered.length)
      : null,
    online: connected.length > 0,
    lastSync: syncs.length ? Math.min(...syncs) : null,
  };
};
