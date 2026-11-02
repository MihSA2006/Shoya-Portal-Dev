import { useEffect, useMemo, useState } from 'react';
import { Link, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { get } from '../lib/api';
import { useAuth } from '../lib/auth';
import { fmtDate, useApi, useDebounced } from '../lib/hooks';
import { generate, LANG_LABEL, type Lang } from '../lib/codegen';
import type { Endpoint, TreeProject } from '../lib/types';
import { Sidebar } from '../components/Sidebar';
import { ParamsTable } from '../components/params';
import { CodeBlock, Empty, Markdown, MethodBadge, Modal, ReviewBadge, Spinner, StatusBadge, TaskBadge } from '../components/ui';

const ENV_LABEL: Record<string, string> = { local: 'Local', staging: 'Staging', production: 'Production' };

export default function Docs() {
  const { data: tree, error } = useApi<TreeProject[]>('/docs/tree');
  const [search, setSearch] = useState(false);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearch(true); }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);
  if (error) return <main className="page"><p className="err">{error}</p></main>;
  if (!tree) return <div className="center-page"><Spinner /></div>;
  return (
    <div className="docs">
      <Sidebar tree={tree} base="/docs" onSearch={() => setSearch(true)} extra={<Link to="/docs/changelog" className="nav-link changelog-link">Journal des changements</Link>} />
      <Routes>
        <Route index element={<DocsHome tree={tree} />} />
        <Route path="p/:id" element={<ProjectHome tree={tree} />} />
        <Route path="e/:id" element={<EndpointView tree={tree} />} />
        <Route path="g/:id" element={<GuideView />} />
        <Route path="changelog" element={<Changelog tree={tree} />} />
      </Routes>
      {search && <SearchModal onClose={() => setSearch(false)} />}
    </div>
  );
}

function DocsHome({ tree }: { tree: TreeProject[] }) {
  const total = tree.reduce((n, p) => n + p.sections.reduce((m, s) => m + s.endpoints.length, 0), 0);
  return (
    <main className="doc-main single">
      <h1>Documentation des API Shoya</h1>
      <p className="lead">{tree.length} projet{tree.length > 1 ? 's' : ''}, {total} endpoint{total > 1 ? 's' : ''} documentés pendant leur développement. Choisissez un projet ou cherchez un endpoint avec <kbd>Ctrl K</kbd>.</p>
      <div className="project-grid">
        {tree.map((p) => {
          const eps = p.sections.flatMap((s) => s.endpoints);
          const documented = eps.filter((e) => e.status === 'DOCUMENTED').length;
          return (
            <Link key={p.id} to={`/docs/p/${p.id}`} className="project-card">
              <span className="pkey">{p.key}</span>
              <strong>{p.name}</strong>
              {p.description && <span className="muted small">{p.description}</span>}
              <span className="small">{eps.length} endpoints, dont {documented} documentés</span>
            </Link>
          );
        })}
      </div>
      {tree.length === 0 && <Empty title="Aucun projet visible">L’admin crée les projets depuis Administration.</Empty>}
    </main>
  );
}

function ProjectHome({ tree }: { tree: TreeProject[] }) {
  const { id } = useParams();
  const { data: p } = useApi<any>(`/docs/projects/${id}`);
  const t = tree.find((x) => x.id === Number(id));
  if (!p || !t) return <main className="doc-main single"><Spinner /></main>;
  return (
    <main className="doc-main single">
      <p className="crumbs">{p.key}</p>
      <h1>{p.name}</h1>
      {p.description && <p className="lead">{p.description}</p>}
      {p.baseUrls && Object.keys(p.baseUrls).length > 0 && (
        <>
          <h2>Adresses de l’API</h2>
          <div className="table-wrap"><table className="params"><tbody>
            {Object.entries(p.baseUrls as Record<string, string>).map(([k, v]) => <tr key={k}><td>{ENV_LABEL[k] ?? k}</td><td><code>{v}</code></td></tr>)}
          </tbody></table></div>
        </>
      )}
      {t.guides.length > 0 && (
        <>
          <h2>Guides</h2>
          <ul className="link-list">{t.guides.map((g) => <li key={g.id}><Link to={`/docs/g/${g.id}`}>{g.title}</Link></li>)}</ul>
        </>
      )}
      <h2>Endpoints</h2>
      {t.sections.map((s) => (
        <section key={s.id} className="ep-section">
          <h3>{s.name}</h3>
          {s.endpoints.length === 0 && <p className="muted small">Aucun endpoint dans cette section.</p>}
          {s.endpoints.map((e) => (
            <Link key={e.id} to={`/docs/e/${e.id}`} className="ep-row">
              <MethodBadge method={e.method} /><code className="path">{e.path}</code><span className="ep-title">{e.title}</span><StatusBadge status={e.status} />
            </Link>
          ))}
        </section>
      ))}
      {p.errorCodes.length > 0 && (
        <>
          <h2>Codes d’erreur communs</h2>
          <ErrorTable rows={p.errorCodes} />
        </>
      )}
    </main>
  );
}

