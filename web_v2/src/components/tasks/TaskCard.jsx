import { Box, CheckSquare, Clock, GitPullRequest } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { taskPath } from '../../constants/tasks';
import { getInitials, timeAgo } from '../../utils/tasks';

const TaskCard = ({
  task,
  project,
  assignee,
  canDrag = false,
  isDragging,
  onDragStart,
  onDragEnd,
  onDropOn,
  onRead,
}) => {
  const navigate = useNavigate();
  const code = task.code || task.key;

  const open = () => {
    if (task.unread && onRead) onRead(code);
    navigate(taskPath(code));
  };

  const doneSubtasks = (task.acceptanceCriteria || []).filter((i) => i.done).length;
  const totalSubtasks = (task.acceptanceCriteria || []).length;

  return (
    <div
      className={`task-card-wrap ${isDragging ? 'is-dragging' : ''} ${canDrag ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
      draggable={canDrag}
      role="link"
      tabIndex={0}
      aria-label={`${code} — ${task.title}`}
      onDragStart={(e) => {
        if (!canDrag) return;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', code);
        onDragStart(code);
      }}
      onDragEnd={onDragEnd}
      onDrop={(e) => {
        if (!canDrag) return;
        e.preventDefault();
        e.stopPropagation();
        onDropOn(code);
      }}
      onClick={open}
      onKeyDown={(e) => e.key === 'Enter' && open()}
    >
      <article className="task-card cut-frame cut-sm space-y-3 p-4">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 shrink-0 bg-[var(--tone)]" />
          <span className="text-sm font-medium text-[var(--tone)]">{code}</span>
          {task.prNumber && (
            <span className="flex items-center gap-1 text-xs text-[var(--accent)] font-medium bg-[var(--accent-tint)] px-1.5 py-0.5 border border-[var(--border)]" title={`PR #${task.prNumber}`}>
              <GitPullRequest size={12} />
              #{task.prNumber}
            </span>
          )}
          {task.unread && <span className="unread-dot ml-auto" title="Nouvelle tâche" />}
        </div>

        <div>
          <h3 className="font-display text-base font-medium leading-snug">{task.title}</h3>
          {task.description && (
            <p className="clamp-2 mt-1.5 text-sm text-[var(--text-muted)]" title={task.description}>
              {task.description}
            </p>
          )}
        </div>

        {totalSubtasks > 0 && (
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <CheckSquare size={13} className={doneSubtasks === totalSubtasks ? 'text-[var(--accent)]' : ''} />
            <span>
              Sous-tâches : <span className={doneSubtasks === totalSubtasks ? 'text-[var(--accent)] font-semibold' : 'font-medium'}>{doneSubtasks}/{totalSubtasks}</span>
            </span>
          </div>
        )}

        <div className="flex items-center gap-2.5">
          <span className="grid h-7 w-7 shrink-0 place-items-center border border-[var(--tone)] bg-[var(--accent-tint)] text-[11px] font-semibold text-[var(--text)]">
            {getInitials(assignee?.name || assignee?.label)}
          </span>
          <span className="truncate text-sm text-[var(--text-soft)]">{assignee?.name || assignee?.label || 'Non assigné'}</span>
        </div>

        <div className="flex items-center justify-between gap-3 text-sm text-[var(--text-muted)]">
          <span className="flex min-w-0 items-center gap-2">
            <Box className="shrink-0 text-[var(--accent)]" size={15} />
            <span className="truncate">{project?.name || project?.label || (task.project && task.project.name)}</span>
          </span>
          <span className="flex shrink-0 items-center gap-1.5">
            <Clock size={14} />
            {timeAgo(task.lastActivity || task.createdAt)}
          </span>
        </div>
      </article>
    </div>
  );
};

export default TaskCard;
