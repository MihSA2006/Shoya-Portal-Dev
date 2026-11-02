import type { Endpoint, Example } from './types';

export type Lang = 'curl' | 'javascript' | 'php';
export const LANG_LABEL: Record<Lang, string> = { curl: 'cURL', javascript: 'JavaScript', php: 'PHP' };

function parsed(ex?: Example) {
  if (!ex) return undefined;
  try { return JSON.parse(ex.body); } catch { return undefined; }
}

/** Construit l'URL complète : remplace {id} par une valeur d'exemple et ajoute la query. */
function buildUrl(e: Endpoint, base: string, body: any) {
  let path = e.path;
  for (const p of e.params.filter((x) => x.location === 'PATH')) {
    const v = body && typeof body === 'object' && p.name in body ? body[p.name] : (p.defaultValue ?? `{${p.name}}`);
    path = path.replace(`{${p.name}}`, encodeURIComponent(String(v))).replace(`:${p.name}`, encodeURIComponent(String(v)));
  }
  const query = e.params.filter((x) => x.location === 'QUERY');
  let qs = '';
  if (e.method === 'GET' && body && typeof body === 'object') {
    const pairs = Object.entries(body).filter(([k]) => !e.params.some((p) => p.location === 'PATH' && p.name === k));
    if (pairs.length) qs = '?' + pairs.map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&');
  } else if (query.some((q) => q.required)) {
    qs = '?' + query.filter((q) => q.required).map((q) => `${q.name}=${q.defaultValue ?? '…'}`).join('&');
  }
  return `${base}${path}${qs}`;
}

export function generate(lang: Lang, e: Endpoint, base: string): string {
  const req = parsed(e.examples.find((x) => x.kind === 'REQUEST'));
  const url = buildUrl(e, base || 'https://api.exemple.mg', req);
  const headers: [string, string][] = [];
  if (e.authRequired) headers.push(['Authorization', 'Bearer <VOTRE_JETON>']);
  for (const h of e.params.filter((p) => p.location === 'HEADER')) if (h.name.toLowerCase() !== 'authorization') headers.push([h.name, h.defaultValue ?? `<${h.name}>`]);
  const hasBody = e.method !== 'GET' && e.method !== 'DELETE' && req !== undefined;
  if (hasBody) headers.push(['Content-Type', 'application/json']);
  const json = hasBody ? JSON.stringify(req, null, 2) : '';

  if (lang === 'curl') {
    const lines = [`curl -X ${e.method} '${url}'`, ...headers.map(([k, v]) => `  -H '${k}: ${v}'`)];
    if (hasBody) lines.push(`  -d '${json.replace(/'/g, "'\\''")}'`);
    return lines.join(' \\\n');
  }
  if (lang === 'javascript') {
    const h = headers.length ? `\n  headers: {\n${headers.map(([k, v]) => `    '${k}': '${v}',`).join('\n')}\n  },` : '';
    const b = hasBody ? `\n  body: JSON.stringify(${json.replace(/\n/g, '\n  ')}),` : '';
    return `const res = await fetch('${url}', {\n  method: '${e.method}',${h}${b}\n});\nconst data = await res.json();`;
  }
  const h = headers.map(([k, v]) => `    '${k}: ${v}',`).join('\n');
  const toPhp = (v: unknown, ind = '  '): string => {
    if (Array.isArray(v)) return `[\n${v.map((x) => `${ind}  ${toPhp(x, ind + '  ')},`).join('\n')}\n${ind}]`;
    if (v && typeof v === 'object') return `[\n${Object.entries(v).map(([k, x]) => `${ind}  '${k}' => ${toPhp(x, ind + '  ')},`).join('\n')}\n${ind}]`;
    if (typeof v === 'string') return `'${v.replace(/'/g, "\\'")}'`;
    return String(v);
  };
  return [
    '<?php',
    `$ch = curl_init('${url}');`,
    'curl_setopt_array($ch, [',
    `  CURLOPT_CUSTOMREQUEST => '${e.method}',`,
    '  CURLOPT_RETURNTRANSFER => true,',
    headers.length ? `  CURLOPT_HTTPHEADER => [\n${h}\n  ],` : '',
    hasBody ? `  CURLOPT_POSTFIELDS => json_encode(${toPhp(req, '  ')}),` : '',
    ']);',
    '$data = json_decode(curl_exec($ch), true);',
  ].filter(Boolean).join('\n');
}
