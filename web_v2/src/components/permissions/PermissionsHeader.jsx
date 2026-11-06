import { Shield, Lock } from 'lucide-react';

export default function PermissionsHeader({ savedFlash }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-4">
        <span className="cut-frame cut-sm grid h-16 w-16 shrink-0 place-items-center text-[var(--accent)] [--frame-border:var(--accent)] [--frame-bg:var(--accent-tint)]">
          <Shield size={36} strokeWidth={1.5} />
          <Lock size={15} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-[45%]" />
        </span>
        <div>
          <p className="text-xs font-medium tracking-wide text-[var(--accent)]">RBAC · CONTRÔLE D'ACCÈS BASÉ SUR LES RÔLES</p>
          <h1 className="font-display text-3xl font-semibold text-[var(--text)]">Gestion des rôles et permissions</h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Contrôlez les actions que chaque rôle peut effectuer dans toute l'application.
          </p>
        </div>
      </div>

      {savedFlash && (
        <span role="status" data-tone="accent" className="tone-badge px-3 py-1.5 text-xs font-medium">
          Modifications enregistrées
        </span>
      )}
    </header>
  );
}
