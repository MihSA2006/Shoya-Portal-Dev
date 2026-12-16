import { BarChart3, Play } from 'lucide-react';

export default function ReportsHeader({
  isAdmin,
  sendEmailOnTrigger,
  onToggleSendEmail,
  onTrigger,
  triggering,
}) {
  return (
    <header className="cut-frame shrink-0 flex flex-wrap items-center justify-between gap-4 px-5 py-4 [--frame-bg:var(--surface)]">
      <div className="flex items-center gap-4">
        <BarChart3 size={34} className="shrink-0 text-[var(--accent)]" />
        <div>
          <h1 className="font-display text-3xl font-semibold text-[var(--text)]">Rapports hebdomadaires</h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Statistiques détaillées par semaine, cycle et projet, avec diffusion par e-mail à toute l’équipe.
          </p>
        </div>
      </div>

      {isAdmin && (
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--text-soft)]">
            <input
              type="checkbox"
              checked={sendEmailOnTrigger}
              onChange={(e) => onToggleSendEmail(e.target.checked)}
              className="accent-[var(--accent)]"
            />
            Envoyer par e-mail à tous
          </label>
          <button
            type="button"
            onClick={onTrigger}
            disabled={triggering}
            className="inline-flex items-center gap-2 bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Play size={16} />
            {triggering ? 'Génération…' : 'Déclencher le rapport'}
          </button>
        </div>
      )}
    </header>
  );
}
