import { Loader2, Save } from 'lucide-react';

/** Barre flottante affichée tant qu'il reste des modifications non enregistrées. */
export default function PermissionSaveBar({ count, onReset, onSave, saving = false }) {
  return (
    <div className="sticky bottom-4 z-30 flex justify-center">
      <div className="floating">
        <div className="cut-frame cut-sm [--frame-bg:var(--surface)]">
          <div className="flex flex-wrap items-center gap-4 px-4 py-3">
            <p className="flex items-center gap-2 text-xs text-[var(--text-soft)]" aria-live="polite">
              <span className="h-2 w-2 rounded-full bg-[var(--role-admin)]" />
              {count} modification{count > 1 ? 's' : ''} non enregistrée{count > 1 ? 's' : ''}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onReset}
                disabled={saving}
                className="h-9 border border-[var(--border-strong)] px-4 text-sm font-medium text-[var(--text-soft)] transition-colors hover:border-[var(--text-soft)] hover:text-[var(--text)] disabled:opacity-50"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={onSave}
                disabled={saving}
                className="cut-frame cut-sm inline-flex h-9 items-center gap-2 px-5 text-sm font-semibold text-[var(--on-accent)] [--frame-border:var(--accent)] [--frame-bg:var(--accent)] hover:[--frame-bg:var(--accent-strong)] disabled:opacity-70"
              >
                {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                {saving ? 'Enregistrement…' : 'Enregistrer'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
