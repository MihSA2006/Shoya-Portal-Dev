import { BadRequestException, NotFoundException } from '@nestjs/common';

export function need(cond: unknown, message: string): asserts cond {
  if (!cond) throw new BadRequestException(message);
}
export function found<T>(value: T | null | undefined, what = 'Élément'): T {
  if (value === null || value === undefined) throw new NotFoundException(`${what} introuvable`);
  return value;
}
export function int(v: unknown, name: string): number {
  const n = Number(v);
  need(Number.isInteger(n), `${name} invalide`);
  return n;
}
export function str(v: unknown, name: string, opts: { optional?: boolean; max?: number } = {}): string | undefined {
  if (v === undefined || v === null || v === '') {
    need(opts.optional, `${name} est obligatoire`);
    return undefined;
  }
  need(typeof v === 'string', `${name} doit être un texte`);
  need(v.length <= (opts.max ?? 20000), `${name} est trop long`);
  return v.trim();
}
export function oneOf<T extends string>(v: unknown, values: readonly T[], name: string): T {
  need(typeof v === 'string' && (values as readonly string[]).includes(v), `${name} invalide (${values.join(', ')})`);
  return v as T;
}
/** Date au format AAAA-MM-JJ → minuit UTC */
export function day(v: unknown, name: string): Date {
  need(typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v), `${name} doit être au format AAAA-MM-JJ`);
  const d = new Date(`${v}T00:00:00.000Z`);
  need(!isNaN(d.getTime()), `${name} invalide`);
  return d;
}
