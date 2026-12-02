import { Calendar, FileText, GitBranch, GitPullRequest, Link2, RefreshCw, User, UserPlus } from 'lucide-react';
import {
  DESCRIPTION_MAX_LENGTH,
} from '../../../constants/tasks';
import { cycleProgress, formatDateTime, getInitials, timeAgo } from '../../../utils/tasks';
import AcceptanceCriteria from './AcceptanceCriteria';
import DetailCard from './DetailCard';
import EndpointChip from './EndpointChip';
import SelectField from './SelectField';

const Meta = ({ icon: Icon, label, children }) => (
  <div className="flex gap-3">
    <Icon className="mt-0.5 shrink-0 text-[var(--accent)]" size={20} />
    <div className="min-w-0 flex-1">
      <dt className="text-sm text-[var(--text-muted)]">{label}</dt>
      <dd className="mt-1">{children}</dd>
    </div>
  </div>
);

const Person = ({ user, emptyLabel = 'Non renseigné' }) =>
  user ? (
    <div className="flex items-center gap-2.5">
      <span className="grid h-9 w-9 shrink-0 place-items-center border border-[var(--border-strong)] bg-[var(--accent-tint)] text-xs font-semibold">
        {getInitials(user.name || user.label)}
      </span>
      <div className="min-w-0 leading-tight">
        <p className="truncate text-sm font-medium">{user.name || user.label}</p>
        <p className="truncate text-xs text-[var(--text-muted)]">{user.role || 'Rôle non renseigné'}</p>
      </div>
    </div>
  ) : (
    <p className="text-sm text-[var(--text-muted)]">{emptyLabel}</p>
  );

const TaskInfoCard = ({
  task,
  view,
  editing,
  endpoints = [],
  assignee,
  createdBy,
  cycle,
  users = [],
  cycles = [],
  onChange,
}) => {
  const progress = cycleProgress(cycle);

  const userOptions = [{ id: 'unassigned', label: 'Non assigné' }, ...users.map((u) => ({ id: u.id, label: u.name || u.label }))];
  const cycleOptions = [{ id: 'nocycle', label: 'Hors cycle' }, ...cycles.map((c) => ({ id: c.id, label: c.label || (c.number != null ? `Cycle ${c.number}` : String(c.id)) }))];

  return (
    <DetailCard
      icon={FileText}
      title="Informations"
      className={editing ? '[--frame-border:var(--accent)]' : ''}
    >
      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="space-y-6">
          <div>
            <h3 className="font-display text-base font-semibold">Description</h3>
            {editing ? (
              <>
                <label className="sr-only" htmlFor="task-detail-description">Description</label>
                <span className="field mt-3 !h-auto items-start py-2">
                  <textarea
                    id="task-detail-description"
                    rows={6}
                    className="resize-y"
                    value={view.description}
                    maxLength={DESCRIPTION_MAX_LENGTH}
                    placeholder="Décrivez la tâche."
                    onChange={(e) => onChange('description', e.target.value)}
                  />
                </span>
                <span className="mt-1 block text-right text-xs text-[var(--text-muted)]">
                  {view.description.length}/{DESCRIPTION_MAX_LENGTH}
                </span>
              </>
            ) : (
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[var(--text-soft)]">
                {task.description || <span className="text-[var(--text-muted)]">Aucune description renseignée.</span>}
              </p>
            )}
          </div>

          <div className="border-t border-[var(--border)] pt-6">
            <AcceptanceCriteria
              items={view.acceptanceCriteria || []}
              editing={editing}
              hasPr={task.hasPr}
              onChange={(items) => onChange('acceptanceCriteria', items)}
            />
          </div>
        </div>

        <dl className="space-y-5 md:border-l md:border-[var(--border)] md:pl-6">
          <Meta icon={Link2} label="Endpoints liés">
            {endpoints.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {endpoints.map((ep) => <EndpointChip key={ep.id} endpoint={ep} />)}
              </div>
            ) : (
              <p className="text-sm text-[var(--text-muted)]">Aucun endpoint lié.</p>
            )}
            {editing && (
              <p className="mt-2 text-xs text-[var(--text-muted)]">
                Les endpoints se gèrent depuis la documentation et ne sont pas modifiables ici.
              </p>
            )}
          </Meta>

          <Meta icon={User} label="Assigné">
            {editing ? (
              <SelectField
                id="task-detail-assignee"
                label="Assigné"
                value={view.assigneeId || 'unassigned'}
                onChange={(v) => onChange('assigneeId', v === 'unassigned' ? null : v)}
                options={userOptions}
              />
            ) : (
              <Person user={assignee} emptyLabel="Non assigné" />
            )}
          </Meta>

          <Meta icon={UserPlus} label="Créé par">
            <Person user={createdBy} />
          </Meta>

          <Meta icon={Calendar} label="Date de création">
            <p className="text-sm">{formatDateTime(task.createdAt)}</p>
            <p className="text-xs text-[var(--text-muted)]">({timeAgo(task.createdAt)})</p>
          </Meta>

          <Meta icon={RefreshCw} label="Cycle">
            {editing ? (
              <SelectField
                id="task-detail-cycle"
                label="Cycle"
                value={view.cycleId || 'nocycle'}
                onChange={(v) => onChange('cycleId', v === 'nocycle' ? null : v)}
                options={cycleOptions}
              />
            ) : (
              <p className="text-sm">{cycle ? [cycle.label || (cycle.number != null ? `Cycle ${cycle.number}` : ''), cycle.duration].filter(Boolean).join(' — ') : 'Hors cycle'}</p>
            )}
            {cycle && (
              <div className="mt-2 flex items-center gap-2" data-tone="accent">
                <div
                  className="doc-progress flex-1"
                  role="progressbar"
                  aria-valuenow={progress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Avancement du cycle"
                >
                  <span style={{ width: `${progress}%` }} />
                </div>
                <span className="text-xs text-[var(--text-muted)]">{progress}%</span>
              </div>
            )}
          </Meta>

          <Meta icon={GitBranch} label="Branche GitHub">
            <p className="font-mono text-xs text-[var(--accent)] break-all">{task.branch || 'Non renseignée'}</p>
          </Meta>

          {task.prNumber && (
            <Meta icon={GitPullRequest} label="Pull Request">
              <a
                href={task.prUrl || `https://github.com/${task.project?.githubRepo || 'repo'}/pull/${task.prNumber}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-sm text-[var(--accent)] hover:underline font-medium"
              >
                Pull Request #{task.prNumber}
              </a>
            </Meta>
          )}
        </dl>
      </div>
    </DetailCard>
  );
};

export default TaskInfoCard;
