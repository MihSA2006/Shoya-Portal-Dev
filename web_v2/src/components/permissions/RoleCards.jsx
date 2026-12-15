import { Check, Plus, Settings, Users } from 'lucide-react';

const clamp = (lines) => ({ display: '-webkit-box', WebkitLineClamp: lines, WebkitBoxOrient: 'vertical', overflow: 'hidden' });

/**
 * roles      : rôles affichés
 * counts     : { [roleId]: nombre de permissions }
 * selectedId : rôle filtré ('' = tous) ; cliquer à nouveau retire le filtre
 */
export default function RoleCards({
  roles,
  counts,
  selectedId,
  canCreate = false,
  canDelete = false,
  onSelect,
  onCreate,
  onManage,
}) {
  return (
    <section className="cut-frame [--frame-bg:var(--surface)]">
      <div className="p-5">
        <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-3 font-display text-lg font-semibold text-[var(--text)]">
            <Users size={22} className="text-[var(--accent)]" /> Rôles de l'application
          </h2>
          {(canCreate || canDelete) && <div className="flex items-center gap-3">
            {canCreate && (
            <button
              type="button"
              onClick={onCreate}
              className="cut-frame cut-sm inline-flex h-10 items-center gap-2 px-4 text-sm font-semibold text-[var(--on-accent)] [--frame-border:var(--accent)] [--frame-bg:var(--accent)] hover:[--frame-bg:var(--accent-strong)]"
            >
              <Plus size={16} /> Créer un rôle
            </button>
            )}
            {canDelete && (
            <button
              type="button"
              onClick={onManage}
              className="inline-flex h-10 items-center gap-2 border border-[var(--border-strong)] px-4 text-sm font-medium text-[var(--text-soft)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              <Settings size={16} /> Gérer les rôles
            </button>
            )}
          </div>}
        </header>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
          {roles.map((role) => {
            const Icon = role.icon;
            const selected = role.id === selectedId;
            const n = counts[role.id] ?? 0;
            return (
              <button
                key={role.id}
                type="button"
                aria-pressed={selected}
                onClick={() => onSelect(selected ? '' : role.id)}
                style={{ '--tone': role.color }}
                className={`cut-frame cut-sm text-left transition-colors [--frame-bg:var(--surface-2)] ${
                  selected ? '[--frame-border:var(--tone)]' : 'hover:[--frame-border:var(--tone)]'
                }`}
              >
                <div className="relative flex h-full flex-col gap-2 p-4">
                  {selected && (
                    <span className="absolute right-3 top-3 grid h-5 w-5 place-items-center rounded-full bg-[var(--tone)] text-[var(--on-accent)]">
                      <Check size={13} strokeWidth={3} />
                    </span>
                  )}
                  <div className="flex items-center gap-3 pr-6">
                    <Icon size={22} className="shrink-0 text-[var(--tone)]" />
                    <span className="font-display text-sm font-semibold leading-tight text-[var(--text)]">{role.label}</span>
                  </div>
                  <p className="text-xs text-[var(--text-muted)]" style={clamp(2)} title={role.description}>
                    {role.description}
                  </p>
                  <span className="mt-auto inline-flex w-fit border border-[var(--accent)] bg-[var(--accent-tint)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--accent)]">
                    {n} permission{n > 1 ? 's' : ''}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
