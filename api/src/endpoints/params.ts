import { ParamLocation } from '../generated/prisma/enums';
import { need, oneOf, str } from '../common/http';

export interface ParamInput {
  location: ParamLocation;
  name: string;
  type: string;
  required?: boolean;
  defaultValue?: string | null;
  constraints?: string | null;
  description?: string | null;
  children?: ParamInput[];
}

export const LOCATIONS = Object.values(ParamLocation) as ParamLocation[];
export const TYPES = ['string', 'number', 'integer', 'boolean', 'object', 'array', 'file'] as const;

export function validateParams(list: unknown, depth = 0): ParamInput[] {
  need(Array.isArray(list), 'La liste des paramètres est invalide');
  need(depth < 6, 'Objets imbriqués trop profonds (6 niveaux maximum)');
  return (list as Record<string, unknown>[]).map((p) => {
    const type = oneOf(p.type ?? 'string', TYPES, `Type du paramètre ${String(p.name ?? '')}`);
    const children = p.children ? validateParams(p.children, depth + 1) : [];
    need(children.length === 0 || type === 'object' || type === 'array', `Seuls les objets et tableaux peuvent avoir des sous-paramètres (${String(p.name)})`);
    return {
      location: oneOf(p.location ?? 'BODY', LOCATIONS, 'Emplacement'),
      name: str(p.name, 'Nom du paramètre', { max: 200 })!,
      type,
      required: !!p.required,
      defaultValue: str(p.defaultValue, 'Valeur par défaut', { optional: true, max: 500 }) ?? null,
      constraints: str(p.constraints, 'Contraintes', { optional: true, max: 500 }) ?? null,
      description: str(p.description, 'Description', { optional: true, max: 5000 }) ?? null,
      children,
    };
  });
}

function typeOf(v: unknown): ParamInput['type'] {
  if (Array.isArray(v)) return 'array';
  if (v === null) return 'string';
  if (typeof v === 'number') return Number.isInteger(v) ? 'integer' : 'number';
  if (typeof v === 'boolean') return 'boolean';
  if (typeof v === 'object') return 'object';
  return 'string';
}

/** Déduit les paramètres (noms + types) d'un JSON collé — bouton « Remplir depuis un JSON ». */
export function paramsFromJson(json: unknown, location: ParamLocation, depth = 0): ParamInput[] {
  if (depth > 5 || !json || typeof json !== 'object') return [];
  const obj = Array.isArray(json) ? (json[0] as Record<string, unknown>) : (json as Record<string, unknown>);
  if (!obj || typeof obj !== 'object') return [];
  return Object.entries(obj).map(([name, v]) => {
    const type = typeOf(v);
    const inner = type === 'array' ? (v as unknown[])[0] : v;
    return {
      location,
      name,
      type,
      required: location !== 'RESPONSE',
      defaultValue: null,
      constraints: null,
      description: null,
      children: inner && typeof inner === 'object' ? paramsFromJson(inner, location, depth + 1) : [],
    };
  });
}
