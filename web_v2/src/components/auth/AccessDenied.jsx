import { Link } from 'react-router-dom';
import { ShieldX } from 'lucide-react';

const AccessDenied = ({ access }) => {
  const reason = access?.permissions?.length
    ? 'Votre compte ne dispose pas de la permission nécessaire pour accéder à cette page.'
    : 'Votre rôle ne dispose pas des droits nécessaires pour accéder à cette page.';

  return (
    <section role="alert" className="cut-frame mx-auto mt-10 max-w-xl p-8 text-center [--frame-bg:var(--surface)]">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-full border border-[var(--danger)] bg-[color-mix(in_srgb,var(--danger)_12%,transparent)] text-[var(--danger)]">
        <ShieldX size={26} />
      </span>
      <h1 className="mt-4 font-display text-2xl font-semibold text-[var(--text)]">Accès refusé</h1>
      <p className="mt-2 text-sm text-[var(--text-muted)]">{reason}</p>
      <Link
        to="/"
        className="mt-6 inline-flex h-10 items-center border border-[var(--border-strong)] px-4 text-sm font-medium text-[var(--text-soft)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
      >
        Retour au tableau de bord
      </Link>
    </section>
  );
};

export default AccessDenied;
