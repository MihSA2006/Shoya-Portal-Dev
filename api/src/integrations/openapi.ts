import { ParamInput } from '../endpoints/params';
import { HttpMethod, ParamLocation } from '../generated/prisma/enums';

/** Lecture d'un document OpenAPI 3 (généré par @nestjs/swagger). */
export interface OpenApiOperation {
  method: HttpMethod;
  path: string;
  tag: string | null;
  title: string;
  description: string | null;
  params: ParamInput[];
  requestExample: unknown;
  responseExample: { status: number; body: unknown } | null;
}

const METHODS: Record<string, HttpMethod> = { get: 'GET', post: 'POST', put: 'PUT', patch: 'PATCH', delete: 'DELETE' };

type Schema = Record<string, any>;

function resolve(doc: any, s: Schema | undefined, seen = new Set<string>()): Schema | undefined {
  if (!s) return s;
  if (s.$ref && typeof s.$ref === 'string') {
    if (seen.has(s.$ref)) return { type: 'object' };
    const parts = s.$ref.replace(/^#\//, '').split('/');
    let target: any = doc;
    for (const p of parts) target = target?.[p];
    return resolve(doc, target, new Set([...seen, s.$ref]));
  }
  if (s.allOf) {
    const merged: Schema = { type: 'object', properties: {}, required: [] };
    for (const part of s.allOf) {
      const r = resolve(doc, part, seen) ?? {};
      Object.assign(merged.properties, r.properties ?? {});
      merged.required.push(...(r.required ?? []));
    }
    return merged;
  }
  if (s.oneOf || s.anyOf) return resolve(doc, (s.oneOf ?? s.anyOf)[0], seen);
  return s;
}

function typeOf(s: Schema | undefined): string {
  if (!s) return 'string';
  const t = Array.isArray(s.type) ? s.type.find((x: string) => x !== 'null') : s.type;
  if (t === 'string' && s.format === 'binary') return 'file';
  if (['string', 'number', 'integer', 'boolean', 'object', 'array'].includes(t)) return t;
  if (s.properties) return 'object';
  if (s.items) return 'array';
  return 'string';
}

function constraints(s: Schema): string | null {
  const c: string[] = [];
  if (s.enum) c.push(`valeurs : ${s.enum.join(', ')}`);
  if (s.minLength !== undefined) c.push(`min. ${s.minLength} car.`);
  if (s.maxLength !== undefined) c.push(`max. ${s.maxLength} car.`);
  if (s.minimum !== undefined) c.push(`≥ ${s.minimum}`);
  if (s.maximum !== undefined) c.push(`≤ ${s.maximum}`);
  if (s.pattern) c.push(`format ${s.pattern}`);
  if (s.format && s.format !== 'binary') c.push(s.format);
  return c.length ? c.join(' · ') : null;
}

function fromSchema(doc: any, schema: Schema | undefined, location: ParamLocation, depth = 0): ParamInput[] {
  const s = resolve(doc, schema);
  if (!s || depth > 5) return [];
  const obj = typeOf(s) === 'array' ? resolve(doc, s.items) : s;
  if (!obj?.properties) return [];
  const required: string[] = obj.required ?? [];
  return Object.entries(obj.properties as Record<string, Schema>).map(([name, raw]) => {
    const p = resolve(doc, raw) ?? {};
    const type = typeOf(p);
    return {
      location,
      name,
      type,
      required: required.includes(name),
      defaultValue: p.default !== undefined ? String(p.default) : null,
      constraints: constraints(p),
      description: p.description ?? null,
      children: type === 'object' || type === 'array' ? fromSchema(doc, p, location, depth + 1) : [],
    };
  });
}

function exampleOf(doc: any, media: any): unknown {
  if (!media) return undefined;
  if (media.example !== undefined) return media.example;
  const mediaExample = Object.values(media.examples ?? {})
    .map((item: any) => item?.value)
    .find((value) => value !== undefined);
  if (mediaExample !== undefined) return mediaExample;
  return exampleFromSchema(doc, media.schema);
}

function exampleFromSchema(doc: any, schema: Schema | undefined, depth = 0): unknown {
  if (!schema || depth > 5) return undefined;
  const s = resolve(doc, schema);
  if (s?.example !== undefined) return s.example;
  if (s?.default !== undefined) return s.default;
  if (Array.isArray(s?.examples) && s.examples.length > 0) return s.examples[0];
  if (!s?.properties) return undefined;

  const example = Object.fromEntries(
    Object.entries(s.properties as Record<string, Schema>)
      .map(([name, property]) => [name, exampleFromSchema(doc, property, depth + 1)])
      .filter(([, value]) => value !== undefined),
  );
  return Object.keys(example).length > 0 ? example : undefined;
}

/** Les chemins Swagger utilisent {id} ; on garde ce format dans le portail. */
export function normalizeOpenApiPath(p: string) {
  return (p.replace(/:([A-Za-z0-9_]+)/g, '{$1}').replace(/\/+$/, '') || '/');
}

export function parseOpenApi(doc: any): OpenApiOperation[] {
  if (!doc || typeof doc !== 'object' || !doc.paths) throw new Error('Document OpenAPI invalide : « paths » manquant');
  const ops: OpenApiOperation[] = [];
  for (const [rawPath, item] of Object.entries(doc.paths as Record<string, any>)) {
    for (const [m, op] of Object.entries(item ?? {})) {
      const method = METHODS[m.toLowerCase()];
      if (!method || !op || typeof op !== 'object') continue;
      const params: ParamInput[] = [];
      for (const raw of [...(item.parameters ?? []), ...((op as any).parameters ?? [])]) {
        const p = resolve(doc, raw) as any;
        const loc = ({ path: 'PATH', query: 'QUERY', header: 'HEADER' } as const)[p?.in as 'path' | 'query' | 'header'];
        if (!loc || params.some((x) => x.name === p.name && x.location === loc)) continue;
        const sch = resolve(doc, p.schema) ?? {};
        params.push({ location: loc, name: p.name, type: typeOf(sch), required: !!p.required || loc === 'PATH', defaultValue: sch.default !== undefined ? String(sch.default) : null, constraints: constraints(sch), description: p.description ?? null, children: [] });
      }
      const reqMedia = (op as any).requestBody?.content?.['application/json'] ?? (op as any).requestBody?.content?.['multipart/form-data'];
      params.push(...fromSchema(doc, reqMedia?.schema, 'BODY'));
      const responses = (op as any).responses ?? {};
      const okCode = Object.keys(responses).find((c) => /^2\d\d$/.test(c));
      const okMedia = okCode ? resolve(doc, responses[okCode])?.content?.['application/json'] : undefined;
      params.push(...fromSchema(doc, okMedia?.schema, 'RESPONSE'));
      const resEx = exampleOf(doc, okMedia);
      ops.push({
        method,
        path: normalizeOpenApiPath(rawPath),
        tag: (op as any).tags?.[0] ?? null,
        title: (op as any).summary || (op as any).operationId || `${method} ${rawPath}`,
        description: (op as any).description ?? null,
        params,
        requestExample: exampleOf(doc, reqMedia),
        responseExample: resEx !== undefined && okCode ? { status: Number(okCode), body: resEx } : null,
      });
    }
  }
  return ops;
}

/** Compare deux listes de paramètres (nom + emplacement + type + obligatoire). */
export function diffParams(before: { location: string; name: string; type: string; required: boolean; parentId?: number | null }[], after: ParamInput[]) {
  const key = (p: { location: string; name: string }) => `${p.location}:${p.name}`;
  const flatten = (list: ParamInput[], prefix = ''): { location: string; name: string; type: string; required: boolean }[] =>
    list.flatMap((p) => [{ location: p.location, name: prefix + p.name, type: p.type, required: !!p.required }, ...flatten(p.children ?? [], `${prefix}${p.name}.`)]);
  const a = flatten(after);
  const b = before.filter((p) => !p.parentId); // comparaison sur le premier niveau + enfants aplatis côté Swagger
  const bMap = new Map(b.map((p) => [key(p), p]));
  const aTop = a.filter((p) => !p.name.includes('.'));
  const aMap = new Map(aTop.map((p) => [key(p), p]));
  const added = aTop.filter((p) => !bMap.has(key(p))).map(key);
  const removed = b.filter((p) => !aMap.has(key(p))).map(key);
  const changed = aTop
    .filter((p) => bMap.has(key(p)) && (bMap.get(key(p))!.type !== p.type || bMap.get(key(p))!.required !== p.required))
    .map((p) => `${key(p)} (${bMap.get(key(p))!.type}${bMap.get(key(p))!.required ? ', obligatoire' : ''} → ${p.type}${p.required ? ', obligatoire' : ''})`);
  return { added, removed, changed, hasChanges: added.length + removed.length + changed.length > 0 };
}
