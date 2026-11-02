import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { get, onAuthError, tokenStore } from './api';
import type { Me, Role } from './types';

interface AuthCtx {
  me: Me | null;
  loading: boolean;
  setSession: (token: string, me: Me, remember?: boolean) => void;
  refresh: () => Promise<void>;
  logout: () => void;
  can: (...roles: Role[]) => boolean;
}
const Ctx = createContext<AuthCtx>(null!);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!tokenStore.get()) { setMe(null); setLoading(false); return; }
    try { setMe(await get<Me>('/auth/me')); } catch { setMe(null); tokenStore.set(null); }
    setLoading(false);
  }, []);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => onAuthError((e) => {
    if (e.status === 401) { tokenStore.set(null); setMe(null); }
    if (e.code === 'SETUP_2FA') setMe((m) => (m ? { ...m, mustSetup2fa: true } : m));
  }), []);

  const value: AuthCtx = {
    me,
    loading,
    setSession: (token, user, remember) => { tokenStore.set(token, remember); setMe(user); },
    refresh,
    logout: () => { tokenStore.set(null); setMe(null); },
    can: (...roles) => !!me && roles.includes(me.role),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
