import { useEffect, useRef } from 'react';
import { Search, Layers, Users, ShieldCheck, AlertTriangle, X, ChevronsUpDown, ChevronsDownUp, RotateCcw } from 'lucide-react';
import Dropdown from '../ui/Dropdown';
import FilterChips from '../ui/FilterChips';
import { MODULES, RISK_META } from '../../constants/permissions';

const ACCESS_OPTIONS = [
  { value: '', label: 'Toutes les permissions', icon: ShieldCheck },
  { value: 'granted', label: 'Accordées', icon: ShieldCheck },
  { value: 'denied', label: 'Non accordées', icon: ShieldCheck },
];

/**
 * filters : { query, moduleId, roleId, access, risk, view }
 * Raccourci « / » : place le curseur dans la recherche.
 */
export default function PermissionFilters({
  filters, onChange, roles, viewCounts, hasActive, dirty,
  onClear, onExpandAll, onCollapseAll, onReset,
}) {
  const searchRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => {
      const el = document.activeElement;
      const typing = el && (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable);
      if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const moduleOptions = [{ value: '', label: 'Tous les modules', icon: Layers }, ...MODULES.map((m) => ({ value: m.id, label: m.short, icon: m.icon }))];
  const roleOptions = [{ value: '', label: 'Tous les rôles', icon: Users }, ...roles.map((r) => ({ value: r.id, label: r.label, icon: r.icon }))];
  const riskOptions = [
    { value: '', label: 'Tous les niveaux', icon: AlertTriangle },
    ...Object.entries(RISK_META).map(([value, r]) => ({ value, label: r.label, icon: AlertTriangle })),
  ];

  const chips = [
    { value: 'all', label: 'Toutes les permissions', count: viewCounts.all },
    { value: 'enabled', label: 'Activées', count: viewCounts.enabled },
    { value: 'disabled', label: 'Désactivées', count: viewCounts.disabled },
    { value: 'restricted', label: 'Restreintes', count: viewCounts.restricted },
    { value: 'recent', label: 'Récemment modifiées', count: viewCounts.recent },
  ];

  const field = (label, node) => (
    <div>
      <p className="mb-1.5 text-xs text-[var(--text-muted)]">{label}</p>
      {node}
    </div>
  );

  return (
    <div className="cut-open cut-sm [--frame-bg:var(--surface)] focus-within:z-20 [&:has([aria-expanded=true])]:z-20">
      <div className="space-y-4 p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_repeat(4,minmax(0,1fr))]">
          {field(
            'Recherche',
            <label className="cut-frame cut-sm flex h-11 items-center gap-3 px-3.5 focus-within:[--frame-border:var(--accent)]">
              <Search size={17} className="shrink-0 text-[var(--accent)]" />
              <input
                ref={searchRef}
                type="search"
                value={filters.query}
                onChange={(e) => onChange({ query: e.target.value })}
                placeholder="Code, libellé ou module…"
                aria-label="Rechercher une permission"
                className="min-w-0 flex-1 bg-transparent text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]"
              />
              <kbd className="border border-[var(--border-strong)] px-1.5 text-[11px] text-[var(--text-muted)]">/</kbd>
            </label>
          )}
          {field('Module', <Dropdown value={filters.moduleId} onChange={(moduleId) => onChange({ moduleId })} options={moduleOptions} ariaLabel="Filtrer par module" />)}
          {field('Rôle', <Dropdown value={filters.roleId} onChange={(roleId) => onChange({ roleId })} options={roleOptions} ariaLabel="Filtrer par rôle" />)}
          {field('Accès', <Dropdown value={filters.access} onChange={(access) => onChange({ access })} options={ACCESS_OPTIONS} ariaLabel="Filtrer par accès" />)}
          {field('Risque', <Dropdown value={filters.risk} onChange={(risk) => onChange({ risk })} options={riskOptions} ariaLabel="Filtrer par niveau de risque" />)}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <FilterChips options={chips} value={filters.view} onChange={(view) => onChange({ view })} ariaLabel="Filtres rapides" />
            {hasActive && (
              <button
                type="button"
                onClick={onClear}
                className="inline-flex h-8 items-center gap-1.5 px-2 text-xs text-[var(--text-soft)] transition-colors hover:text-[var(--accent)]"
              >
                <X size={14} /> Effacer les filtres
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <button type="button" onClick={onExpandAll} className="inline-flex items-center gap-1.5 text-[var(--text-soft)] transition-colors hover:text-[var(--accent)]">
              Tout développer <ChevronsUpDown size={14} />
            </button>
            <button type="button" onClick={onCollapseAll} className="inline-flex items-center gap-1.5 text-[var(--text-soft)] transition-colors hover:text-[var(--accent)]">
              Tout réduire <ChevronsDownUp size={14} />
            </button>
            <button
              type="button"
              onClick={onReset}
              disabled={!dirty}
              className="inline-flex items-center gap-1.5 font-medium text-[var(--role-lead)] transition-opacity hover:underline disabled:cursor-not-allowed disabled:opacity-40 disabled:no-underline"
            >
              <RotateCcw size={14} /> Réinitialiser les modifications
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
