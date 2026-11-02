/**
 * Détection des secrets dans les exemples (cahier des charges §6 et §10).
 * Une valeur qui ressemble à un vrai secret bloque l'enregistrement.
 */
const PATTERNS: { label: string; re: RegExp }[] = [
  { label: 'jeton JWT', re: /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/ },
  { label: 'clé privée', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { label: 'jeton GitHub', re: /\b(ghp|gho|ghs|ghu|github_pat)_[A-Za-z0-9_]{20,}/ },
  { label: 'clé AWS', re: /\bAKIA[0-9A-Z]{16}\b/ },
  { label: 'clé Stripe', re: /\b(sk|rk)_(live|test)_[A-Za-z0-9]{16,}/ },
  { label: 'clé Slack', re: /\bxox[abpors]-[A-Za-z0-9-]{10,}/ },
  { label: 'jeton Bearer', re: /Bearer\s+(?!<|\{|\$|xxx|XXX|VOTRE|YOUR|TOKEN)[A-Za-z0-9._~+/-]{24,}=*/ },
];
const SECRET_KEYS = /^(password|passwd|mot_?de_?passe|secret|api_?key|apikey|private_?key|access_?token|refresh_?token|token)$/i;
const PLACEHOLDER = /^(\*+|x+|<.*>|\{\{.*\}\}|\$\{.*\}|.*(exemple|example|fictif|dummy|changeme|your|votre|xxx|test|demo|placeholder).*)$/i;

function luhn(num: string) {
  let sum = 0;
  let alt = false;
  for (let i = num.length - 1; i >= 0; i--) {
    let n = Number(num[i]);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

export function findSecrets(text: string): string[] {
  const found = new Set<string>();
  for (const p of PATTERNS) if (p.re.test(text)) found.add(p.label);
  for (const m of text.matchAll(/\b(?:\d[ -]?){13,19}\b/g)) {
    const digits = m[0].replace(/\D/g, '');
    if (digits.length >= 13 && digits.length <= 19 && luhn(digits) && !/^(\d)\1+$/.test(digits)) found.add('numéro de carte');
  }
  try {
    const walk = (v: unknown, key?: string) => {
      if (v && typeof v === 'object') {
        for (const [k, val] of Object.entries(v as Record<string, unknown>)) walk(val, k);
      } else if (key && typeof v === 'string' && SECRET_KEYS.test(key) && v.length >= 8 && !PLACEHOLDER.test(v)) {
        found.add(`valeur réelle pour « ${key} »`);
      }
    };
    walk(JSON.parse(text));
  } catch {
    /* pas du JSON : seuls les motifs ci-dessus s'appliquent */
  }
  return [...found];
}
