import { useEffect, useState, type FormEvent } from 'react';
import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { del, patch, post, put } from '../lib/api';
import { useAuth } from '../lib/auth';
import { fmtDate, timeAgo, useApi } from '../lib/hooks';
import type { Role } from '../lib/types';
import { ROLE_LABEL } from '../lib/types';
import { CodeBlock, Modal, Spinner, useAction } from '../components/ui';

export default function Admin() {
  return (
    <main className="page">
      <h1>Administration</h1>
      <nav className="subnav" aria-label="Administration">
        <NavLink to="/admin/utilisateurs">Utilisateurs</NavLink>
        <NavLink to="/admin/projets">Projets et GitHub</NavLink>
        <NavLink to="/admin/reglages">Seuils d’alerte</NavLink>
        <NavLink to="/admin/audit">Journal d’audit</NavLink>
      </nav>
      <Routes>
        <Route index element={<Navigate to="utilisateurs" replace />} />
        <Route path="utilisateurs" element={<Users />} />
        <Route path="projets" element={<Projects />} />
        <Route path="reglages" element={<Settings />} />
        <Route path="audit" element={<Audit />} />
      </Routes>
    </main>
  );
}

function Secret({ title, value, onClose }: { title: string; value: string; onClose: () => void }) {
  return (
    <Modal title={title} onClose={onClose}>
      <p>Transmettez-le à la personne de vive voix ou par message privé. Il ne sera plus affiché.</p>
      <CodeBlock code={value} />
      <p className="muted small">À la première connexion, elle configurera la double authentification puis pourra changer son mot de passe dans Mon compte.</p>
      <button className="primary" onClick={onClose}>C’est noté</button>
    </Modal>
  );
}

function Users() {
  const { me } = useAuth();
  const users = useApi<any[]>('/users');
  const projects = useApi<any[]>('/projects');
  const [edit, setEdit] = useState<any | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const { run } = useAction();
  if (!users.data) return <Spinner />;
  return (
    <section>
      <div className="row between"><p className="muted">{users.data.filter((u) => u.active).length} comptes actifs</p><button className="primary" onClick={() => setEdit({ name: '', email: '', role: 'DEV', githubLogin: '', projectIds: [] })}>+ Nouveau compte</button></div>
      <div className="table-wrap"><table className="params">
        <thead><tr><th>Nom</th><th>Rôle</th><th>GitHub</th><th>2FA</th><th>Dernière connexion</th><th /></tr></thead>
        <tbody>{users.data.map((u) => (
          <tr key={u.id} className={u.active ? '' : 'is-absent'}>
            <td>{u.name}<div className="muted small">{u.email}{!u.active && ', désactivé'}</div></td>
            <td>{ROLE_LABEL[u.role as Role]}{u.projectIds.length > 0 && <div className="muted small">{u.projectIds.length} projet(s) autorisé(s)</div>}</td>
            <td>{u.githubLogin ? <code>{u.githubLogin}</code> : <span className="warn-text small">à renseigner</span>}</td>
            <td>{u.twoFactorEnabled ? 'Active' : <span className="muted">Pas encore</span>}</td>
            <td className="nowrap">{timeAgo(u.lastLoginAt)}</td>
            <td className="nowrap">
              <button className="ghost sm" onClick={() => setEdit(u)}>Modifier</button>
              {u.id !== me!.id && (
                <>
                  <button className="ghost sm" onClick={async () => { if (confirm(`Générer un nouveau mot de passe pour ${u.name} ?`)) { const r: any = await run(() => post(`/users/${u.id}/reset-password`)); if (r) setSecret(r.temporaryPassword); } }}>Mot de passe</button>
                  {u.twoFactorEnabled && <button className="ghost sm" onClick={async () => { if (confirm(`Réinitialiser la double authentification de ${u.name} (téléphone perdu) ?`) && (await run(() => post(`/users/${u.id}/reset-2fa`), '2FA réinitialisée'))) users.reload(); }}>Réinit. 2FA</button>}
                </>
              )}
            </td>
          </tr>
        ))}</tbody>
      </table></div>
      {edit && <UserModal user={edit} projects={projects.data ?? []} self={edit.id === me!.id} onClose={() => setEdit(null)} onDone={(pwd) => { setEdit(null); users.reload(); if (pwd) setSecret(pwd); }} />}
      {secret && <Secret title="Mot de passe temporaire" value={secret} onClose={() => setSecret(null)} />}
    </section>
  );
}

