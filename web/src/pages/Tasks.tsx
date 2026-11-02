import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { del, patch, post } from '../lib/api';
import { useAuth } from '../lib/auth';
import { fmtDate, timeAgo, useApi } from '../lib/hooks';
import type { TaskStatus } from '../lib/types';
import { TASK_LABEL } from '../lib/types';
import { Empty, MethodBadge, Modal, Spinner, StatusBadge, TaskBadge, useAction } from '../components/ui';

const COLUMNS: TaskStatus[] = ['TODO', 'IN_DEV', 'IN_TEST', 'MERGED', 'DONE'];
const COLUMN_HINT: Record<TaskStatus, string> = {
  TODO: 'Pas encore de branche',
  IN_DEV: 'Branche créée',
  IN_TEST: 'Pull Request ouverte',
  MERGED: 'En attente de production ou de doc',
  DONE: 'En production et documentée',
};

export default function Tasks() {
  const { can, me } = useAuth();
  const cycles = useApi<any[]>('/cycles');
  const projects = useApi<any[]>('/projects');
  const users = useApi<any[]>('/users');
  const [cycleId, setCycleId] = useState<string>('current');
  const [projectId, setProjectId] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const current = useApi<any>('/cycles/current');
  const effectiveCycle = cycleId === 'current' ? current.data?.id ?? '' : cycleId;
  const q = new URLSearchParams({ ...(effectiveCycle ? { cycleId: String(effectiveCycle) } : {}), ...(projectId ? { projectId } : {}), ...(assigneeId ? { assigneeId } : {}) });
  const tasks = useApi<any[]>(cycleId === 'current' && current.loading ? null : `/tasks?${q}`);
  const [modal, setModal] = useState<'task' | 'cycle' | 'import' | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const manage = can('ADMIN', 'LEAD');

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Tâches du cycle</h1>
          <p className="muted">Les colonnes bougent seules avec GitHub : personne n’a besoin de mettre à jour un statut.</p>
        </div>
        {manage && (
          <div className="row gap">
            <button className="primary" onClick={() => setModal('task')}>+ Nouvelle tâche</button>
            <button className="ghost" onClick={() => setModal('cycle')}>Ouvrir un cycle</button>
            {can('ADMIN') && <button className="ghost" onClick={() => setModal('import')}>Importer depuis Notion</button>}
          </div>
        )}
      </div>
      <div className="filters">
        <label>Cycle<select value={cycleId} onChange={(e) => setCycleId(e.target.value)}>
          <option value="current">Cycle en cours{current.data ? ` (n°${current.data.number})` : ''}</option>
          <option value="">Tous les cycles</option>
          {cycles.data?.map((c) => <option key={c.id} value={c.id}>Cycle {c.number} ({fmtDate(c.startDate)} → {fmtDate(c.endDate)})</option>)}
        </select></label>
        <label>Projet<select value={projectId} onChange={(e) => setProjectId(e.target.value)}><option value="">Tous</option>{projects.data?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label>Personne<select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}><option value="">Toute l’équipe</option><option value={me!.id}>Moi</option>{users.data?.filter((u) => u.id !== me!.id && u.active).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>
      </div>
      {current.data?.goal && cycleId === 'current' && <p className="note">Objectif du cycle {current.data.number} : {current.data.goal}</p>}
      {!tasks.data ? <Spinner /> : tasks.data.length === 0 ? (
        <Empty title="Aucune tâche ici">{manage ? 'Créez la première tâche du cycle ; son code servira de préfixe aux branches.' : 'Le lead n’a pas encore créé de tâche pour ce cycle.'}</Empty>
      ) : (
        <div className="board">
          {COLUMNS.map((col) => {
            const list = tasks.data!.filter((t) => t.status === col);
            return (
              <section key={col} className={`column c-${col.toLowerCase()}`} aria-label={TASK_LABEL[col]}>
                <header><h2>{TASK_LABEL[col]} <span className="count">{list.length}</span></h2><p className="muted small">{COLUMN_HINT[col]}</p></header>
                {list.map((t) => (
                  <button key={t.id} className="task-card" onClick={() => setOpen(t.code)}>
                    <span className="row between"><span className="tcode">{t.code}</span>{t.prNumber && <span className="muted small">PR #{t.prNumber}</span>}</span>
                    <span className="ttitle">{t.title}</span>
                    <span className="row between small muted"><span>{t.assignee?.name ?? 'Non attribuée'}</span><span>{timeAgo(t.lastActivity ?? t.updatedAt)}</span></span>
                    {t.endpoints.length > 0 && (
                      <span className="tendpoints">{t.endpoints.map(({ endpoint: e }: any) => <span key={e.id} className={`dot d-${e.status.toLowerCase()}`} title={`${e.method} ${e.path}`} />)}<span className="small muted">{t.endpoints.length} endpoint{t.endpoints.length > 1 ? 's' : ''}</span></span>
                    )}
                  </button>
                ))}
              </section>
            );
          })}
        </div>
      )}
      {modal === 'task' && <TaskModal projects={projects.data ?? []} users={users.data ?? []} cycles={cycles.data ?? []} defaultCycle={current.data?.id} onClose={() => setModal(null)} onDone={() => { setModal(null); tasks.reload(); }} />}
      {modal === 'cycle' && <CycleModal onClose={() => setModal(null)} onDone={() => { setModal(null); cycles.reload(); current.reload(); }} />}
      {modal === 'import' && <ImportModal projects={projects.data ?? []} cycles={cycles.data ?? []} onClose={() => setModal(null)} onDone={() => { setModal(null); tasks.reload(); }} />}
      {open && <TaskDetail code={open} users={users.data ?? []} cycles={cycles.data ?? []} manage={manage} onClose={() => setOpen(null)} onChanged={tasks.reload} />}
    </main>
  );
}

function TaskModal({ projects, users, cycles, defaultCycle, onClose, onDone }: { projects: any[]; users: any[]; cycles: any[]; defaultCycle?: number; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ projectId: projects[0]?.id ?? '', title: '', description: '', assigneeId: '', cycleId: defaultCycle ?? '' });
  const { busy, run } = useAction();
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const r = await run(() => post('/tasks', f));
    if (r) { alert(`Tâche ${(r as any).code} créée. Branche à utiliser : ${(r as any).code}-description-courte`); onDone(); }
  };
  return (
    <Modal title="Nouvelle tâche" onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <label>Projet<select value={f.projectId} onChange={(e) => setF({ ...f, projectId: Number(e.target.value) })}>{projects.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.key})</option>)}</select></label>
        <label>Titre<input required value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Retraits Mobile Money" /></label>
        <label>Description<textarea rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
        <div className="grid2">
          <label>Assignée à<select value={f.assigneeId} onChange={(e) => setF({ ...f, assigneeId: e.target.value })}><option value="">Personne</option>{users.filter((u) => u.active && ['DEV', 'LEAD'].includes(u.role)).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>
          <label>Cycle<select value={f.cycleId} onChange={(e) => setF({ ...f, cycleId: e.target.value })}><option value="">Hors cycle</option>{cycles.map((c) => <option key={c.id} value={c.id}>Cycle {c.number}</option>)}</select></label>
        </div>
        <button className="primary" disabled={busy}>Créer la tâche</button>
      </form>
    </Modal>
  );
}

function CycleModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const today = new Date().toISOString().slice(0, 10);
  const [f, setF] = useState({ startDate: today, endDate: new Date(Date.now() + 41 * 86400000).toISOString().slice(0, 10), goal: '' });
  const { busy, run } = useAction();
  return (
    <Modal title="Ouvrir un cycle de 6 semaines" onClose={onClose}>
      <form className="form" onSubmit={async (e) => { e.preventDefault(); if (await run(() => post('/cycles', f), 'Cycle ouvert')) onDone(); }}>
        <div className="grid2">
          <label>Début<input type="date" required value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value, endDate: new Date(new Date(e.target.value).getTime() + 41 * 86400000).toISOString().slice(0, 10) })} /></label>
          <label>Fin<input type="date" required value={f.endDate} onChange={(e) => setF({ ...f, endDate: e.target.value })} /></label>
        </div>
        <label>Objectif du cycle<textarea rows={2} value={f.goal} onChange={(e) => setF({ ...f, goal: e.target.value })} placeholder="Wallet : retraits et historique" /></label>
        <button className="primary" disabled={busy}>Ouvrir le cycle</button>
      </form>
    </Modal>
  );
}

function ImportModal({ projects, cycles, onClose, onDone }: { projects: any[]; cycles: any[]; onClose: () => void; onDone: () => void }) {
  const [projectId, setProjectId] = useState(projects[0]?.id ?? '');
  const [cycleId, setCycleId] = useState('');
  const [csv, setCsv] = useState('');
  const [name, setName] = useState('');
  const { busy, run } = useAction();
  return (
    <Modal title="Importer les tâches depuis Notion" onClose={onClose}>
      <ol className="steps small">
        <li>Dans Notion, ouvrez la base des tâches dev, puis ⋯ → Exporter → Markdown &amp; CSV.</li>
        <li>Décompressez le fichier et choisissez le .csv ci-dessous.</li>
      </ol>
      <div className="form">
        <label>Projet de destination<select value={projectId} onChange={(e) => setProjectId(Number(e.target.value))}>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label>Cycle<select value={cycleId} onChange={(e) => setCycleId(e.target.value)}><option value="">Hors cycle</option>{cycles.map((c) => <option key={c.id} value={c.id}>Cycle {c.number}</option>)}</select></label>
        <label>Fichier CSV<input type="file" accept=".csv,text/csv" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { setName(f.name); setCsv(await f.text()); } }} /></label>
        {name && <p className="small muted">{name} : {csv.split('\n').length - 1} lignes. Les tâches terminées sont ignorées.</p>}
        <button className="primary" disabled={busy || !csv} onClick={async () => { const r: any = await run(() => post('/tasks/import', { projectId, cycleId: cycleId || undefined, csv })); if (r) { alert(`${r.created} tâches importées, ${r.skipped} terminées ignorées.`); onDone(); } }}>Importer</button>
      </div>
    </Modal>
  );
}

