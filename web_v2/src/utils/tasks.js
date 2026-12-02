import { normalizeTaskStatus } from '../constants/tasks';

const rtf = new Intl.RelativeTimeFormat('fr', { numeric: 'auto' });

export const getInitials = (name = '') =>
  name
    .replace(/[^\p{L}\s_]/gu, '')
    .split(/[\s_]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

export const timeAgo = (dateInput) => {
  if (!dateInput) return '—';
  const time = typeof dateInput === 'number' ? dateInput : new Date(dateInput).getTime();
  if (Number.isNaN(time)) return '—';
  const diff = (time - Date.now()) / 1000;
  for (const [unit, seconds] of [['day', 86400], ['hour', 3600], ['minute', 60]]) {
    if (Math.abs(diff) >= seconds) return rtf.format(Math.round(diff / seconds), unit);
  }
  return "à l'instant";
};

export const filterTasks = (tasks, { project, assignee, cycle, status }) =>
  tasks.filter((task) => {
    const taskStatus = normalizeTaskStatus(task.status);
    const filterStatus = status ? normalizeTaskStatus(status) : 'all';

    const matchProject = project === 'all' || String(task.projectId) === String(project);
    const matchAssignee = assignee === 'all' || (assignee === 'unassigned' ? !task.assigneeId : String(task.assigneeId) === String(assignee));
    const matchCycle = cycle === 'all' || (cycle === 'nocycle' ? !task.cycleId : String(task.cycleId) === String(cycle));
    const matchStatus = filterStatus === 'all' || taskStatus === filterStatus;

    return matchProject && matchAssignee && matchCycle && matchStatus;
  });

export const groupByStatus = (tasks, statuses) =>
  Object.fromEntries(
    statuses.map((s) => [
      s.id,
      tasks.filter((t) => normalizeTaskStatus(t.status) === normalizeTaskStatus(s.id)),
    ])
  );

// Construit la prochaine clé de tâche à partir du préfixe et des tâches réelles du projet.
export const nextTaskKey = (tasks, project) => {
  const max = tasks
    .filter((t) => String(t.projectId) === String(project.id))
    .reduce((acc, t) => Math.max(acc, Number((t.code || t.key || '').split('-').pop()) || 0), 0);
  return `${project.key}-${max + 1}`;
};

// Déplace une tâche dans une colonne, avant `beforeId` (sinon à la fin).
export const moveTask = (tasks, id, status, beforeId = null) => {
  const task = tasks.find((t) => t.id === id);
  if (!task || beforeId === id) return tasks;

  const rest = tasks.filter((t) => t.id !== id);
  const moved = { ...task, status: normalizeTaskStatus(status) };
  const index = beforeId ? rest.findIndex((t) => t.id === beforeId) : -1;

  if (index === -1) return [...rest, moved];
  rest.splice(index, 0, moved);
  return rest;
};

export const formatDateTime = (dateInput) => {
  if (!dateInput) return '—';
  const date = typeof dateInput === 'number' ? new Date(dateInput) : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short' }).format(date);
};

// Avancement du cycle (0–100) selon la date du jour.
export const cycleProgress = (cycle) => {
  if (!cycle) return 0;
  const start = new Date(cycle.startsAt || cycle.startDate).getTime();
  const end = new Date(cycle.endsAt || cycle.endDate).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return 0;
  return Math.round(Math.min(1, Math.max(0, (Date.now() - start) / (end - start))) * 100);
};
