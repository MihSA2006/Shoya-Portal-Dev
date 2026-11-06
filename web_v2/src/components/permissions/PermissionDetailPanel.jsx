import { FileCheck2, X, Info } from 'lucide-react';
import PermissionSwitch from './PermissionSwitch';
import RiskBadge from './RiskBadge';
import { formatDateTime, CREATED_AT } from '../../utils/permissions';

export default function PermissionDetailPanel({ permission, roles, matrix, meta, onToggle, onClose }) {
  const modified = meta[permission.code];

  return (
    <aside className="cut-frame self-start [--frame-bg:var(--surface)] xl:sticky xl:top-20">
      <div className="p-5">
        <header className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-3 font-display text-lg font-semibold text-[var(--text)]">
            <FileCheck2 size={22} className="text-[var(--accent)]" /> Détails de la permission
          </h2>
          <button type="button" onClick={onClose} className="icon-btn -mr-2" aria-label="Fermer le panneau">
            <X size={19} />
          </button>
        </header>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          <p className="break-all font-mono text-base font-semibold text-[var(--text)]">{permission.code}</p>
          <RiskBadge risk={permission.risk} />
        </div>
        <p className="mt-1 font-display text-lg font-medium text-[var(--text)]">{permission.label}</p>
        <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">{permission.description}</p>

        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-xs">
          <dt className="text-[var(--text-muted)]">Module :</dt>
          <dd className="text-[var(--text-soft)]">{permission.moduleLabel}</dd>
          <dt className="text-[var(--text-muted)]">Ressource :</dt>
          <dd className="text-[var(--text-soft)]">{permission.resource}</dd>
          <dt className="text-[var(--text-muted)]">Créée le :</dt>
          <dd className="text-[var(--text-soft)]">{formatDateTime(CREATED_AT)}</dd>
          <dt className="text-[var(--text-muted)]">Dernière modification :</dt>
          <dd className="text-[var(--text-soft)]">
            {modified ? `${modified.modifiedBy} · ${formatDateTime(modified.modifiedAt)}` : '—'}
          </dd>
        </dl>

        <p className="mb-3 mt-5 text-sm font-medium text-[var(--text)]">Rôles actuellement autorisés :</p>
        <ul className="space-y-2.5">
          {roles.map((r) => {
            const Icon = r.icon;
            return (
              <li key={r.id} style={{ '--tone': r.color }} className="flex items-center gap-3 text-sm">
                <Icon size={17} className="shrink-0 text-[var(--tone)]" />
                <span className="min-w-0 flex-1 truncate text-[var(--text-soft)]">{r.label}</span>
                <PermissionSwitch
                  checked={!!matrix[permission.code]?.[r.id]}
                  disabled={!!r.locked}
                  title={r.locked ? 'Verrouillé : le Super Admin dispose de toutes les permissions' : undefined}
                  label={`${permission.label} — ${r.label}`}
                  onChange={(value) => onToggle(permission.code, r.id, value)}
                />
              </li>
            );
          })}
        </ul>

        <div data-tone="lead" className="tone-badge mt-5 flex items-start gap-3 px-4 py-3 text-xs leading-relaxed">
          <Info size={18} className="mt-0.5 shrink-0" />
          <p className="text-[var(--text-soft)]">
            Les modifications de cette permission affectent tous les utilisateurs associés à ces rôles.
          </p>
        </div>
      </div>
    </aside>
  );
}
