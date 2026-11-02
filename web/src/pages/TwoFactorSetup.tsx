import { useEffect, useState, type FormEvent } from 'react';
import { post } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Logo } from '../components/Layout';
import { Spinner } from '../components/ui';

export default function TwoFactorSetup() {
  const { refresh, logout, me } = useAuth();
  const [setup, setSetup] = useState<{ secret: string; qrDataUrl: string } | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    post('/auth/2fa/setup').then(setSetup).catch((e) => setError(e.message));
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await post('/auth/2fa/enable', { code });
      await refresh();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="auth-page">
      <form className="auth-card wide" onSubmit={submit}>
        <Logo />
        <h1>Activez la double authentification</h1>
        <p className="muted">Bonjour {me?.name}. Pour protéger le code et les données de Shoya, chaque compte utilise un code temporaire en plus du mot de passe.</p>
        <ol className="steps">
          <li>Installez Google Authenticator, Microsoft Authenticator ou Authy sur votre téléphone.</li>
          <li>Scannez ce QR code avec l’application.</li>
          <li>Saisissez le code à 6 chiffres affiché.</li>
        </ol>
        {setup ? (
          <div className="qr">
            <img src={setup.qrDataUrl} alt="QR code de configuration" width={180} height={180} />
            <p className="small muted">Impossible de scanner ? Saisissez cette clé : <code className="secret">{setup.secret}</code></p>
          </div>
        ) : !error && <Spinner />}
        <label>Code à 6 chiffres<input className="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required value={code} onChange={(e) => setCode(e.target.value)} /></label>
        {error && <p className="err" role="alert">{error}</p>}
        <button className="primary" disabled={!setup}>Activer</button>
        <button type="button" className="ghost" onClick={logout}>Se déconnecter</button>
      </form>
    </div>
  );
}
