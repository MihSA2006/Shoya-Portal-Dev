import { useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import Modal from '../ui/Modal';
import Dropdown from '../ui/Dropdown';
import { ROLE_COLORS } from '../../constants/permissions';

const inputCls = (error) =>
  `h-11 w-full border bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] ${
    error ? 'border-[var(--danger)]' : 'border-[var(--border-strong)]'
  }`;

export default function CreateRoleModal({ roles, onClose, onCreate }) {
  const [label, setLabel] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(ROLE_COLORS[0].value);
  const [copyFrom, setCopyFrom] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const copyOptions = [
    { value: '', label: 'Aucune (partir de zéro)' },
    ...roles.map((r) => ({ value: r.id, label: r.label, icon: r.icon })),
  ];

  const submit = async (e) => {
    e.preventDefault();
    const name = label.trim();
    if (!name) return setError('Le nom du rôle est requis.');
    if (roles.some((r) => r.label.toLowerCase() === name.toLowerCase())) return setError('Un rôle porte déjà ce nom.');
    setSubmitting(true);
    try {
      await onCreate({ label: name, description: description.trim() || 'Rôle personnalisé', color, copyFrom });
      // onClose est appelé par le parent (Permissions.jsx) après le retour de onCreate
    } catch {
      // L'erreur est déjà remontée via errorFlash dans la page parente
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal title="Créer un rôle" description="Définissez un nouveau rôle et, si besoin, partez des permissions d'un rôle existant." onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <div className="space-y-4 px-6 py-5">
          <div>
            <label htmlFor="role-name" className="mb-1.5 block text-sm font-medium text-[var(--text-soft)]">
              Nom du rôle <span className="text-[var(--danger)]">*</span>
            </label>
            <input
              id="role-name"
              value={label}
              maxLength={30}
              onChange={(e) => { setLabel(e.target.value); setError(''); }}
              aria-invalid={!!error}
              placeholder="Ex. Auditeur"
              className={inputCls(error)}
            />
            {error && <p className="mt-1.5 text-xs text-[var(--danger)]">{error}</p>}
          </div>

          <div>
            <label htmlFor="role-desc" className="mb-1.5 block text-sm font-medium text-[var(--text-soft)]">Description</label>
            <input
              id="role-desc"
              value={description}
              maxLength={80}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex. Consultation des journaux et rapports"
              className={inputCls(false)}
            />
          </div>

          <div>
            <p className="mb-1.5 text-sm font-medium text-[var(--text-soft)]">Couleur</p>
            <div className="flex flex-wrap gap-2">
              {ROLE_COLORS.map((c) => {
                const on = c.value === color;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setColor(c.value)}
                    aria-pressed={on}
                    aria-label={c.label}
                    title={c.label}
                    style={{ '--tone': c.value }}
                    className={`grid h-9 w-9 place-items-center border text-[var(--on-accent)] transition-colors ${
                      on ? 'border-[var(--text)]' : 'border-[var(--border-strong)]'
                    } bg-[var(--tone)]`}
                  >
                    {on && <Check size={16} strokeWidth={3} />}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-sm font-medium text-[var(--text-soft)]">Copier les permissions de</p>
            <Dropdown value={copyFrom} onChange={setCopyFrom} options={copyOptions} ariaLabel="Copier les permissions de" />
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-[var(--border)] px-6 py-4">
          <button type="button" onClick={onClose} disabled={submitting} className="h-10 border border-[var(--border-strong)] px-4 text-sm text-[var(--text-soft)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text)] disabled:opacity-50">
            Annuler
          </button>
          <button type="submit" disabled={submitting} className="cut-frame cut-sm inline-flex h-10 items-center gap-2 px-5 text-sm font-semibold text-[var(--on-accent)] [--frame-border:var(--accent)] [--frame-bg:var(--accent)] hover:[--frame-bg:var(--accent-strong)] disabled:opacity-70">
            {submitting && <Loader2 size={14} className="animate-spin" />}
            {submitting ? 'Création…' : 'Créer le rôle'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
