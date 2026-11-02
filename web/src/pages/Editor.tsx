import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { del, patch, post, put } from '../lib/api';
import { useAuth } from '../lib/auth';
import { fmtDate, timeAgo, useApi } from '../lib/hooks';
import type { Endpoint, Example, Method, Param, TreeProject } from '../lib/types';
import { PUBLISHERS, STATUS_LABEL } from '../lib/types';
import { Sidebar } from '../components/Sidebar';
import { JsonField, ParamsEditor } from '../components/params';
import { Empty, Markdown, MethodBadge, Modal, Progress, ReviewBadge, Spinner, StatusBadge, useAction } from '../components/ui';

const METHODS: Method[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
const KIND_LABEL: Record<Example['kind'], string> = { REQUEST: 'Requête', RESPONSE_SUCCESS: 'Réponse succès', RESPONSE_ERROR: 'Réponse erreur' };

export default function Editor() {
  const tree = useApi<TreeProject[]>('/docs/tree');
  if (!tree.data) return <div className="center-page"><Spinner /></div>;
  return (
    <div className="docs editor">
      <Sidebar
        tree={tree.data}
        base="/saisie"
        edit
        extra={
          <div className="side-actions">
            <Link to="/saisie" className="nav-link">Ma file de travail</Link>
            <Link to="/saisie/nouveau" className="primary sm block">+ Nouvel endpoint</Link>
          </div>
        }
      />
      <Routes>
        <Route index element={<WorkQueue tree={tree.data} />} />
        <Route path="nouveau" element={<NewEndpoint tree={tree.data} onCreated={tree.reload} />} />
        <Route path="e/:id" element={<EndpointEditor tree={tree.data} onChanged={tree.reload} />} />
        <Route path="p/:id" element={<ProjectEditor tree={tree.data} onChanged={tree.reload} />} />
      </Routes>
    </div>
  );
}

function WorkQueue({ tree }: { tree: TreeProject[] }) {
  const { me } = useAuth();
  const all = tree.flatMap((p) => p.sections.flatMap((s) => s.endpoints.map((e) => ({ ...e, project: p, section: s }))));
  const review = all.filter((e) => e.reviewState === 'IN_REVIEW');
  const incomplete = all.filter((e) => e.completeness < 100 && e.status !== 'DEPRECATED').sort((a, b) => a.completeness - b.completeness);
  const undocumentedProd = all.filter((e) => e.status === 'IN_PROD');
  const list = (rows: typeof all, empty: string) =>
    rows.length === 0 ? <p className="muted small">{empty}</p> : (
      <div className="table-wrap"><table className="params">
        <tbody>{rows.map((e) => (
          <tr key={e.id}>
            <td><Link to={`/saisie/e/${e.id}`}><MethodBadge method={e.method} small /> {e.title}</Link><div className="muted small">{e.project.name} › {e.section.name}</div></td>
            <td><StatusBadge status={e.status} /></td>
            <td><ReviewBadge state={e.reviewState} /></td>
            <td style={{ width: 160 }}><Progress value={e.completeness} /></td>
          </tr>
        ))}</tbody>
      </table></div>
    );
  return (
    <main className="doc-main single">
      <h1>Ma file de travail</h1>
      <p className="lead">Décrivez un endpoint avant de le coder : le front et le mobile peuvent commencer dès que la fiche existe.</p>
      {['ADMIN', 'LEAD', 'DOC'].includes(me!.role) && (<><h2>À relire ({review.length})</h2>{list(review, 'Aucune fiche en attente de relecture.')}</>)}
      <h2>En production sans fiche complète ({undocumentedProd.length})</h2>
      {list(undocumentedProd, 'Tout ce qui est en production est documenté.')}
      <h2>Fiches à compléter ({incomplete.length})</h2>
      {list(incomplete.slice(0, 40), 'Toutes les fiches sont complètes.')}
    </main>
  );
}

function NewEndpoint({ tree, onCreated }: { tree: TreeProject[]; onCreated: () => void }) {
  const nav = useNavigate();
  const { busy, run } = useAction();
  const [projectId, setProjectId] = useState(tree[0]?.id ?? 0);
  const project = tree.find((p) => p.id === Number(projectId));
  const [sectionId, setSectionId] = useState<number>(0);
  const [method, setMethod] = useState<Method>('GET');
  const [path, setPath] = useState('/v1/');
  const [title, setTitle] = useState('');
  const [taskIds, setTaskIds] = useState<number[]>([]);
  const tasks = useApi<any[]>(projectId ? `/tasks?projectId=${projectId}` : null);
  useEffect(() => { setSectionId(project?.sections[0]?.id ?? 0); setTaskIds([]); }, [projectId]); // eslint-disable-line
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const r = await run(() => post<Endpoint>('/endpoints', { sectionId, method, path, title, taskIds }), 'Endpoint planifié');
    if (r) { onCreated(); nav(`/saisie/e/${r.id}`); }
  };
  if (!tree.length) return <main className="doc-main single"><Empty title="Aucun projet">L’admin doit d’abord créer un projet dans Administration.</Empty></main>;
  return (
    <main className="doc-main single">
      <h1>Planifier un endpoint</h1>
      <p className="lead">La fiche démarre au statut « Planifié ». Les statuts suivants viendront seuls de GitHub.</p>
      <form className="card form" onSubmit={submit}>
        <div className="grid2">
          <label>Projet<select value={projectId} onChange={(e) => setProjectId(Number(e.target.value))}>{tree.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          <label>Section<select value={sectionId} onChange={(e) => setSectionId(Number(e.target.value))}>{project?.sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        </div>
        <div className="grid-method">
          <label>Méthode<select value={method} onChange={(e) => setMethod(e.target.value as Method)}>{METHODS.map((m) => <option key={m}>{m}</option>)}</select></label>
          <label>URL<input className="mono" required value={path} onChange={(e) => setPath(e.target.value)} placeholder="/v1/wallet/withdraw" /></label>
        </div>
        <label>Titre<input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Créer un retrait" /></label>
        <label>Tâche(s) liée(s)
          <select multiple value={taskIds.map(String)} onChange={(e) => setTaskIds([...e.target.selectedOptions].map((o) => Number(o.value)))} size={Math.min(6, Math.max(2, tasks.data?.length ?? 2))}>
            {tasks.data?.filter((t) => t.status !== 'DONE').map((t) => <option key={t.id} value={t.id}>{t.code} {t.title}</option>)}
          </select>
          <span className="hint">Maintenez Ctrl pour en choisir plusieurs. La tâche relie la fiche aux branches GitHub.</span>
        </label>
        <button className="primary" disabled={busy || !sectionId}>Planifier l’endpoint</button>
      </form>
    </main>
  );
}

interface Draft { title: string; method: Method; path: string; version: string; sectionId: number; ownerId: number | ''; description: string; authRequired: string; notes: string; taskIds: number[]; params: Param[]; examples: Example[] }

function toDraft(e: Endpoint): Draft {
  return {
    title: e.title, method: e.method, path: e.path, version: e.version, sectionId: e.section.id, ownerId: e.owner?.id ?? '',
    description: e.description ?? '', authRequired: e.authRequired ?? '', notes: e.notes ?? '', taskIds: e.tasks.map((t) => t.task.id),
    params: e.params, examples: e.examples.map((x) => ({ kind: x.kind, title: x.title ?? '', httpStatus: x.httpStatus ?? null, body: x.body })),
  };
}

function EndpointEditor({ tree, onChanged }: { tree: TreeProject[]; onChanged: () => void }) {
  const { id } = useParams();
  const { me, can } = useAuth();
  const nav = useNavigate();
  const { data: e, setData, error } = useApi<Endpoint>(`/endpoints/${id}`);
  const users = useApi<any[]>('/users');
  const tasks = useApi<any[]>(e ? `/tasks?projectId=${e.section.projectId}` : null);
  const [d, setD] = useState<Draft | null>(null);
  const [tab, setTab] = useState<'desc' | 'params' | 'examples'>('desc');
  const [preview, setPreview] = useState(false);
  const [modal, setModal] = useState<'versions' | 'publish' | null>(null);
  const { busy, run } = useAction();
  useEffect(() => { if (e && String(e.id) === id) setD(toDraft(e)); }, [e, id]);
  const dirty = useMemo(() => !!e && !!d && JSON.stringify(toDraft(e)) !== JSON.stringify(d), [e, d]);
  useEffect(() => {
    const h = (ev: BeforeUnloadEvent) => { if (dirty) { ev.preventDefault(); ev.returnValue = ''; } };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  if (error) return <main className="doc-main single"><p className="err">{error}</p></main>;
  if (!e || !d || String(e.id) !== id) return <main className="doc-main single"><Spinner /></main>;
  const project = tree.find((p) => p.id === e.section.projectId);
  const readOnly = me!.role === 'DEV' && e.owner && e.owner.id !== me!.id;
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD({ ...d, [k]: v });

  const save = async () => {
    const r = await run(async () => {
      const base = toDraft(e);
      let last: Endpoint = e;
      const fields: Record<string, unknown> = {};
      for (const k of ['title', 'method', 'path', 'version', 'sectionId', 'ownerId', 'description', 'authRequired', 'notes', 'taskIds'] as const) {
        if (JSON.stringify(base[k]) !== JSON.stringify(d[k])) fields[k] = k === 'ownerId' ? (d.ownerId || null) : d[k];
      }
      if (Object.keys(fields).length) last = await patch<Endpoint>(`/endpoints/${e.id}`, fields);
      if (JSON.stringify(base.params) !== JSON.stringify(d.params)) last = await put<Endpoint>(`/endpoints/${e.id}/params`, { params: d.params });
      if (JSON.stringify(base.examples) !== JSON.stringify(d.examples)) last = await put<Endpoint>(`/endpoints/${e.id}/examples`, { examples: d.examples });
      return last;
    }, 'Fiche enregistrée');
    if (r) { setData(r); onChanged(); }
    return r;
  };
  const action = async (path: string, msg: string, body?: unknown) => {
    if (dirty && !(await save())) return;
    const r = await run(() => post<Endpoint>(`/endpoints/${e.id}/${path}`, body), msg);
    if (r) { setData(r); onChanged(); }
  };
  const remove = async () => {
    if (!confirm(`Supprimer définitivement ${e.method} ${e.path} et son historique ?`)) return;
    if (await run(() => del(`/endpoints/${e.id}`), 'Endpoint supprimé')) { onChanged(); nav('/saisie'); }
  };

  const ex = (i: number, patchX: Partial<Example>) => set('examples', d.examples.map((x, j) => (j === i ? { ...x, ...patchX } : x)));
  const drift = e.openApiDrift;

  return (
    <>
      <main className="doc-main editor-main">
        <p className="crumbs">{e.section.project.name} › {e.section.name} › <Link to={`/docs/e/${e.id}`}>Voir dans la doc</Link></p>
        <div className="editor-head">
          <input className="title-input" aria-label="Titre" value={d.title} onChange={(x) => set('title', x.target.value)} disabled={!!readOnly} />
          <div className="badges"><StatusBadge status={e.status} /><ReviewBadge state={e.reviewState} /></div>
        </div>
        {readOnly && <p className="note">Cette fiche appartient à {e.owner?.name}. Vous pouvez la lire et la commenter.</p>}
        {drift?.unplanned && <p className="note warn">Cet endpoint est apparu dans Swagger sans avoir été planifié. Complétez la fiche et liez-la à une tâche.</p>}
        {drift?.removedFromCode && <p className="note warn">Cet endpoint n’existe plus dans le dernier Swagger reçu. Passez-le en « Déprécié » ou supprimez-le.</p>}
        {drift?.hasChanges && (
          <div className="note warn">
            Swagger a modifié la partie technique au dernier déploiement : vérifiez les descriptions puis republiez.
            <ul className="small">
              {drift.added?.map((x: string) => <li key={x}>Ajouté : <code>{x}</code></li>)}
              {drift.removed?.map((x: string) => <li key={x}>Supprimé : <code>{x}</code></li>)}
              {drift.changed?.map((x: string) => <li key={x}>Modifié : <code>{x}</code></li>)}
            </ul>
          </div>
        )}
        <fieldset disabled={!!readOnly} className="plain">
          <div className="grid-method">
            <label>Méthode<select value={d.method} onChange={(x) => set('method', x.target.value as Method)}>{METHODS.map((m) => <option key={m}>{m}</option>)}</select></label>
            <label>URL<input className="mono" value={d.path} onChange={(x) => set('path', x.target.value)} /></label>
          </div>
          <div className="grid3">
            <label>Section<select value={d.sectionId} onChange={(x) => set('sectionId', Number(x.target.value))}>{project?.sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
            <label>Responsable<select value={d.ownerId} onChange={(x) => set('ownerId', x.target.value ? Number(x.target.value) : '')}><option value="">Non attribué</option>{users.data?.filter((u) => u.active && u.role !== 'READER').map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>
            <label>Version<input value={d.version} onChange={(x) => set('version', x.target.value)} /></label>
          </div>
          <label>Tâches liées
            <select multiple value={d.taskIds.map(String)} size={3} onChange={(x) => set('taskIds', [...x.target.selectedOptions].map((o) => Number(o.value)))}>
              {tasks.data?.map((t) => <option key={t.id} value={t.id}>{t.code} {t.title}</option>)}
            </select>
          </label>

          <div className="tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'desc'} className={tab === 'desc' ? 'on' : ''} onClick={() => setTab('desc')}>Description</button>
            <button type="button" role="tab" aria-selected={tab === 'params'} className={tab === 'params' ? 'on' : ''} onClick={() => setTab('params')}>Paramètres</button>
            <button type="button" role="tab" aria-selected={tab === 'examples'} className={tab === 'examples' ? 'on' : ''} onClick={() => setTab('examples')}>Exemples <span className="count">{d.examples.length || ''}</span></button>
          </div>

          {tab === 'desc' && (
            <div className="stack">
              <label>
                <span className="label-row">Description fonctionnelle <button type="button" className="ghost sm" onClick={() => setPreview((p) => !p)}>{preview ? 'Modifier' : 'Aperçu'}</button></span>
                {preview ? <div className="preview"><Markdown text={d.description || '_Rien à afficher_'} /></div> : <textarea rows={7} value={d.description} onChange={(x) => set('description', x.target.value)} placeholder="À quoi sert l’endpoint, quand l’utiliser, ce qu’il déclenche. Markdown accepté." />}
              </label>
              <label>Authentification et permissions<input value={d.authRequired} onChange={(x) => set('authRequired', x.target.value)} placeholder="Jeton utilisateur (Bearer), permission wallet:write" /></label>
              <label>Notes (limites de débit, effets de bord, idempotence)<textarea rows={3} value={d.notes} onChange={(x) => set('notes', x.target.value)} /></label>
            </div>
          )}
          {tab === 'params' && <ParamsEditor value={d.params} onChange={(p) => set('params', p)} />}
          {tab === 'examples' && (
            <div className="stack">
              <p className="muted small">Utilisez uniquement des valeurs fictives : les jetons, clés et numéros de carte réels sont refusés à l’enregistrement.</p>
              {d.examples.map((x, i) => (
                <div key={i} className="example-card">
                  <div className="grid3">
                    <label>Type<select value={x.kind} onChange={(v) => ex(i, { kind: v.target.value as Example['kind'] })}>{Object.entries(KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
                    <label>Code HTTP<input type="number" value={x.httpStatus ?? ''} onChange={(v) => ex(i, { httpStatus: v.target.value ? Number(v.target.value) : null })} placeholder={x.kind === 'REQUEST' ? '—' : x.kind === 'RESPONSE_ERROR' ? '422' : '200'} disabled={x.kind === 'REQUEST'} /></label>
                    <label>Titre<input value={x.title ?? ''} onChange={(v) => ex(i, { title: v.target.value })} placeholder={x.kind === 'RESPONSE_ERROR' ? 'Solde insuffisant' : ''} /></label>
                  </div>
                  <JsonField label={`Exemple ${i + 1}`} value={x.body} onChange={(v) => ex(i, { body: v })} />
                  <button type="button" className="ghost sm danger" onClick={() => set('examples', d.examples.filter((_, j) => j !== i))}>Retirer cet exemple</button>
                </div>
              ))}
              <div className="row gap">
                {(Object.keys(KIND_LABEL) as Example['kind'][]).map((k) => (
                  <button key={k} type="button" className="ghost" onClick={() => set('examples', [...d.examples, { kind: k, title: '', httpStatus: k === 'RESPONSE_SUCCESS' ? 200 : k === 'RESPONSE_ERROR' ? 400 : null, body: '{\n  \n}' }])}>+ {KIND_LABEL[k]}</button>
                ))}
              </div>
            </div>
          )}
        </fieldset>
      </main>

      <aside className="side-panel">
        <div className="panel-sticky light">
          <h2>Complétude</h2>
          <Progress value={e.completeness} />
          {e.missing.length > 0 ? <ul className="missing">{e.missing.map((m) => <li key={m}>{m}</li>)}</ul> : <p className="ok small">Tous les champs obligatoires sont remplis.</p>}
          {!e.prodAt && e.completeness === 100 && <p className="muted small">« Documenté » sera atteint une fois la fiche publiée et l’endpoint en production.</p>}
          <div className="stack-sm">
            {!readOnly && <button className="primary block" disabled={busy || !dirty} onClick={save}>{dirty ? 'Enregistrer' : 'Enregistré'}</button>}
            {!readOnly && e.reviewState === 'DRAFT' && <button className="ghost block" disabled={busy} onClick={() => action('submit', 'Fiche envoyée en relecture')}>Envoyer en relecture</button>}
            {can(...PUBLISHERS) && e.reviewState !== 'PUBLISHED' && <button className="ghost block" disabled={busy} onClick={() => setModal('publish')}>Publier</button>}
            <button className="ghost block" onClick={() => setModal('versions')}>Historique ({e._count.versions})</button>
            {can('ADMIN', 'LEAD') && (
              <label className="small">Forcer le statut
                <select value={e.status} onChange={async (x) => { const r = await run(() => patch<Endpoint>(`/endpoints/${e.id}`, { status: x.target.value }), 'Statut modifié'); if (r) { setData(r); onChanged(); } }}>
                  {Object.entries(STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
              </label>
            )}
            {can('ADMIN', 'LEAD') && <button className="ghost block danger" onClick={remove}>Supprimer l’endpoint</button>}
          </div>
          <Comments endpointId={e.id} />
        </div>
      </aside>

      {modal === 'publish' && <PublishModal onClose={() => setModal(null)} onPublish={async (summary) => { setModal(null); await action('publish', 'Fiche publiée', { summary }); }} />}
      {modal === 'versions' && <VersionsModal endpointId={e.id} canRestore={!readOnly} onClose={() => setModal(null)} onRestored={(r) => { setData(r); onChanged(); setModal(null); }} />}
    </>
  );
}

function PublishModal({ onClose, onPublish }: { onClose: () => void; onPublish: (summary: string) => void }) {
  const [summary, setSummary] = useState('');
  return (
    <Modal title="Publier la fiche" onClose={onClose}>
      <p className="muted">La fiche devient visible par les lecteurs et une version est ajoutée à l’historique et au journal des changements.</p>
      <label>Résumé du changement (facultatif)<input value={summary} maxLength={300} onChange={(e) => setSummary(e.target.value)} placeholder="Ajout du paramètre network" /></label>
      <div className="row gap end"><button className="ghost" onClick={onClose}>Annuler</button><button className="primary" onClick={() => onPublish(summary)}>Publier</button></div>
    </Modal>
  );
}

function VersionsModal({ endpointId, canRestore, onClose, onRestored }: { endpointId: number; canRestore: boolean; onClose: () => void; onRestored: (e: Endpoint) => void }) {
  const { data } = useApi<any[]>(`/endpoints/${endpointId}/versions`);
  const [open, setOpen] = useState<number | null>(null);
  const { run } = useAction();
  return (
    <Modal title="Historique des versions" onClose={onClose} wide>
      {!data ? <Spinner /> : data.length === 0 ? <p className="muted">Aucune version publiée pour l’instant.</p> : (
        <ul className="versions">
          {data.map((v) => (
            <li key={v.id}>
              <div className="row between">
                <span><strong>Version {v.number}</strong> publiée le {fmtDate(v.createdAt)} par {v.author?.name ?? '—'}{v.summary ? ` : ${v.summary}` : ''}</span>
                <span className="row gap">
                  <button className="ghost sm" onClick={() => setOpen(open === v.number ? null : v.number)}>{open === v.number ? 'Masquer' : 'Voir'}</button>
                  {canRestore && <button className="ghost sm" onClick={async () => { if (!confirm(`Remplacer le brouillon actuel par la version ${v.number} ?`)) return; const r = await run(() => post<Endpoint>(`/endpoints/${endpointId}/versions/${v.number}/restore`), `Version ${v.number} restaurée en brouillon`); if (r) onRestored(r); }}>Restaurer</button>}
                </span>
              </div>
              {open === v.number && <pre className="snapshot">{JSON.stringify({ titre: v.snapshot.title, url: `${v.snapshot.method} ${v.snapshot.path}`, description: v.snapshot.description, parametres: v.snapshot.params?.map((p: any) => `${p.location} ${p.name}: ${p.type}${p.required ? ' (obligatoire)' : ''}`), exemples: v.snapshot.examples?.length }, null, 2)}</pre>}
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

function Comments({ endpointId }: { endpointId: number }) {
  const { data, reload } = useApi<any[]>(`/endpoints/${endpointId}/comments`);
  const [text, setText] = useState('');
  const { busy, run } = useAction();
  const open = data?.filter((c) => !c.resolved) ?? [];
  return (
    <div className="comments">
      <h2>Commentaires {open.length ? `(${open.length} ouverts)` : ''}</h2>
      {data?.map((c) => (
        <div key={c.id} className={`comment${c.resolved ? ' resolved' : ''}`}>
          <div className="row between small"><strong>{c.author.name}</strong><span className="muted">{timeAgo(c.createdAt)}</span></div>
          <p>{c.body}</p>
          <button className="ghost sm" onClick={async () => { await run(() => patch(`/comments/${c.id}`, { resolved: !c.resolved })); reload(); }}>{c.resolved ? 'Rouvrir' : 'Marquer comme traité'}</button>
        </div>
      ))}
      <form onSubmit={async (e) => { e.preventDefault(); if (await run(() => post(`/endpoints/${endpointId}/comments`, { body: text }))) { setText(''); reload(); } }}>
        <textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="Demander un complément au responsable…" aria-label="Nouveau commentaire" />
        <button className="ghost sm" disabled={busy || !text.trim()}>Commenter</button>
      </form>
    </div>
  );
}

/** Sections, guides et codes d'erreur d'un projet. */
function ProjectEditor({ tree, onChanged }: { tree: TreeProject[]; onChanged: () => void }) {
  const { id } = useParams();
  const { can } = useAuth();
  const p = tree.find((x) => x.id === Number(id));
  const guides = useApi<any[]>(`/projects/${id}/guides`);
  const errors = useApi<any[]>(`/projects/${id}/errors`);
  const { busy, run } = useAction();
  const [section, setSection] = useState('');
  const [guide, setGuide] = useState<any | null>(null);
  const [err, setErr] = useState({ code: '', message: '', explanation: '' });
  if (!p) return <main className="doc-main single"><Spinner /></main>;
  const move = async (i: number, dir: -1 | 1) => {
    const ids = p.sections.map((s) => s.id);
    const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    if (await run(() => post('/reorder', { sections: ids }))) onChanged();
  };
  return (
    <main className="doc-main single">
      <h1>{p.name} : sections, guides et erreurs</h1>
      <h2>Sections</h2>
      <ul className="plain-list">
        {p.sections.map((s, i) => (
          <li key={s.id} className="row between">
            <span>{s.name} <span className="muted small">{s.endpoints.length} endpoints</span></span>
            <span className="row gap">
              <button className="icon-btn" aria-label="Monter" onClick={() => move(i, -1)} disabled={i === 0}>↑</button>
              <button className="icon-btn" aria-label="Descendre" onClick={() => move(i, 1)} disabled={i === p.sections.length - 1}>↓</button>
              <button className="ghost sm" onClick={async () => { const n = prompt('Nouveau nom', s.name); if (n && (await run(() => patch(`/sections/${s.id}`, { name: n }), 'Section renommée'))) onChanged(); }}>Renommer</button>
              {can('ADMIN', 'LEAD') && <button className="ghost sm danger" onClick={async () => { if (confirm(`Supprimer la section ${s.name} ?`) && (await run(() => del(`/sections/${s.id}`), 'Section supprimée'))) onChanged(); }}>Supprimer</button>}
            </span>
          </li>
        ))}
      </ul>
      <form className="row gap" onSubmit={async (e) => { e.preventDefault(); if (await run(() => post(`/projects/${p.id}/sections`, { name: section }), 'Section ajoutée')) { setSection(''); onChanged(); } }}>
        <input value={section} onChange={(e) => setSection(e.target.value)} placeholder="Nom de la nouvelle section" aria-label="Nouvelle section" />
        <button className="ghost" disabled={busy || !section.trim()}>Ajouter la section</button>
      </form>

      <h2>Guides</h2>
      <ul className="plain-list">
        {guides.data?.map((g) => (
          <li key={g.id} className="row between"><span>{g.title} <span className="muted small">modifié {timeAgo(g.updatedAt)}</span></span><button className="ghost sm" onClick={() => setGuide(g)}>Modifier</button></li>
        ))}
      </ul>
      <button className="ghost" onClick={() => setGuide({ title: '', content: '' })}>+ Nouveau guide</button>

      <h2>Codes d’erreur du projet</h2>
      <div className="table-wrap"><table className="params">
        <thead><tr><th>Code</th><th>Message</th><th>Explication</th><th /></tr></thead>
        <tbody>
          {errors.data?.map((x) => (
            <tr key={x.id}><td><code>{x.code}</code></td><td>{x.message}</td><td>{x.explanation}</td><td><button className="icon-btn" aria-label="Supprimer" onClick={async () => { if (await run(() => del(`/errors/${x.id}`))) errors.reload(); }}>✕</button></td></tr>
          ))}
        </tbody>
      </table></div>
      <form className="grid-err" onSubmit={async (e) => { e.preventDefault(); if (await run(() => post(`/projects/${p.id}/errors`, err), 'Code ajouté')) { setErr({ code: '', message: '', explanation: '' }); errors.reload(); } }}>
        <input required className="mono" placeholder="INSUFFICIENT_BALANCE" value={err.code} onChange={(e) => setErr({ ...err, code: e.target.value })} aria-label="Code" />
        <input required placeholder="Message" value={err.message} onChange={(e) => setErr({ ...err, message: e.target.value })} aria-label="Message" />
        <input placeholder="Explication (facultatif)" value={err.explanation} onChange={(e) => setErr({ ...err, explanation: e.target.value })} aria-label="Explication" />
        <button className="ghost" disabled={busy}>Ajouter</button>
      </form>

      {guide && <GuideModal guide={guide} projectId={p.id} onClose={() => setGuide(null)} onSaved={() => { setGuide(null); guides.reload(); onChanged(); }} />}
    </main>
  );
}

function GuideModal({ guide, projectId, onClose, onSaved }: { guide: any; projectId: number; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState(guide.title);
  const [content, setContent] = useState(guide.content);
  const [preview, setPreview] = useState(false);
  const { busy, run } = useAction();
  const { can } = useAuth();
  return (
    <Modal title={guide.id ? 'Modifier le guide' : 'Nouveau guide'} onClose={onClose} wide>
      <label>Titre<input value={title} onChange={(e) => setTitle(e.target.value)} /></label>
      <span className="label-row">Contenu (Markdown) <button type="button" className="ghost sm" onClick={() => setPreview((p) => !p)}>{preview ? 'Modifier' : 'Aperçu'}</button></span>
      {preview ? <div className="preview tall"><Markdown text={content} /></div> : <textarea rows={16} className="mono" value={content} onChange={(e) => setContent(e.target.value)} aria-label="Contenu" />}
      <div className="row gap between">
        {guide.id && can('ADMIN', 'LEAD', 'DOC') ? <button className="ghost danger" onClick={async () => { if (confirm('Supprimer ce guide ?') && (await run(() => del(`/guides/${guide.id}`), 'Guide supprimé'))) onSaved(); }}>Supprimer</button> : <span />}
        <span className="row gap">
          <button className="ghost" onClick={onClose}>Annuler</button>
          <button className="primary" disabled={busy || !title.trim()} onClick={async () => { if (await run(() => (guide.id ? patch(`/guides/${guide.id}`, { title, content }) : post(`/projects/${projectId}/guides`, { title, content })), 'Guide enregistré')) onSaved(); }}>Enregistrer</button>
        </span>
      </div>
    </Modal>
  );
}