function ErrorTable({ rows }: { rows: { code: string; message: string; explanation: string | null }[] }) {
  return (
    <div className="table-wrap"><table className="params">
      <thead><tr><th>Code</th><th>Message</th><th>Explication</th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r.code}><td><code>{r.code}</code></td><td>{r.message}</td><td>{r.explanation}</td></tr>)}</tbody>
    </table></div>
  );
}

export function EndpointView({ tree }: { tree: TreeProject[] }) {
  const { id } = useParams();
  const { me } = useAuth();
  const { data: e, error } = useApi<Endpoint>(`/docs/endpoints/${id}`);
  const project = tree.find((p) => p.sections.some((s) => s.endpoints.some((x) => x.id === Number(id))));
  const envs = Object.entries(project?.baseUrls ?? {});
  const [env, setEnv] = useState<string>('');
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('lang') as Lang) || 'curl');
  const [resp, setResp] = useState(0);
  useEffect(() => { setResp(0); }, [id]);
  useEffect(() => { try { localStorage.setItem('lang', lang); } catch { /* ignoré */ } }, [lang]);
  useEffect(() => { if (envs.length && !envs.some(([k]) => k === env)) setEnv(envs.find(([k]) => k === 'staging')?.[0] ?? envs[0][0]); }, [envs, env]);
  const base = envs.find(([k]) => k === env)?.[1] ?? '';
  const code = useMemo(() => (e ? generate(lang, e, base) : ''), [e, lang, base]);

  if (error) return <main className="doc-main single"><p className="err">{error}</p></main>;
  if (!e || String(e.id) !== id) return <main className="doc-main single"><Spinner /></main>;
  const responses = e.examples.filter((x) => x.kind !== 'REQUEST');
  const request = e.examples.find((x) => x.kind === 'REQUEST');
  const team = me?.role !== 'READER';

  return (
    <>
      <main className="doc-main">
        <p className="crumbs">{e.section.project.name} › {e.section.name}</p>
        <h1>{e.title}</h1>
        <div className="endpoint-line">
          <MethodBadge method={e.method} />
          <code className="path">{e.path}</code>
          <CopyInline text={`${base}${e.path}`} />
        </div>
        <div className="badges">
          <StatusBadge status={e.status} />
          {team && <ReviewBadge state={e.reviewState} />}
          {e.version !== 'v1' && <span className="tag">{e.version}</span>}
          {team && e.completeness < 100 && <span className="tag warn">Fiche à {e.completeness} %</span>}
          {team && <Link className="tag link" to={`/saisie/e/${e.id}`}>Modifier la fiche</Link>}
        </div>
        {team && e.reviewState !== 'PUBLISHED' && e.publishedVersion && <p className="note">Brouillon en cours : la version publiée n°{e.publishedVersion} est consultable dans l’historique.</p>}
        <Markdown text={e.description} />
        {!e.description && <p className="muted">Description à rédiger.</p>}
        {e.authRequired && (<><h2>Authentification</h2><p>{e.authRequired}</p></>)}
        {e.params.some((p) => p.location !== 'RESPONSE') && <h2>Requête</h2>}
        <ParamsTable params={e.params} only={['HEADER', 'PATH', 'QUERY', 'BODY']} />
        {e.params.some((p) => p.location === 'RESPONSE') && <h2>Réponse</h2>}
        <ParamsTable params={e.params} only={['RESPONSE']} />
        {e.errorCodes.length > 0 && (<><h2>Codes d’erreur</h2><ErrorTable rows={e.errorCodes} /></>)}
        {e.notes && (<><h2>Notes</h2><Markdown text={e.notes} /></>)}
        <footer className="ep-foot">
          <span>Responsable : {e.owner?.name ?? 'non attribué'}</span>
          <span>Mise à jour le {fmtDate(e.updatedAt)}</span>
          {e.tasks.map(({ task }) => (
            <span key={task.id} className="task-ref">
              {task.code} <TaskBadge status={task.status} />
              {task.prUrl && <a href={task.prUrl} target="_blank" rel="noreferrer">PR #{task.prNumber}</a>}
            </span>
          ))}
        </footer>
      </main>
      <aside className="code-panel" aria-label="Exemples de code">
        <div className="panel-sticky">
          {envs.length > 0 && (
            <div className="env-switch" role="radiogroup" aria-label="Environnement">
              {envs.map(([k]) => <button key={k} role="radio" aria-checked={env === k} className={env === k ? 'on' : ''} onClick={() => setEnv(k)}>{ENV_LABEL[k] ?? k}</button>)}
            </div>
          )}
          <CodeBlock
            title={<span className="lang-tabs">{(Object.keys(LANG_LABEL) as Lang[]).map((l) => <button key={l} className={l === lang ? 'on' : ''} onClick={() => setLang(l)}>{LANG_LABEL[l]}</button>)}</span>}
            code={code}
          />
          {request && e.method === 'GET' && <p className="panel-note">Paramètres d’exemple : {request.body.replace(/\s+/g, ' ')}</p>}
          {responses.length > 0 ? (
            <CodeBlock
              json
              title={
                <span className="lang-tabs">
                  {responses.map((r, i) => (
                    <button key={i} className={`${i === resp ? 'on' : ''} ${r.kind === 'RESPONSE_ERROR' ? 'is-err' : 'is-ok'}`} onClick={() => setResp(i)}>
                      {r.httpStatus ?? (r.kind === 'RESPONSE_ERROR' ? 'Erreur' : 'Succès')}{r.title ? ` ${r.title}` : ''}
                    </button>
                  ))}
                </span>
              }
              code={responses[Math.min(resp, responses.length - 1)].body}
            />
          ) : <p className="panel-note">Aucun exemple de réponse pour l’instant.</p>}
        </div>
      </aside>
    </>
  );
}

