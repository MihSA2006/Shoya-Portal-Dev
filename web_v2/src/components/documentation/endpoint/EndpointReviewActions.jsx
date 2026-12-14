import { Check, Loader2, Send } from 'lucide-react';

const EDITORS = ['ADMIN', 'LEAD', 'DEV', 'DOC'];
const PUBLISHERS = ['ADMIN', 'LEAD', 'DOC'];

export default function EndpointReviewActions({
  endpoint,
  role,
  busy,
  message,
  error,
  onSubmit,
  onPublish,
}) {
  const raw = endpoint.raw ?? {};
  const reviewState = raw.reviewState ?? 'DRAFT';
  const completeness = raw.completeness ?? 0;
  const missing = raw.missing ?? [];
  const isProduction = ['IN_PROD', 'DOCUMENTED'].includes(raw.status);
  const canEdit = EDITORS.includes(role);
  const canPublish = PUBLISHERS.includes(role);
  const complete = completeness === 100;
  const readyToPublish = complete && isProduction;

  if (!canEdit && !canPublish) return null;

  return (
    <section aria-label="Workflow documentaire" className="cut-frame space-y-3 p-4 [--frame-bg:var(--bg-elevated)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Relecture et publication</h2>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Complétude côté serveur : {completeness} % · {reviewState === 'IN_REVIEW' ? 'En relecture' : reviewState === 'PUBLISHED' ? 'Publiée' : 'Brouillon'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canEdit && reviewState !== 'IN_REVIEW' && reviewState !== 'PUBLISHED' && (
            <button type="button" className="btn btn-outline" onClick={onSubmit} disabled={busy || !complete}>
              {busy ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
              Soumettre pour relecture
            </button>
          )}
          {canPublish && reviewState === 'IN_REVIEW' && (
            <button type="button" className="btn btn-primary" onClick={onPublish} disabled={busy || !readyToPublish}>
              {busy ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
              Publier la documentation
            </button>
          )}
        </div>
      </div>

      {!isProduction && (
        <p className="text-xs text-[var(--text-muted)]">La fiche pourra être publiée après son import en production.</p>
      )}
      {completeness < 100 && (
        <p className="text-xs text-[var(--text-muted)]">
          À compléter : {missing.length ? missing.join(', ') : 'les champs obligatoires de la fiche'}.
        </p>
      )}
      {reviewState === 'PUBLISHED' && (
        <p className="text-xs text-[var(--accent)]">Cette version de la documentation est publiée.</p>
      )}
      {message && <p role="status" className="text-xs text-[var(--accent)]">{message}</p>}
      {error && <p role="alert" className="text-xs text-[var(--danger)]">{error}</p>}
    </section>
  );
}
