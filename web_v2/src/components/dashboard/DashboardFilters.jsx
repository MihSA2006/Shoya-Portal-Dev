import { SlidersHorizontal, Layers, X } from 'lucide-react';
import Dropdown from '../ui/Dropdown';

export default function DashboardFilters({ projects, value, onChange, cycles, cycleId, onCycleChange, defaultCycleId }) {
  const projectOptions = [
    { value: '', label: 'Tous les projets', icon: Layers },
    ...projects.map((p) => ({ value: p.id, label: p.name, icon: p.icon })),
  ];
  const cycleOptions = cycles.map((cycle) => ({
    value: String(cycle.id),
    label: `Cycle ${cycle.number}`,
  }));
  const reset = () => {
    onChange('');
    onCycleChange(defaultCycleId || '');
  };

  return (
    <div className="cut-open cut-sm [--frame-bg:var(--surface)] focus-within:z-20 [&:has([aria-expanded=true])]:z-20">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3">
        <span className="flex items-center gap-2 text-sm font-medium text-[var(--text-soft)]">
          <SlidersHorizontal size={17} className="text-[var(--accent)]" /> Filtres
        </span>

        <div className="flex items-center gap-3">
          <span className="text-xs text-[var(--text-muted)]">Projet</span>
          <Dropdown className="w-56" value={value} onChange={onChange} options={projectOptions} ariaLabel="Filtrer par projet" />
        </div>

        {cycleOptions.length > 0 && (
          <div className="flex items-center gap-3">
            <span className="text-xs text-[var(--text-muted)]">Cycle</span>
            <Dropdown className="w-40" value={cycleId || ''} onChange={onCycleChange} options={cycleOptions} ariaLabel="Filtrer par cycle" />
          </div>
        )}

        {(value || (cycleId && cycleId !== defaultCycleId)) && (
          <button
            type="button"
            onClick={reset}
            className="inline-flex h-9 items-center gap-1.5 border border-[var(--border-strong)] px-3 text-xs text-[var(--text-soft)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
          >
            <X size={14} /> Réinitialiser
          </button>
        )}

        <p className="text-xs text-[var(--text-muted)] lg:ml-auto" aria-live="polite">
          Les indicateurs et les listes suivent les filtres de projet et de cycle.
        </p>
      </div>
    </div>
  );
}