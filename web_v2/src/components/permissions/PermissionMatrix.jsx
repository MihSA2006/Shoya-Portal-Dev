import { Check, ChevronDown, ChevronRight, Minus } from 'lucide-react';
import PermissionSwitch from './PermissionSwitch';

function GroupToggle({ state, locked, label, onClick }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={state === 'some' ? 'mixed' : state === 'all'}
      aria-label={label}
      disabled={locked}
      onClick={onClick}
      title={locked ? 'Verrouillé : le Super Admin dispose de toutes les permissions' : label}
      className={`mx-auto grid h-5 w-5 place-items-center border transition-colors ${
        state !== 'none'
          ? 'border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--accent)]'
          : 'border-[var(--border-strong)] text-transparent'
      } ${locked ? 'cursor-not-allowed opacity-60' : 'hover:border-[var(--accent)]'}`}
    >
      {state === 'all' && <Check size={12} strokeWidth={3} />}
      {state === 'some' && <Minus size={12} strokeWidth={3} />}
    </button>
  );
}

const TH = 'sticky top-0 z-10 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3 font-medium';

/**
 * groups : [{ module, permissions }]   roles : colonnes affichées
 * onToggle(code, roleId, value)   onToggleMany(codes, roleId, value)
 */
export default function PermissionMatrix({
  groups, roles, matrix, collapsed, onToggleGroup, selectedCode, onSelect, changedCodes, canManage = false, onToggle, onToggleMany,
}) {
  return (
    <section className="cut-frame [--frame-bg:var(--surface)]">
      <div className="max-h-[34rem] overflow-auto">
        <table
          className="w-full min-w-[780px] table-fixed border-separate border-spacing-0 text-left text-sm"
          style={{ minWidth: `${Math.max(780, 660 + roles.length * 128)}px` }}
        >
          <colgroup>
            <col style={{ width: '240px' }} />
            <col style={{ width: '260px' }} />
            <col style={{ width: '160px' }} />
            {roles.map((r) => <col key={r.id} style={{ width: '128px' }} />)}
          </colgroup>
          <thead className="text-xs text-[var(--text-muted)]">
            <tr>
              <th scope="col" className={TH}>Code de la permission</th>
              <th scope="col" className={TH}>Libellé de l'action</th>
              <th scope="col" className={TH}>Module</th>
              {roles.map((r) => {
                const Icon = r.icon;
                return (
                  <th key={r.id} scope="col" style={{ '--tone': r.color }} className={`${TH} text-center`}>
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap font-medium text-[var(--tone)]">
                      <Icon size={14} /> {r.short ?? r.label}
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody>
            {groups.map(({ module, permissions }) => {
              const open = !collapsed.has(module.id);
              const Icon = module.icon;
              const codes = permissions.map((p) => p.code);

              return [
                <tr key={`g-${module.id}`} className="bg-[var(--surface-2)]">
                  <td colSpan={3} className="border-b border-[var(--border)] px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => onToggleGroup(module.id)}
                      aria-expanded={open}
                      className="flex w-full items-center gap-3 text-left"
                    >
                      {open ? <ChevronDown size={16} className="text-[var(--text-muted)]" /> : <ChevronRight size={16} className="text-[var(--text-muted)]" />}
                      <Icon size={18} className="text-[var(--accent)]" />
                      <span className="font-display text-sm font-semibold text-[var(--text)]">{module.label}</span>
                      <span data-tone="accent" className="tone-badge px-2 py-0.5 text-[11px] font-medium">
                        {permissions.length} permission{permissions.length > 1 ? 's' : ''}
                      </span>
                    </button>
                  </td>
                  {roles.map((r) => {
                    const granted = codes.filter((c) => matrix[c]?.[r.id]).length;
                    const state = granted === 0 ? 'none' : granted === codes.length ? 'all' : 'some';
                    return (
                      <td key={r.id} className="border-b border-[var(--border)] px-4 py-2.5 text-center">
                        <GroupToggle
                          state={state}
                          locked={!!r.locked || !canManage}
                          label={r.locked
                            ? `${state === 'all' ? 'Retirer' : 'Accorder'} toutes les permissions « ${module.short} » à ${r.label}`
                            : canManage
                              ? `${state === 'all' ? 'Retirer' : 'Accorder'} toutes les permissions « ${module.short} » à ${r.label}`
                              : 'Permission requise : roles.manage'}
                          onClick={() => onToggleMany(codes, r.id, state !== 'all')}
                        />
                      </td>
                    );
                  })}
                </tr>,

                ...(open
                  ? permissions.map((p) => {
                      const selected = p.code === selectedCode;
                      return (
                        <tr
                          key={p.code}
                          tabIndex={0}
                          onClick={() => onSelect(p.code)}
                          onKeyDown={(e) => {
                            if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                              e.preventDefault();
                              onSelect(p.code);
                            }
                          }}
                          className={`cursor-pointer transition-colors ${
                            selected ? 'bg-[var(--accent-tint)] shadow-[inset_3px_0_0_var(--accent)]' : 'hover:bg-[var(--surface-2)]'
                          }`}
                        >
                          <td className="border-b border-[var(--border)] px-4 py-3">
                            <span className="flex items-center gap-2 whitespace-nowrap font-mono text-xs font-medium text-[var(--text)]">
                              {p.code}
                              {changedCodes.has(p.code) && (
                                <span title="Modifiée, non enregistrée" className="h-1.5 w-1.5 rounded-full bg-[var(--role-admin)]" />
                              )}
                            </span>
                          </td>
                          <td className="border-b border-[var(--border)] px-4 py-3 text-[var(--text-soft)]">{p.label}</td>
                          <td className="border-b border-[var(--border)] px-4 py-3 text-[var(--text-muted)]">{p.moduleShort}</td>
                          {roles.map((r) => (
                            <td key={r.id} className="border-b border-[var(--border)] px-4 py-3 text-center">
                              <PermissionSwitch
                                checked={!!matrix[p.code]?.[r.id]}
                                disabled={!!r.locked || !canManage}
                                title={r.locked
                                  ? 'Verrouillé : le Super Admin dispose de toutes les permissions'
                                  : canManage ? undefined : 'Permission requise : roles.manage'}
                                label={`${p.label} — ${r.label}`}
                                onChange={(value) => onToggle(p.code, r.id, value)}
                              />
                            </td>
                          ))}
                        </tr>
                      );
                    })
                  : []),
              ];
            })}
          </tbody>
        </table>

        {groups.length === 0 && (
          <p className="px-5 py-14 text-center text-sm text-[var(--text-muted)]">
            Aucune permission ne correspond aux filtres sélectionnés.
          </p>
        )}
      </div>
    </section>
  );
}
