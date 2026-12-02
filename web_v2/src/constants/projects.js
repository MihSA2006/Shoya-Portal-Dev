export const PROJECT_TABS = [
  { id: 'general', label: 'Général' },
  { id: 'description', label: 'Description' },
  { id: 'github', label: 'Connexion GitHub' },
  { id: 'ci', label: 'CI & OpenAPI' },
];

export const STAGES = {
  production: { label: 'Production', tone: 'accent' },
  staging: { label: 'Staging', tone: 'cyan' },
  unknown: { label: 'Non renseigné', tone: 'muted' },
};

export const BRANCHES = ['main', 'develop', 'staging', 'release'];

export const ENVIRONMENTS = [
  { key: 'local', label: 'Local', icon: 'laptop', tone: 'accent' },
  { key: 'staging', label: 'Staging', icon: 'server', tone: 'cyan' },
  { key: 'production', label: 'Production', icon: 'cloud', tone: 'accent' },
];

export const createProject = (id) => ({
  id,
  isNew: true,
  icon: 'letter',
  name: 'Nouveau projet',
  prefix: 'NEW',
  stage: 'unknown',
  status: 'active',
  tagline: '',
  shortDescription: '',
  detailedDescription: '',
  repo: '',
  githubRepo: '',
  branch: 'main',
  environments: { local: '', staging: '', production: '' },
  apiVersion: '',
  docOwner: '',
  docs: { versions: [], endpoints: 0, coverage: null, syncMinutes: null },
  description: { details: '', goals: [], stack: [] },
  github: { token: '', autoBranch: false, linkCommits: false, syncIssues: false, protectMain: false, lastSync: null, recent: [] },
});

export const mapApiProjectToFrontend = (apiProj) => {
  const baseUrls = apiProj.baseUrls && typeof apiProj.baseUrls === 'object' ? apiProj.baseUrls : {};
  const techStack = Array.isArray(apiProj.techStack) ? apiProj.techStack : [];
  const shortDesc = apiProj.shortDescription || apiProj.description || '';
  const detailedDesc = apiProj.detailedDescription || apiProj.description || '';

  return {
    id: apiProj.id,
    key: apiProj.key,
    prefix: apiProj.key,
    name: apiProj.name,
    tagline: shortDesc,
    shortDescription: shortDesc,
    detailedDescription: detailedDesc,
    repo: apiProj.githubRepo || '',
    githubRepo: apiProj.githubRepo || '',
    branch: '',
    stage: baseUrls.production ? 'production' : baseUrls.staging ? 'staging' : 'unknown',
    status: 'active',
    icon: 'letter',
    environments: {
      local: baseUrls.local || '',
      staging: baseUrls.staging || '',
      production: baseUrls.production || '',
    },
    apiVersion: '',
    docOwner: '',
    docs: {
      versions: [],
      endpoints: apiProj._count?.endpoints ?? 0,
      coverage: null,
      syncMinutes: null,
    },
    description: {
      details: detailedDesc,
      stack: techStack,
      goals: [],
    },
    github: {
      token: '',
      autoBranch: false,
      linkCommits: true,
      syncIssues: false,
      protectMain: false,
      lastSync: null,
      recent: [],
    },
    apiToken: apiProj.apiToken,
    order: apiProj.order ?? 0,
    createdAt: apiProj.createdAt,
    updatedAt: apiProj.updatedAt,
  };
};

export const isProjectValid = (p) =>
  Boolean(
    p &&
    p.name && p.name.trim() &&
    (p.prefix || p.key) && (p.prefix || p.key).trim()
  );
