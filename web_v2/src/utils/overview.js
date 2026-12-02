import { EMPTY_OVERVIEW } from '../constants/overview';
import { currentVersion } from './documentation';

export const getOverview = () => EMPTY_OVERVIEW;

/** URL de base d'un environnement : "<url>/<version>" ('' si l'URL n'est pas renseignée). */
export const getBaseUrl = (project, env) => {
  const url = project.environments[env];
  if (!url) return '';
  const base = url.replace(/\/+$/, '');
  const version = currentVersion(project);
  return version ? `${base}/${version}` : base;
};

export const envHealth = (project, overview, env) =>
  project.environments[env] ? overview.health[env] ?? { status: 'unknown', latency: null } : { status: 'unknown', latency: null };

export const overallStatus = (statuses) => {
  const known = statuses.filter((s) => s !== 'unknown');
  if (known.length === 0) return 'unknown';
  if (known.includes('down')) return 'down';
  if (known.includes('degraded')) return 'degraded';
  return 'operational';
};

export const docHealthCounts = (project, overview) => {
  const total = project.docs.endpoints;
  const pct = project.docs.coverage ?? null;
  const complete = pct == null ? 0 : Math.round((total * pct) / 100);
  const inReview = Math.min(overview.inReview, Math.max(total - complete, 0));
  const incomplete = pct == null ? 0 : Math.max(total - complete - inReview, 0);
  return { total, complete, inReview, incomplete, unknown: Math.max(total - complete - inReview - incomplete, 0), pct };
};

/** Construit une requête de démarrage à partir du premier endpoint disponible dans l'API. */
export const resolveQuickStart = (overview, categories) => {
  if (overview.quickStart) return overview.quickStart;
  const first = categories.flatMap((category) => category.endpoints).find((endpoint) => endpoint.raw);
  if (!first) return null;

  const request = first.raw.examples?.find((example) => example.kind === 'REQUEST');
  const body = request?.body;
  return {
    method: first.method,
    path: first.path,
    body: body == null ? null : typeof body === 'string' ? body : JSON.stringify(body, null, 2),
    headers: (first.raw.params ?? [])
      .filter((param) => param.location === 'HEADER' && param.defaultValue != null && !/authorization|api.?key/i.test(param.name))
      .map((param) => ({ name: param.name, value: param.defaultValue })),
  };
};

/** Construit l'exemple cURL : lignes de segments [texte, type] (pour la coloration) + texte brut à copier. */
export const buildCurl = (baseUrl, { method, path, body, headers = [] }) => {
  const lines = [[['curl', 'cmd'], [` -X ${method} `, 'plain'], [`${baseUrl}${path}`, 'url']]];
  headers.forEach(({ name, value }) => {
    lines.push([['  -H ', 'plain'], [JSON.stringify(`${name}: ${value}`), 'str']]);
  });
  if (body) {
    if (!headers.some((header) => header.name.toLowerCase() === 'content-type')) {
      lines.push([['  -H ', 'plain'], ['"Content-Type: application/json"', 'str']]);
    }
    lines.push([['  -d ', 'plain'], [`'${body}'`, 'str']]);
  }
  const withContinuation = lines.map((line, i) => (i < lines.length - 1 ? [...line, [' \\', 'plain']] : line));
  const text = withContinuation.map((line) => line.map(([t]) => t).join('')).join('\n');
  return { lines: withContinuation, text };
};

export const formatCompact = (v) => (v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : String(v));
