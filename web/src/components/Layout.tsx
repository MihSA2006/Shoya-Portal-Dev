import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { ROLE_LABEL } from '../lib/types';

export function Logo() {
  return (
    <span className="logo" aria-label="Shoya">
      <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden>
        <rect width="32" height="32" rx="7" fill="var(--ink)" />
        <rect x="7" y="8" width="18" height="4" rx="2" fill="var(--malachite-bright)" />
        <rect x="7" y="14" width="13" height="4" rx="2" fill="var(--malachite-bright)" opacity=".75" />
        <rect x="7" y="20" width="8" height="4" rx="2" fill="var(--malachite-bright)" opacity=".5" />
      </svg>
      <span className="logo-text">Shoya <b>Dev</b></span>
    </span>
  );
}

export function useTheme() {
  const [theme, setTheme] = useState<string>(() => { try { return localStorage.getItem('theme') ?? 'auto'; } catch { return 'auto'; } });
  useEffect(() => {
    if (theme === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', theme);
    try { localStorage.setItem('theme', theme); } catch { /* ignoré */ }
  }, [theme]);
  return [theme, setTheme] as const;
}

export default function Layout() {
  const { me, can, logout } = useAuth();
  const [theme, setTheme] = useTheme();
  const [menu, setMenu] = useState(false);
  const loc = useLocation();
  useEffect(() => setMenu(false), [loc.pathname]);
  const links = [
    { to: '/docs', label: 'Documentation', show: true },
    { to: '/saisie', label: 'Saisie', show: can('ADMIN', 'LEAD', 'DEV', 'DOC') },
    { to: '/taches', label: 'Tâches', show: can('ADMIN', 'LEAD', 'DEV', 'DOC') },
    { to: '/tableau-de-bord', label: 'Tableau de bord', show: can('ADMIN', 'LEAD', 'DOC') },
    { to: '/absences', label: 'Absences', show: can('ADMIN', 'LEAD', 'DEV', 'DOC') },
    { to: '/admin', label: 'Administration', show: can('ADMIN') },
  ].filter((l) => l.show);
  return (
    <div className="shell">
      <header className="topbar">
        <NavLink to="/docs" className="brand"><Logo /></NavLink>
        <button className="icon-btn burger" aria-label="Menu" aria-expanded={menu} onClick={() => setMenu((m) => !m)}>☰</button>
        <nav className={`mainnav${menu ? ' open' : ''}`} aria-label="Navigation principale">
          {links.map((l) => <NavLink key={l.to} to={l.to}>{l.label}</NavLink>)}
        </nav>
        <div className="userbox">
          <button className="icon-btn" title={theme === 'auto' ? 'Thème : automatique' : theme === 'dark' ? 'Thème : sombre' : 'Thème : clair'} aria-label="Changer de thème" onClick={() => setTheme(theme === 'dark' ? 'light' : theme === 'light' ? 'auto' : 'dark')}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
              <circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
              {theme === 'auto' && <path d="M8 1.75a6.25 6.25 0 0 1 0 12.5z" fill="currentColor" />}
              {theme === 'dark' && <circle cx="8" cy="8" r="6.25" fill="currentColor" />}
            </svg>
          </button>
          <NavLink to="/compte" className="me">
            <span className="avatar" aria-hidden>{me?.name.slice(0, 1)}</span>
            <span className="me-text"><span>{me?.name}</span><small>{me && ROLE_LABEL[me.role]}</small></span>
          </NavLink>
          <button className="ghost sm" onClick={logout}>Se déconnecter</button>
        </div>
      </header>
      <Outlet />
    </div>
  );
}
