import { useCallback, useEffect, useState } from 'react';
import projectsApi from '../api/projects.api';

/**
 * Teste la connexion réelle au dépôt GitHub via l'API.
 * Retourne { state: 'idle' | 'loading' | 'ok' | 'error', message, run }
 */
export default function useGithubTest(repo, token) {
  const [state, setState] = useState('idle');
  const [message, setMessage] = useState('');

  useEffect(() => {
    setState('idle');
    setMessage('');
  }, [repo, token]);

  const run = useCallback(async () => {
    if (!repo || !repo.trim()) {
      setState('error');
      setMessage('Veuillez renseigner un nom de dépôt (ex. organisation/depot).');
      return;
    }
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo.trim())) {
      setState('error');
      setMessage('Format de dépôt invalide. Format attendu : organisation/depot');
      return;
    }

    setState('loading');
    setMessage('Vérification de l’accès au dépôt...');
    try {
      const res = await projectsApi.testGithub(repo.trim(), token?.trim() || undefined);
      if (res.ok) {
        setState('ok');
        setMessage(res.message || 'Connexion réussie : le dépôt est accessible.');
      } else {
        setState('error');
        setMessage(res.error || 'Dépôt introuvable ou inaccessible.');
      }
    } catch (err) {
      setState('error');
      setMessage(err.message || 'Impossible de joindre GitHub ou le serveur.');
    }
  }, [repo, token]);

  return { state, message, run };
}
