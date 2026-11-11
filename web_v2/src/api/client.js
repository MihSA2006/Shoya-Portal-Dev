import axios from 'axios';

const TOKEN_KEY = 'shoya_token';

/**
 * Gestionnaire du jeton d'authentification (supporte localStorage et sessionStorage).
 */
export const tokenStorage = {
  get: () => {
    return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || null;
  },
  set: (token, remember = true) => {
    if (!token) {
      localStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(TOKEN_KEY);
      return;
    }
    if (remember) {
      localStorage.setItem(TOKEN_KEY, token);
      sessionStorage.removeItem(TOKEN_KEY);
    } else {
      sessionStorage.setItem(TOKEN_KEY, token);
      localStorage.removeItem(TOKEN_KEY);
    }
  },
  clear: () => {
    localStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
  },
};

/**
 * Instance centralisée Axios configurée pour l'API du portail.
 */
const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Intercepteur de requête : injecte le jeton Bearer si disponible
apiClient.interceptors.request.use(
  (config) => {
    const token = tokenStorage.get();
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Callbacks pour intercepter les déconnexions (ex. token expiré 401)
const authErrorListeners = new Set();
export const onAuthError = (callback) => {
  authErrorListeners.add(callback);
  return () => authErrorListeners.delete(callback);
};

// Intercepteur de réponse : gère les erreurs globales (ex: 401)
apiClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const status = error.response?.status;
    const message = error.response?.data?.message || error.message || 'Une erreur est survenue';

    if (status === 401) {
      tokenStorage.clear();
      authErrorListeners.forEach((listener) => {
        try {
          listener(error);
        } catch (e) {
          console.error('Error in auth error listener', e);
        }
      });
    }

    // On enrichit l'erreur avec le message du serveur pour faciliter l'affichage
    const enhancedError = new Error(Array.isArray(message) ? message.join(', ') : message);
    enhancedError.status = status;
    enhancedError.originalError = error;
    enhancedError.data = error.response?.data;

    return Promise.reject(enhancedError);
  }
);

export default apiClient;
