import { Link } from 'react-router-dom';
import { BookOpen, Eye, Loader2, Pencil } from 'lucide-react';
import StatusPill from '../endpoints/StatusPill';
import { getGuidePath } from '../../utils/documentation';

/** Liste des guides : consultation directe et accès à l'éditeur Markdown. */
const GuideList = ({ guides, projects, loading }) => {
  const sorted = [...guides].sort(
    (a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime()
  );

  const getProject = (id) => projects.find((p) => Number(p.id) === Number(id));

  return (
    <section className="p-5" aria-labelledby="guides-title">
      <h2 id="guides-title" className="mb-4 flex items-center gap-3 font-display text-lg font-semibold">
        Guides existants
        <span className="border border-[var(--border-strong)] bg-[var(--accent-tint)] px-2 text-xs font-medium text-[var(--accent)]">
          {guides.length}
        </span>
      </h2>

      {loading && guides.length === 0 ? (
        <div className="flex items-center justify-center gap-3 py-10 text-sm text-[var(--text-muted)]">
          <Loader2 size={18} className="animate-spin text-[var(--accent)]" />
          <span>Chargement des guides...</span>
        </div>
      ) : sorted.length === 0 ? (
        <p className="py-10 text-center text-sm text-[var(--text-muted)]">Aucun guide pour le moment.</p>
      ) : (
        <ul className="space-y-3">
          {sorted.map((guide) => {
            const project = guide.project || getProject(guide.projectId);
            const guidePath = getGuidePath(guide, project);
            return (
              <li
                key={guide.id}
                className="group flex flex-wrap items-center justify-between gap-4 border border-[var(--border)] bg-[var(--bg-elevated)] p-3.5 transition-colors hover:border-[var(--accent)] hover:bg-[var(--surface-2)]"
              >
                <div className="flex min-w-0 flex-1 items-center gap-4">
                  <span className="grid h-10 w-10 shrink-0 place-items-center border border-[var(--border-strong)] bg-[var(--accent-tint)] text-[var(--accent)]">
                    <BookOpen size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`${guidePath}?mode=preview`}
                      className="block truncate text-sm font-semibold text-[var(--text)] hover:text-[var(--accent)]"
                    >
                      {guide.title}
                    </Link>
                    <span className="block truncate text-xs text-[var(--text-muted)]">
                      Projet : {project?.name ?? 'Projet supprimé'}
                    </span>
                  </div>
                  {guide.status === 'draft' && <StatusPill tone="admin" label="Brouillon" />}
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    to={`${guidePath}?mode=preview`}
                    className="btn btn-sm btn-outline inline-flex items-center gap-1.5 text-xs"
                    title="Consulter le guide"
                  >
                    <Eye size={14} />
                    <span>Consulter</span>
                  </Link>
                  <Link
                    to={`${guidePath}?mode=split`}
                    className="btn btn-sm btn-outline inline-flex items-center gap-1.5 text-xs"
                    title="Modifier dans l'éditeur Markdown"
                  >
                    <Pencil size={14} />
                    <span>Éditer</span>
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

export default GuideList;
