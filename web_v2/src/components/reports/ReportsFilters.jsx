import { Search, SlidersHorizontal, X } from 'lucide-react';
import Dropdown from '../ui/Dropdown';

export default function ReportsFilters({
  week,
  onWeekChange,
  type,
  onTypeChange,
  cycleNumber,
  onCycleChange,
  year,
  onYearChange,
  search,
  onSearchChange,
  filterOptions,
  onReset,
}) {
  const weekOptions = [
    { value: '', label: 'Toutes les semaines' },
    ...(filterOptions.weeks ?? []).map((w) => ({ value: String(w), label: `Semaine ${w}` })),
  ];

  const typeOptions = [
    { value: '', label: 'Tous les types' },
    { value: 'weekly', label: 'Hebdomadaire' },
    { value: 'cycle_end', label: 'Fin de cycle' },
  ];

  const cycleOptions = [
    { value: '', label: 'Tous les cycles' },
    ...(filterOptions.cycles ?? []).map((c) => ({ value: String(c), label: `Cycle ${c}` })),
  ];

  const yearOptions = [
    { value: '', label: 'Toutes les années' },
    ...(filterOptions.years ?? []).map((y) => ({ value: String(y), label: String(y) })),
  ];

  const hasFilters = Boolean(week || type || cycleNumber || year || search);

  return (
    <section className="cut-open cut-sm shrink-0 [--frame-bg:var(--surface)] focus-within:z-20 [&:has([aria-expanded=true])]:z-20">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3">
        <span className="flex items-center gap-2 text-sm font-medium text-[var(--text-soft)]">
          <SlidersHorizontal size={17} className="text-[var(--accent)]" /> Filtres
        </span>

        <div className="flex items-center gap-2">
          <span className="text-xs text-[var(--text-muted)]">Semaine</span>
          <Dropdown
            className="w-44"
            value={week}
            onChange={onWeekChange}
            options={weekOptions}
            ariaLabel="Filtrer par semaine"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-[var(--text-muted)]">Type</span>
          <Dropdown
            className="w-40"
            value={type}
            onChange={onTypeChange}
            options={typeOptions}
            ariaLabel="Filtrer par type"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-[var(--text-muted)]">Cycle</span>
          <Dropdown
            className="w-36"
            value={cycleNumber}
            onChange={onCycleChange}
            options={cycleOptions}
            ariaLabel="Filtrer par cycle"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-[var(--text-muted)]">Année</span>
          <Dropdown
            className="w-36"
            value={year}
            onChange={onYearChange}
            options={yearOptions}
            ariaLabel="Filtrer par année"
          />
        </div>

        <div className="relative min-w-[180px] flex-1 sm:max-w-xs">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Rechercher dans le rapport…"
            className="h-9 w-full border border-[var(--border-strong)] bg-[var(--bg)] pl-9 pr-3 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        {hasFilters && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex h-9 items-center gap-1.5 border border-[var(--border-strong)] px-3 text-xs text-[var(--text-soft)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
          >
            <X size={14} /> Réinitialiser
          </button>
        )}
      </div>
    </section>
  );
}
