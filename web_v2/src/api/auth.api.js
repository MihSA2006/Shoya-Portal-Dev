import apiClient from './client';

/**
 * Service API dédié à l'authentification et au profil utilisateur.
 */
export const authApi = {
  /**
   * Première étape de connexion (email + mot de passe).
   * @param {string} email
   * @param {string} password
   * @returns {Promise<{ stage: 'done' | '2fa', token?: string, user?: object, tempToken?: string }>}
   */
  login: (email, password) => {
    return apiClient.post('/auth/login', { email, password });
  },

  /**
   * Deuxième étape de connexion (validation du code 2FA).
   * @param {string} tempToken Jeton temporaire retourné par l'étape 1
   * @param {string} code Code à 6 chiffres TOTP
   * @returns {Promise<{ stage: 'done', token: string, user: object }>}
   */
  login2fa: (tempToken, code) => {
    return apiClient.post('/auth/login/2fa', { tempToken, code });
  },

  /**
   * Récupère les informations du compte utilisateur actuellement connecté.
   * @returns {Promise<object>} Profil utilisateur (id, email, name, role, etc.)
   */
  getMe: () => {
    return apiClient.get('/auth/me');
  },

  /**
   * Initialise la configuration 2FA pour générer un QR code et secret.
   * @returns {Promise<{ secret: string, otpauthUrl: string, qrDataUrl: string }>}
   */
  setup2fa: () => {
    return apiClient.post('/auth/2fa/setup');
  },

  /**
   * Valide et active la double authentification avec le premier code vérifié.
   * @param {string} code Code TOTP à 6 chiffres
   * @returns {Promise<object>} Profil utilisateur mis à jour
   */
  enable2fa: (code) => {
    return apiClient.post('/auth/2fa/enable', { code });
  },

  /**
   * Changement du mot de passe de l'utilisateur connecté.
   * @param {string} current Mot de passe actuel
   * @param {string} next Nouveau mot de passe
   * @returns {Promise<{ ok: boolean }>}
   */
  changePassword: (current, next) => {
    return apiClient.post('/auth/password', { current, next });
  },
};

export default authApi;
