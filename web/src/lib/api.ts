const TOKEN_KEY = 'shoya-portal-token';

export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

export const tokenStore = {
  get: () => {
    try { return sessionStorage.getItem(TOKEN_KEY) ?? localStorage.getItem(TOKEN_KEY); } catch { return null; }
  },
  set: (t: string | null, remember = false) => {
    try {
      sessionStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(TOKEN_KEY);
      if (t) (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, t);
    } catch { /* stockage indisponible */ }
  },
};

type Listener = (e: ApiError) => void;
const listeners = new Set<Listener>();
export const onAuthError = (l: Listener) => { listeners.add(l); return () => { listeners.delete(l); }; };

export async function api<T = any>(method: string, url: string, body?: unknown): Promise<T> {
  const token = tokenStore.get();
  const res = await fetch(`/api${url}`, {
    method,
    headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data: any = text;
  try { data = text ? JSON.parse(text) : null; } catch { /* texte brut */ }
  if (!res.ok) {
    const msg = Array.isArray(data?.message) ? data.message.join(', ') : (data?.message ?? `Erreur ${res.status}`);
    const err = new ApiError(res.status, msg, data?.code);
    if (res.status === 401 || data?.code === 'SETUP_2FA') listeners.forEach((l) => l(err));
    throw err;
  }
  return data as T;
}

export const get = <T = any>(url: string) => api<T>('GET', url);
export const post = <T = any>(url: string, body?: unknown) => api<T>('POST', url, body ?? {});
export const patch = <T = any>(url: string, body: unknown) => api<T>('PATCH', url, body);
export const put = <T = any>(url: string, body: unknown) => api<T>('PUT', url, body);
export const del = <T = any>(url: string) => api<T>('DELETE', url);

/** Téléchargement d'un fichier protégé (export CSV). */
export async function download(url: string, filename: string) {
  const res = await fetch(`/api${url}`, { headers: { Authorization: `Bearer ${tokenStore.get()}` } });
  if (!res.ok) throw new ApiError(res.status, 'Téléchargement impossible');
  const blob = await res.blob();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}