function UserModal({ user, projects, self, onClose, onDone }: { user: any; projects: any[]; self: boolean; onClose: () => void; onDone: (pwd?: string) => void }) {
  const [f, setF] = useState({ name: user.name, email: user.email, role: user.role, githubLogin: user.githubLogin ?? '', active: user.active ?? true, projectIds: user.projectIds ?? [] });
  const { busy, run } = useAction();
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (user.id) { if (await run(() => patch(`/users/${user.id}`, { name: f.name, role: f.role, githubLogin: f.githubLogin, active: f.active, projectIds: f.projectIds }), 'Compte mis à jour')) onDone(); }
    else { const r: any = await run(() => post('/users', f), 'Compte créé'); if (r) onDone(r.temporaryPassword); }
  };
  return (
    <Modal title={user.id ? `Modifier ${user.name}` : 'Nouveau compte'} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <label>Nom<input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        {!user.id && <label>E-mail<input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>}
        <div className="grid2">
          <label>Rôle<select value={f.role} disabled={self} onChange={(e) => setF({ ...f, role: e.target.value })}>{(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></label>
          <label>Identifiant GitHub<input value={f.githubLogin} onChange={(e) => setF({ ...f, githubLogin: e.target.value })} placeholder="relie les branches à la personne" /></label>
        </div>
        <fieldset className="plain">
          <legend className="small">Projets autorisés (aucun coché = tous)</legend>
          <div className="checks">{projects.map((p) => (
            <label key={p.id} className="chk"><input type="checkbox" checked={f.projectIds.includes(p.id)} onChange={(e) => setF({ ...f, projectIds: e.target.checked ? [...f.projectIds, p.id] : f.projectIds.filter((x: number) => x !== p.id) })} />{p.name}</label>
          ))}</div>
        </fieldset>
        {user.id && !self && <label className="chk"><input type="checkbox" checked={!f.active} onChange={(e) => setF({ ...f, active: !e.target.checked })} /> Désactiver ce compte (départ d’un stagiaire ou d’un salarié)</label>}
        <button className="primary" disabled={busy}>{user.id ? 'Enregistrer' : 'Créer le compte'}</button>
      </form>
    </Modal>
  );
}

function Projects() {
  const projects = useApi<any[]>('/projects');
  const [edit, setEdit] = useState<any | null>(null);
  const [ci, setCi] = useState<any | null>(null);
  if (!projects.data) return <Spinner />;
  return (
    <section>
      <div className="row between"><p className="muted">Chaque projet a un préfixe de tâche, un dépôt GitHub et un jeton pour la CI.</p><button className="primary" onClick={() => setEdit({ key: '', name: '', description: '', githubRepo: '', baseUrls: {} })}>+ Nouveau projet</button></div>
      <div className="table-wrap"><table className="params">
        <thead><tr><th>Projet</th><th>Préfixe</th><th>Dépôt GitHub</th><th>Adresses</th><th /></tr></thead>
        <tbody>{projects.data.map((p) => (
          <tr key={p.id}>
            <td>{p.name}</td>
            <td><code>{p.key}</code></td>
            <td>{p.githubRepo ? <code>{p.githubRepo}</code> : <span className="warn-text small">à relier</span>}</td>
            <td className="small">{Object.keys(p.baseUrls ?? {}).join(', ') || '—'}</td>
            <td className="nowrap"><button className="ghost sm" onClick={() => setEdit(p)}>Modifier</button><button className="ghost sm" onClick={() => setCi(p)}>Brancher GitHub</button></td>
          </tr>
        ))}</tbody>
      </table></div>
      {edit && <ProjectModal project={edit} onClose={() => setEdit(null)} onDone={() => { setEdit(null); projects.reload(); }} />}
      {ci && <CiModal project={ci} onClose={() => setCi(null)} onRotated={projects.reload} />}
    </section>
  );
}

function ProjectModal({ project, onClose, onDone }: { project: any; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ key: project.key, name: project.name, description: project.description ?? '', githubRepo: project.githubRepo ?? '', local: project.baseUrls?.local ?? '', staging: project.baseUrls?.staging ?? '', production: project.baseUrls?.production ?? '' });
  const { busy, run } = useAction();
  const body = { name: f.name, description: f.description, githubRepo: f.githubRepo, baseUrls: { local: f.local, staging: f.staging, production: f.production } };
  return (
    <Modal title={project.id ? `Modifier ${project.name}` : 'Nouveau projet'} onClose={onClose}>
      <form className="form" onSubmit={async (e) => { e.preventDefault(); if (await run(() => (project.id ? patch(`/projects/${project.id}`, body) : post('/projects', { ...body, key: f.key })), 'Projet enregistré')) onDone(); }}>
        <div className="grid2">
          <label>Nom<input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Novapay" /></label>
          <label>Préfixe des tâches<input required disabled={!!project.id} className="mono" value={f.key} onChange={(e) => setF({ ...f, key: e.target.value.toUpperCase() })} placeholder="NOVA" maxLength={10} /></label>
        </div>
        <label>Description<input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
        <label>Dépôt GitHub<input className="mono" value={f.githubRepo} onChange={(e) => setF({ ...f, githubRepo: e.target.value })} placeholder="Shoya-labs/novapay-api" /></label>
        <label>URL locale<input className="mono" value={f.local} onChange={(e) => setF({ ...f, local: e.target.value })} placeholder="http://localhost:3001" /></label>
        <label>URL staging<input className="mono" value={f.staging} onChange={(e) => setF({ ...f, staging: e.target.value })} /></label>
        <label>URL production<input className="mono" value={f.production} onChange={(e) => setF({ ...f, production: e.target.value })} /></label>
        <div className="row between">
          {project.id ? <button type="button" className="ghost danger" onClick={async () => { if (prompt(`Tapez ${project.key} pour supprimer le projet et toute sa documentation`) === project.key && (await run(() => del(`/projects/${project.id}`), 'Projet supprimé'))) onDone(); }}>Supprimer le projet</button> : <span />}
          <button className="primary" disabled={busy}>Enregistrer</button>
        </div>
      </form>
    </Modal>
  );
}

