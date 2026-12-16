import { useState } from 'react';
import { Lock, Trash2 } from 'lucide-react';
import Modal from '../ui/Modal';
import ConfirmModal from '../ui/ConfirmModal';

/** Liste des rôles : les rôles système sont verrouillés, les rôles personnalisés peuvent être supprimés. */
export default function ManageRolesModal({ roles, counts, canDelete = false, onClose, onDelete }) {
  const [pending, setPending] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const handleConfirmDelete = async () => {
    if (!pending) return;
    setDeleting(true);
    try {
      await onDelete(pending.id);
      setPending(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <Modal title="Gérer les rôles" description="Les rôles système ne peuvent pas être supprimés." onClose={onClose}>
        <ul className="divide-y divide-[var(--border)] px-6 py-2">
          {roles.map((r) => {
            const Icon = r.icon;
            return (
              <li key={r.id} style={{ '--tone': r.color }} className="flex items-center gap-3 py-3">
                <Icon size={20} className="shrink-0 text-[var(--tone)]" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-[var(--text)]">{r.label}</p>
                  <p className="truncate text-xs text-[var(--text-muted)]">
                    {counts[r.id] ?? 0} permission{(counts[r.id] ?? 0) > 1 ? 's' : ''}
                  </p>
                </div>
                {r.system ? (
                  <span className="inline-flex items-center gap-1.5 border border-[var(--border-strong)] px-2.5 py-1 text-xs text-[var(--text-muted)]">
                    <Lock size={12} /> Système
                  </span>
                ) : canDelete ? (
                  <button
                    type="button"
                    onClick={() => setPending(r)}
                    aria-label={`Supprimer le rôle ${r.label}`}
                    title="Supprimer le rôle"
                    className="grid h-9 w-9 place-items-center border border-[var(--border-strong)] text-[var(--text-soft)] transition-colors hover:border-[var(--danger)] hover:text-[var(--danger)]"
                  >
                    <Trash2 size={16} />
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
        <div className="flex justify-end border-t border-[var(--border)] px-6 py-4">
          <button type="button" onClick={onClose} className="h-10 border border-[var(--border-strong)] px-4 text-sm text-[var(--text-soft)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text)]">
            Fermer
          </button>
        </div>
      </Modal>

      {pending && (
        <ConfirmModal
          title={`Supprimer le rôle « ${pending.label} » ?`}
          description="Ses permissions seront supprimées. Cette action est immédiate et irréversible."
          confirmLabel={deleting ? 'Suppression…' : 'Supprimer'}
          danger
          onConfirm={handleConfirmDelete}
          onClose={() => { if (!deleting) setPending(null); }}
        />
      )}
    </>
  );
}
