import { CheckCircle2, FileText, GitBranch, GitMerge, Layers, Server } from 'lucide-react';
import { KPI_DEFS, PROJECT_ICONS } from '../constants/dashboard';

const sum = (items, getter) => items.reduce((total, item) => total + getter(item), 0);

function relativeTime(value) {
  if (!value) return '';
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
}

function activityIcon(type = '') {
  if (type.includes('merged')) return GitMerge;
  if (type.includes('published') || type.startsWith('endpoint.')) return FileText;
  if (type.includes('pr_') || type.includes('pull_request')) return GitBranch;
  if (type.includes('task.') || type.includes('completed')) return CheckCircle2;
  return Layers;
}

function projectStatus(documentedPct) {
  if (documentedPct < 50) return 'at_risk';
  if (documentedPct < 80) return 'in_progress';
  return 'on_track';
}

export function buildDashboardView(data, projectId = '') {
  const projects = (data?.projects ?? []).map((project, index) => {
    const counts = project.counts ?? {};
    const total = project.total ?? 0;
    const documentedPct = project.documentedPct ?? 0;
    return {
      id: String(project.id),
      name: project.name,
      description: project.description || project.key,
      icon: PROJECT_ICONS[index % PROJECT_ICONS.length] ?? Server,
      endpoints: { done: total, total },
      production: { done: (counts.IN_PROD ?? 0) + (counts.DOCUMENTED ?? 0), total },
      documented: { done: counts.DOCUMENTED ?? 0, total },
      docHealth: project.docHealth ?? { completed: documentedPct, inProgress: 0 },
      status: projectStatus(documentedPct),
      pullRequests: project.openPullRequests ?? 0,
      tasks: project.activeTasks ?? 0,
      projectId: project.id,
    };
  });
  const selectedProjects = projectId ? projects.filter((project) => project.id === String(projectId)) : projects;
  const endpointCount = sum(selectedProjects, (project) => project.documented.total);
  const completed = endpointCount
    ? Math.round((sum(selectedProjects, (project) => project.documented.done) / endpointCount) * 100)
    : 0;
  const inProgress = selectedProjects.length
    ? Math.round(sum(selectedProjects, (project) => project.docHealth.inProgress * project.documented.total)
      / (sum(selectedProjects, (project) => project.documented.total) || 1))
    : 0;

  const kpiValues = {
    projects: selectedProjects.length,
    endpoints: sum(selectedProjects, (project) => project.endpoints.done),
    production: sum(selectedProjects, (project) => project.production.done),
    documentation: completed,
    pullRequests: sum(selectedProjects, (project) => project.pullRequests),
    tasks: sum(selectedProjects, (project) => project.tasks),
  };
  const kpis = KPI_DEFS.map((definition) => ({ ...definition, value: kpiValues[definition.id] }));
  const included = (item) => !projectId || String(item.projectId) === String(projectId);

  const activity = (data?.activity ?? []).filter(included).map((item) => ({
    id: item.id,
    icon: activityIcon(item.type),
    tone: item.type.includes('published') ? 'lead' : 'accent',
    title: item.message,
    subtitle: [item.projectName, item.actorName].filter(Boolean).join(' · ') || item.type,
    time: relativeTime(item.createdAt),
    to: item.type.startsWith('endpoint.') ? '/documentation' : '/tasks',
  }));
  const alerts = (data?.alerts ?? []).filter(included).map((alert) => ({
    id: `${alert.kind}-${alert.endpointId ?? alert.taskCode ?? alert.since ?? alert.message}`,
    severity: alert.severity === 'critical' ? 'high' : alert.severity === 'warning' ? 'medium' : 'info',
    title: alert.message,
    subtitle: alert.to,
    time: relativeTime(alert.since),
    timestamp: alert.since ? new Date(alert.since).getTime() : null,
    to: alert.endpointId ? '/documentation' : alert.taskCode ? '/tasks' : '/administration/alert-thresholds',
    projectId: alert.projectId,
  }));
  const people = (data?.people ?? []).map((person) => ({
    ...person,
    tasks: (person.tasks ?? []).filter((task) => !projectId || String(task.projectId) === String(projectId)),
  })).filter((person) => !projectId || person.tasks.length > 0);
  const weekly = (data?.weekly ?? []).map((item) => {
    if (!projectId || !item.byProject) return item;
    const selected = item.byProject.filter((project) => String(project.projectId) === String(projectId));
    return {
      ...item,
      prod: sum(selected, (project) => project.prod),
      documented: sum(selected, (project) => project.documented),
    };
  });

  return {
    projects,
    kpis,
    cycle: data?.cycle ?? null,
    cycles: data?.cycles ?? [],
    currentCycleId: data?.currentCycleId ? String(data.currentCycleId) : '',
    weekly,
    health: { completed, inProgress, notStarted: Math.max(0, 100 - completed - inProgress) },
    activity,
    alerts,
    people,
  };
}