function CiModal({ project, onClose, onRotated }: { project: any; onClose: () => void; onRotated: () => void }) {
  const [token, setToken] = useState(project.apiToken);
  const { run } = useAction();
  const origin = window.location.origin;
  const workflow = `# .github/workflows/portail-dev.yml
name: Portail Dev Shoya
on:
  pull_request:
  push:
    branches: [main]

jobs:
  nom-de-branche:
    if: github.event_name == 'pull_request'
    runs-on: ubuntu-latest
    steps:
      - name: Vérifier le code de tâche dans le nom de branche
        run: |
          curl -fsS -G "${origin}/api/integrations/branch-check" \\
            --data-urlencode "branch=\${{ github.head_ref }}" \\
            -H "X-Project-Token: \${{ secrets.PORTAIL_TOKEN }}" \\
            || { echo "::error::La branche doit commencer par un code de tâche du portail, ex. ${project.key}-12-description"; exit 1; }

  swagger:
    # À placer après votre étape de déploiement en production
    if: github.event_name == 'push'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22 }
      - run: npm ci
      - name: Générer le Swagger (NestJS)
        run: npm run openapi:export   # écrit openapi.json, voir le README du portail
      - name: Envoyer au portail
        run: |
          curl -fsS -X POST "${origin}/api/integrations/openapi?environment=production&commit=\${{ github.sha }}" \\
            -H "X-Project-Token: \${{ secrets.PORTAIL_TOKEN }}" \\
            -H "Content-Type: application/json" \\
            --data-binary @openapi.json`;
  return (
    <Modal title={`Brancher ${project.name} à GitHub`} onClose={onClose} wide>
      <ol className="steps">
        <li>Dans le dépôt <code>{project.githubRepo ?? '(à renseigner)'}</code> : Settings → Secrets and variables → Actions → New secret, nom <code>PORTAIL_TOKEN</code>, valeur :</li>
      </ol>
      <CodeBlock code={token} actions={<button className="copy" onClick={async () => { if (confirm('Renouveler le jeton ? L’ancien cessera de fonctionner immédiatement.')) { const r: any = await run(() => post(`/projects/${project.id}/token`), 'Jeton renouvelé'); if (r) { setToken(r.apiToken); onRotated(); } } }}>Renouveler</button>} />
      <ol className="steps" start={2}>
        <li>Ajoutez ce workflow au dépôt. Il refuse les Pull Requests mal nommées et envoie le Swagger après chaque mise en production.</li>
      </ol>
      <CodeBlock code={workflow} />
      <ol className="steps" start={3}>
        <li>L’application GitHub de l’organisation envoie déjà les branches, commits et PR à <code>{origin}/api/integrations/github/webhook</code> (voir le guide d’installation).</li>
      </ol>
    </Modal>
  );
}

function Settings() {
  const { data, setData } = useApi<Record<string, string>>('/settings');
  const [f, setF] = useState<Record<string, string> | null>(null);
  const { busy, run } = useAction();
  useEffect(() => { if (data) setF(data); }, [data]);
  if (!f) return <Spinner />;
  const field = (k: string, label: string, hint: string) => (
    <label>{label}<input type="number" min={0} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /><span className="hint">{hint}</span></label>
  );
  return (
    <form className="card form narrow" onSubmit={async (e) => { e.preventDefault(); const r = await run(() => put<Record<string, string>>('/settings', f), 'Seuils enregistrés'); if (r) setData(r); }}>
      {field('docDelayHours', 'Délai pour documenter (heures)', 'Au-delà, un endpoint en production sans fiche complète remonte au lead dev.')}
      {field('prStaleDays', 'Pull Request ouverte trop longtemps (jours ouvrés)', 'Alerte au lead dev.')}
      {field('inactivityDays', 'Tâche sans activité GitHub (jours ouvrés)', 'Les jours d’absence validés ne comptent pas.')}
      {field('dailyDigestHour', 'Heure du récapitulatif par e-mail', 'Du lundi au vendredi, heure du serveur.')}
      <button className="primary" disabled={busy}>Enregistrer</button>
    </form>
  );
}

function Audit() {
  const { data } = useApi<any[]>('/activity?audit=1&type=audit.');
  if (!data) return <Spinner />;
  return (
    <div className="table-wrap"><table className="params">
      <thead><tr><th>Date</th><th>Événement</th></tr></thead>
      <tbody>{data.map((a) => <tr key={a.id}><td className="nowrap">{fmtDate(a.createdAt)} {new Date(a.createdAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</td><td>{a.message}</td></tr>)}</tbody>
    </table></div>
  );
}
