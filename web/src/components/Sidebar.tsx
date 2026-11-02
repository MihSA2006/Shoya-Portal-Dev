import { useEffect, useState } from 'react';
import { NavLink, useParams } from 'react-router-dom';
import type { TreeProject } from '../lib/types';
import { MethodBadge } from './ui';

/** Menu de gauche : Projet › Section › Endpoint, repliable. */
export function Sidebar({ tree, base, edit, onSearch, extra }: { tree: TreeProject[]; base: string; edit?: boolean; onSearch?: () => void; extra?: JSX.Element }) {
  const params = useParams();
  const current = Number(params['*']?.match(/e\/(\d+)/)?.[1]);
  const [open, setOpen] = useState<Record<string, boolean>>(() => {
    try { return JSON.parse(localStorage.getItem(`nav-${base}`) ?? '{}'); } catch { return {}; }
  });
  useEffect(() => {
    // Ouvre automatiquement le projet et la section de l'endpoint affiché
    if (!current) return;
    for (const p of tree) for (const s of p.sections) if (s.endpoints.some((e) => e.id === current)) setOpen((o) => ({ ...o, [`p${p.id}`]: true, [`s${s.id}`]: true }));
  }, [current, tree]);
  useEffect(() => { try { localStorage.setItem(`nav-${base}`, JSON.stringify(open)); } catch { /* ignoré */ } }, [open, base]);
  const toggle = (k: string) => setOpen((o) => ({ ...o, [k]: !o[k] }));

  return (
    <aside className="sidebar" aria-label="Arborescence de la documentation">
      {onSearch && (
        <button className="search-btn" onClick={onSearch}>
          <span>Rechercher</span><kbd>Ctrl K</kbd>
        </button>
      )}
      {extra}
      {tree.length === 0 && <p className="muted small pad">Aucun projet pour l’instant.</p>}
      {tree.map((p) => (
        <div key={p.id} className="nav-project">
          <button className={`nav-toggle project${open[`p${p.id}`] ? ' open' : ''}`} onClick={() => toggle(`p${p.id}`)} aria-expanded={!!open[`p${p.id}`]}>
            <span className="caret" aria-hidden>›</span>{p.name}
          </button>
          {open[`p${p.id}`] && (
            <div className="nav-children">
              <NavLink end to={`${base}/p/${p.id}`} className="nav-link">{edit ? 'Sections, guides et erreurs' : 'Présentation'}</NavLink>
              {!edit && p.guides.map((g) => <NavLink key={g.id} to={`${base}/g/${g.id}`} className="nav-link">{g.title}</NavLink>)}
              {p.sections.map((s) => (
                <div key={s.id}>
                  <button className={`nav-toggle section${open[`s${s.id}`] ? ' open' : ''}`} onClick={() => toggle(`s${s.id}`)} aria-expanded={!!open[`s${s.id}`]}>
                    <span className="caret" aria-hidden>›</span>{s.name}<span className="count">{s.endpoints.length}</span>
                  </button>
                  {open[`s${s.id}`] && s.endpoints.map((e) => (
                    <NavLink key={e.id} to={`${base}/e/${e.id}`} className="nav-link endpoint" title={`${e.method} ${e.path}`}>
                      <MethodBadge method={e.method} small />
                      <span className="nav-title">{e.title}</span>
                      {edit && <span className={`dot d-${e.status.toLowerCase()}`} title={e.status} />}
                    </NavLink>
                  ))}
                  {open[`s${s.id}`] && s.endpoints.length === 0 && <p className="muted small nav-empty">Aucun endpoint</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </aside>
  );
}