function TaskDetail({ code, users, cycles, manage, onClose, onChanged }: { code: string; users: any[]; cycles: any[]; manage: boolean; onClose: () => void; onChanged: () => void }) {
  const { data: t, setData } = useApi<any>(`/tasks/${code}`);
  const { run } = useAction();
  const upd = async (body: Record<string, unknown>, msg?: string) => {
    const r = await run(() => patch(`/tasks/${code}`, body), msg);
    if (r) { setData({ ...t, ...(r as any) }); onChanged(); }
  };
  return (
    <Modal title={code} onClose={onClose} wide>
      {!t ? <Spinner /> : (
        <div className="stack">
          <div className="row between"><h3 className="nomargin">{t.title}</h3><TaskBadge status={t.status} /></div>
          {t.description && <p>{t.description}</p>}
          <dl className="facts">
            <dt>Projet</dt><dd>{t.project.name}</dd>
            <dt>Branche attendue</dt><dd><code>{t.branch ?? `${t.code}-description-courte`}</code></dd>
            <dt>Pull Request</dt><dd>{t.prUrl ? <a href={t.prUrl} target="_blank" rel="noreferrer">#{t.prNumber}</a> : '—'}</dd>
            <dt>Dernière activité GitHub</dt><dd>{timeAgo(t.lastActivity)}</dd>
          </dl>
          {manage && (
            <div className="grid3">
              <label>Assignée à<select value={t.assignee?.id ?? ''} onChange={(e) => upd({ assigneeId: e.target.value || null }, 'Tâche réassignée')}><option value="">Personne</option>{users.filter((u) => u.active).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>
              <label>Cycle<select value={t.cycle?.id ?? ''} onChange={(e) => upd({ cycleId: e.target.value || null })}><option value="">Hors cycle</option>{cycles.map((c) => <option key={c.id} value={c.id}>Cycle {c.number}</option>)}</select></label>
              <label>Forcer le statut<select value={t.status} onChange={(e) => upd({ status: e.target.value }, 'Statut forcé')}>{COLUMNS.map((s) => <option key={s} value={s}>{TASK_LABEL[s]}</option>)}</select></label>
            </div>
          )}
          <h3>Endpoints liés</h3>
          {t.endpoints.length === 0 ? <p className="muted small">Aucun. Liez un endpoint depuis sa fiche dans Saisie.</p> : (
            <ul className="plain-list">{t.endpoints.map(({ endpoint: e }: any) => (
              <li key={e.id} className="row between"><Link to={`/saisie/e/${e.id}`}><MethodBadge method={e.method} small /> {e.title}</Link><span className="row gap"><StatusBadge status={e.status} /><span className="small muted">{e.completeness} %</span></span></li>
            ))}</ul>
          )}
          <h3>Historique GitHub</h3>
          {t.events.length === 0 ? <p className="muted small">Aucun événement reçu pour l’instant.</p> : (
            <ul className="timeline">{t.events.map((ev: any) => <li key={ev.id}><span className="muted small">{fmtDate(ev.createdAt)} {new Date(ev.createdAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span> {ev.type.replace('pull_request.', 'PR ')} {ev.branch && <code>{ev.branch}</code>} {ev.actor && <span className="muted">par {ev.actor}</span>}</li>)}</ul>
          )}
          {manage && <button className="ghost danger sm" onClick={async () => { if (confirm(`Supprimer ${code} ?`) && (await run(() => del(`/tasks/${code}`), 'Tâche supprimée'))) { onChanged(); onClose(); } }}>Supprimer la tâche</button>}
        </div>
      )}
    </Modal>
  );
}
