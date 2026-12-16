const TYPE_LABEL = {
  weekly: 'Hebdomadaire',
  cycle_end: 'Fin de cycle',
};

const formatDateTime = (value) =>
  value ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—';

export default function ReportsHistoryList({ items, selectedId, onSelect }) {
  return (
    <aside className="cut-open flex flex-col lg:col-span-4 lg:h-full lg:min-h-0 [--frame-bg:var(--surface)]">
      <div className="shrink-0 border-b border-[var(--border)] px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
        Historique ({items.length})
      </div>
      <ul className="min-h-0 flex-1 divide-y divide-[var(--border)] overflow-y-auto">
        {items.map((item) => {
          const active = selectedId === item.id;
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onSelect(item.id)}
                className={`w-full px-4 py-3 text-left transition-colors ${
                  active ? 'border-l-2 border-[var(--accent)] bg-[var(--accent-tint)]/30' : 'hover:bg-[var(--bg)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-[var(--text)]">
                    Semaine {item.week ?? '—'} {item.cycleNumber ? `· Cycle ${item.cycleNumber}` : ''}
                  </span>
                  <span className="border border-[var(--border-strong)] px-2 py-0.5 text-[11px] text-[var(--text-soft)]">
                    {TYPE_LABEL[item.type] ?? item.type}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-xs text-[var(--text-muted)]">
                  <span>{formatDateTime(item.generatedAt)}</span>
                  <span>{item.source}</span>
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
