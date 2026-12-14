const BODY_METHODS = ['POST', 'PUT', 'PATCH'];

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

const exampleFromFields = (fields) => {
  const entries = fields.flatMap((field) => {
    if (field.example !== undefined) return [[field.name, field.example]];
    if (field.type === 'object' && field.children?.length) {
      const nested = exampleFromFields(field.children);
      if (nested) return [[field.name, nested]];
    }
    return [];
  });
  return entries.length ? Object.fromEntries(entries) : null;
};

const hasExampleData = (value) => {
  if (value == null) return false;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'object') return Object.keys(value).length > 0;
  return true;
};

/** Fusionne les détails documentés avec des valeurs déduites de la méthode et du chemin. */
export const getEndpointDetails = (project, endpoint) => {
  const raw = endpoint.raw ?? {};
  const rawParams = Array.isArray(raw.params) ? raw.params : [];
  const rawExamples = Array.isArray(raw.examples) ? raw.examples : [];
  const hasBody = BODY_METHODS.includes(endpoint.method);

  const rawRequest = exampleOfKind(rawExamples, 'REQUEST');
  const rawResponse = exampleOfKind(rawExamples, 'RESPONSE_SUCCESS');
  const rawErrorResponse = exampleOfKind(rawExamples, 'RESPONSE_ERROR');
  const rawErrors = Array.isArray(raw.errorCodes)
    ? raw.errorCodes
    : null;
  const parsedErrorResponse = parseExample(rawErrorResponse?.body);
  const responseError = parsedErrorResponse && typeof parsedErrorResponse === 'object'
    ? parsedErrorResponse
    : {};
  const errors = (rawErrors ?? []).map((error) => ({
    code: error.code,
    title: error.title ?? error.message ?? `Erreur ${error.code}`,
    description: error.description ?? error.explanation ?? '',
  }));
  if (errors.length === 0 && rawErrorResponse) {
    errors.push({
      code: rawErrorResponse.httpStatus ?? responseError.statusCode ?? '',
      title: responseError.message ?? responseError.error ?? 'Réponse d’erreur',
      description: responseError.description ?? '',
    });
  }
  const bodyFields = parameterFields(rawParams.filter((param) => param.location === 'BODY'));
  const responseFields = parameterFields(rawParams.filter((param) => param.location === 'RESPONSE'));
  const rawBodyExample = parseExample(rawRequest?.body);
  const rawResponseExample = parseExample(rawResponse?.body);
  const bodyExample = hasExampleData(rawBodyExample) ? rawBodyExample : exampleFromFields(bodyFields);
  const responseExample = hasExampleData(rawResponseExample) ? rawResponseExample : exampleFromFields(responseFields);
  const parameters = rawParams
    .filter((param) => ['PATH', 'QUERY'].includes(param.location))
    .map((param) => ({
      ...parameterFields([param])[0],
      location: param.location.toLowerCase(),
    }));
  const updatedAt = raw.updatedAt ?? null;

  return {
    description: raw.description ?? null,
    auth: raw.authRequired == null ? null : raw.authRequired === true ? 'Requise' : raw.authRequired === false ? 'Aucune' : raw.authRequired,
    permission: raw.permission ?? null,
    headers: rawParams.filter((param) => param.location === 'HEADER').map((param) => ({
      name: param.name,
      type: param.type || 'string',
      required: Boolean(param.required),
      ...(param.defaultValue != null ? { example: param.defaultValue } : {}),
    })),
    parameters,
    body: hasBody || bodyFields.length || bodyExample !== null
      ? { fields: bodyFields, example: bodyExample && typeof bodyExample === 'object' ? bodyExample : null }
      : null,
    response: { fields: responseFields, status: rawResponse?.httpStatus ?? null, example: responseExample },
    errors,
    notes: Array.isArray(raw.notes) ? raw.notes : raw.notes ? [raw.notes] : [],
    meta: {
      developer: raw.owner?.name ? `@${raw.owner.name.toLowerCase().replace(/\s+/g, '')}` : project.docOwner || null,
      updated: updatedAt,
      openapiSynced: Boolean(raw.inOpenApi),
    },
  };
};
