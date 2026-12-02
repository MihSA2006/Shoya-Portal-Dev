import { ENDPOINT_DETAILS, ERROR_CATALOG } from '../constants/endpointDetails';

const BODY_METHODS = ['POST', 'PUT', 'PATCH'];
const ACTIONS = { GET: 'read', POST: 'create', PUT: 'update', PATCH: 'update', DELETE: 'delete' };
const STATUS = { GET: 200, POST: 201, PUT: 200, PATCH: 200, DELETE: 204 };

const parseExample = (value) => {
  if (typeof value !== 'string') return value ?? null;
  try {
    return JSON.parse(value);
  } catch {
      return value;
  }
};

const parameterFields = (params = []) => params.map((param) => ({
  name: param.name,
  type: param.type || 'string',
  required: Boolean(param.required),
  description: param.description || '',
  ...(param.defaultValue != null ? { example: parseExample(param.defaultValue) } : {}),
  ...(param.children?.length ? { children: parameterFields(param.children) } : {}),
}));

const exampleOfKind = (examples, kind) => examples?.find((example) => example.kind === kind);

/** Fusionne les détails documentés avec des valeurs déduites de la méthode et du chemin. */
export const getEndpointDetails = (project, endpoint) => {
  const custom = ENDPOINT_DETAILS[`${project.id}/${endpoint.id}`] ?? {};
  const raw = endpoint.raw ?? {};
  const rawParams = Array.isArray(raw.params) ? raw.params : [];
  const rawExamples = Array.isArray(raw.examples) ? raw.examples : [];
  const hasBody = BODY_METHODS.includes(endpoint.method);

  const rawRequest = exampleOfKind(rawExamples, 'REQUEST');
  const rawResponse = exampleOfKind(rawExamples, 'RESPONSE_SUCCESS');
  const rawErrors = Array.isArray(raw.errorCodes)
    ? raw.errorCodes
    : null;
  const fallbackErrors = [...(hasBody ? [400] : []), 401, 403, ...(endpoint.path.includes('{') ? [404] : []), 429, 500]
    .map((code) => ({ code }));
  const errors = (custom.errors ?? rawErrors ?? fallbackErrors).map((error) => {
    const catalogEntry = ERROR_CATALOG[error.code];
    return {
      code: error.code,
      title: error.title ?? error.message ?? catalogEntry?.title ?? `Erreur ${error.code}`,
      description: error.description ?? error.explanation ?? catalogEntry?.description ?? '',
    };
  });
  const bodyFields = parameterFields(rawParams.filter((param) => param.location === 'BODY'));
  const bodyExample = parseExample(rawRequest?.body);
  const responseExample = parseExample(rawResponse?.body);
  const responseFields = parameterFields(rawParams.filter((param) => param.location === 'RESPONSE'));
  const parameters = rawParams
    .filter((param) => ['PATH', 'QUERY'].includes(param.location))
    .map((param) => ({
      ...parameterFields([param])[0],
      location: param.location.toLowerCase(),
    }));
  const updatedAt = raw.updatedAt ?? null;

  return {
    description: custom.description ?? raw.description ?? null,
    auth: custom.auth ?? (raw.id ? raw.authRequired || 'Aucune' : 'Bearer Token'),
    permission: custom.permission ?? (raw.id ? '—' : `${endpoint.category.id}:${ACTIONS[endpoint.method]}`),
    headers: custom.headers ?? (raw.id
      ? rawParams.filter((param) => param.location === 'HEADER').map((param) => ({
          name: param.name,
          type: param.type || 'string',
          required: Boolean(param.required),
          example: param.defaultValue ?? '',
        }))
      : [
          { name: 'Authorization', type: 'string', required: true, example: 'Bearer YOUR_ACCESS_TOKEN' },
          ...(hasBody ? [{ name: 'Content-Type', type: 'string', required: true, example: 'application/json' }] : []),
        ]),
    parameters,
    body: custom.body ?? (hasBody || bodyFields.length
      ? { fields: bodyFields, example: bodyExample && typeof bodyExample === 'object' ? bodyExample : null }
      : null),
    response: custom.response
      ? { fields: responseFields, ...custom.response }
      : {
          fields: responseFields,
          status: rawResponse?.httpStatus ?? STATUS[endpoint.method],
          example: responseExample,
        },
    errors,
    notes: custom.notes ?? (raw.notes ? [raw.notes] : []),
    meta: {
      developer: raw.owner?.name ? `@${raw.owner.name.toLowerCase().replace(/\s+/g, '')}` : project.docOwner,
      updated: updatedAt,
      task: null,
      pr: null,
      openapiSynced: Boolean(raw.inOpenApi),
      ...custom.meta,
    },
  };
};
