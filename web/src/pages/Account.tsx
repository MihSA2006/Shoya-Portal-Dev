import { useState, type FormEvent } from 'react';
import { post } from '../lib/api';
import { useAuth } from '../lib/auth';
import { ROLE_LABEL } from '../lib/types';
import { useAction } from '../components/ui';

export default function Account() {
  const { me } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const { busy, run } = useAction();
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (next !== confirm) return;
    const ok = await run(() => post('/auth/password', { current, next }), 'Mot de passe changé');
    if (ok) { setCurrent(''); setNext(''); setConfirm(''); }
  };
  return (
    <main className="page narrow">
      <h1>Mon compte</h1>
      <dl className="facts">
        <dt>Nom</dt><dd>{me?.name}</dd>
        <dt>E-mail</dt><dd>{me?.email}</dd>
        <dt>Rôle</dt><dd>{me && ROLE_LABEL[me.role]}</dd>
        <dt>Identifiant GitHub</dt><dd>{me?.githubLogin ?? <span className="muted">non renseigné — demandez à l’admin de l’ajouter pour relier vos branches</span>}</dd>
        <dt>Double authentification</dt><dd>{me?.twoFactorEnabled ? 'Active' : 'Inactive'}</dd>
      </dl>
      <form className="card form" onSubmit={submit}>
        <h2>Changer de mot de passe</h2>
        <label>Mot de passe actuel<input type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} /></label>
        <label>Nouveau mot de passe (10 caractères minimum)<input type="password" autoComplete="new-password" minLength={10} required value={next} onChange={(e) => setNext(e.target.value)} /></label>
        <label>Confirmer<input type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} /></label>
        {confirm && next !== confirm && <p className="err small">Les deux mots de passe ne correspondent pas.</p>}
        <button className="primary" disabled={busy || next !== confirm}>Changer le mot de passe</button>
      </form>
    </main>
  );
}
