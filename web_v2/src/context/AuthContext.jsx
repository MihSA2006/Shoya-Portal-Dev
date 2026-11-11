import { useState, useEffect, useCallback } from 'react';
import { AuthContext } from './authContext';
import { authApi } from '../api';
import { tokenStorage, onAuthError } from '../api/client';

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => tokenStorage.get());
  const [loading, setLoading] = useState(true);

  // Synchronise et vérifie la session active avec le backend
  const checkSession = useCallback(async () => {
    const currentToken = tokenStorage.get();
    if (!currentToken) {
      setUser(null);
      setToken(null);
      setLoading(false);
      return;
    }

    try {
      const userData = await authApi.getMe();
      setUser(userData);
      setToken(currentToken);
    } catch {
      // Le token est invalide ou expiré
      tokenStorage.clear();
      setUser(null);
      setToken(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    checkSession().then(() => {
      if (!isMounted) return;
    });
    return () => {
      isMounted = false;
    };
  }, [checkSession]);

  // Écouteur pour les erreurs 401 interceptées par Axios
  useEffect(() => {
    const unsubscribe = onAuthError(() => {
      setUser(null);
      setToken(null);
    });
    return unsubscribe;
  }, []);

  /**
   * Étape 1 : Connexion identifiant/mot de passe.
   */
  const login = async (email, password, remember = true) => {
    const res = await authApi.login(email, password);
    if (res.stage === 'done' && res.token) {
      tokenStorage.set(res.token, remember);
      setToken(res.token);
      setUser(res.user);
      return { stage: res.user?.mustSetup2fa ? 'setup' : 'done', user: res.user };
    }
    // Requiert la double authentification
    return { stage: '2fa', tempToken: res.tempToken };
  };

  const setup2fa = useCallback(() => authApi.setup2fa(), []);

  const enable2fa = useCallback(async (code) => {
    const updatedUser = await authApi.enable2fa(code);
    setUser(updatedUser);
    return updatedUser;
  }, []);

  /**
   * Étape 2 : Validation du code 2FA.
   */
  const verify2fa = async (tempToken, code, remember = true) => {
    const res = await authApi.login2fa(tempToken, code);
    if (res.stage === 'done' && res.token) {
      tokenStorage.set(res.token, remember);
      setToken(res.token);
      setUser(res.user);
      return res.user;
    }
    throw new Error('Échec de la validation du code 2FA');
  };

  /**
   * Déconnexion complète.
   */
  const logout = useCallback(() => {
    tokenStorage.clear();
    setUser(null);
    setToken(null);
  }, []);

  const value = {
    user,
    token,
    loading,
    isAuthenticated: !!user,
    login,
    setup2fa,
    enable2fa,
    verify2fa,
    logout,
    checkSession,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthProvider;