function CopyInline({ text }: { text: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button className="ghost sm" onClick={async () => { try { await navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1200); } catch { /* ignoré */ } }}>
      {ok ? 'Copié' : 'Copier l’URL'}
    </button>
  );
}

function GuideView() {
  const { id } = useParams();
  const { data: g } = useApi<any>(`/docs/guides/${id}`);
  if (!g) return <main className="doc-main single"><Spinner /></main>;
  return (
    <main className="doc-main single">
      <p className="crumbs">{g.project.name} › Guides</p>
      <Markdown text={g.content.trim().startsWith('# ') ? g.content : `# ${g.title}\n\n${g.content}`} />
      <p className="muted small">Mis à jour le {fmtDate(g.updatedAt)}</p>
    </main>
  );
}

function Changelog({ tree }: { tree: TreeProject[] }) {
  const [projectId, setProjectId] = useState('');
  const { data } = useApi<any[]>(`/docs/changelog${projectId ? `?projectId=${projectId}` : ''}`);
  return (
    <main className="doc-main single">
      <h1>Journal des changements</h1>
      <p className="lead">Chaque publication de fiche ajoute une ligne ici.</p>
      <label className="inline">Projet
        <select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
          <option value="">Tous les projets</option>
          {tree.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
      {!data ? <Spinner /> : data.length === 0 ? <Empty title="Aucune publication pour l’instant" /> : (
        <div className="table-wrap"><table className="params">
          <thead><tr><th>Date</th><th>Endpoint</th><th>Version</th><th>Changement</th><th>Par</th></tr></thead>
          <tbody>{data.map((r) => (
            <tr key={r.id}>
              <td className="nowrap">{fmtDate(r.createdAt)}</td>
              <td><Link to={`/docs/e/${r.endpoint.id}`}><MethodBadge method={r.endpoint.method} small /> {r.endpoint.title}</Link><div className="muted small">{r.endpoint.section.project.name}</div></td>
              <td>n°{r.number}</td>
              <td>{r.summary ?? (r.number === 1 ? 'Première publication' : 'Mise à jour')}</td>
              <td>{r.author ?? '—'}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </main>
  );
}

function SearchModal({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState('');
  const dq = useDebounced(q, 200);
  const [res, setRes] = useState<{ endpoints: any[]; guides: any[] } | null>(null);
  const [sel, setSel] = useState(0);
  const nav = useNavigate();
  useEffect(() => {
    if (dq.trim().length < 2) { setRes(null); return; }
    get(`/docs/search?q=${encodeURIComponent(dq)}`).then((r) => { setRes(r); setSel(0); }).catch(() => setRes(null));
  }, [dq]);
  const items = [...(res?.endpoints.map((e) => ({ to: `/docs/e/${e.id}`, e })) ?? []), ...(res?.guides.map((g) => ({ to: `/docs/g/${g.id}`, g })) ?? [])];
  const go = (to: string) => { nav(to); onClose(); };
  return (
    <Modal title="Rechercher" onClose={onClose}>
      <input
        className="search-input"
        placeholder="Titre, URL ou nom de paramètre (ex. withdraw, amount)"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(s + 1, items.length - 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
          if (e.key === 'Enter' && items[sel]) go(items[sel].to);
        }}
      />
      <ul className="search-results" role="listbox">
        {items.map((it, i) => (
          <li key={it.to} role="option" aria-selected={i === sel} className={i === sel ? 'sel' : ''} onMouseEnter={() => setSel(i)} onClick={() => go(it.to)}>
            {'e' in it && it.e ? (
              <>
                <MethodBadge method={it.e.method} small /> <strong>{it.e.title}</strong> <code className="small">{it.e.path}</code>
                <div className="muted small">{it.e.section.project.name} › {it.e.section.name}{it.e.params.length ? `, paramètre ${it.e.params.map((p: any) => p.name).join(', ')}` : ''}</div>
              </>
            ) : (
              <><strong>{(it as any).g.title}</strong><div className="muted small">Guide du projet {(it as any).g.project.name}</div></>
            )}
          </li>
        ))}
        {res && items.length === 0 && <li className="muted">Aucun résultat pour « {dq} ».</li>}
      </ul>
    </Modal>
  );
}
