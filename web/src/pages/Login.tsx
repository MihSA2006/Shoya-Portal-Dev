import { useState, type FormEvent } from 'react';
import { post } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Logo } from '../components/Layout';

export default function Login() {
  const { setSession } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [temp, setTemp] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const r = temp ? await post('/auth/login/2fa', { tempToken: temp, code }) : await post('/auth/login', { email, password });
      if (r.stage === '2fa') setTemp(r.tempToken);
      else setSession(r.token, r.user, remember);
    } catch (err) {
      setError((err as Error).message);
      if (/Délai/.test((err as Error).message)) { setTemp(null); setCode(''); }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <Logo />
        <h1>{temp ? 'Code de vérification' : 'Connexion'}</h1>
        <p className="muted">{temp ? "Saisissez le code à 6 chiffres affiché dans votre application d'authentification." : 'Portail interne de Shoya Labs, réservé à l’équipe.'}</p>
        {!temp ? (
          <>
            <label>E-mail<input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <label>Mot de passe<input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
            <label className="chk"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Rester connecté sur cet ordinateur</label>
          </>
        ) : (
          <label>Code<input className="otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required autoFocus value={code} onChange={(e) => setCode(e.target.value)} /></label>
        )}
        {error && <p className="err" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{temp ? 'Vérifier' : 'Se connecter'}</button>
        {temp && <button type="button" className="ghost" onClick={() => { setTemp(null); setCode(''); }}>Retour</button>}
        <p className="muted small">Mot de passe oublié ? Demandez une réinitialisation à l’admin.</p>
      </form>
    </div>
  );
}
