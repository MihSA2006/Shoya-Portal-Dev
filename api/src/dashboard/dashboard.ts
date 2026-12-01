import { BadRequestException, Controller, Get, Injectable, Module, Query } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AccessService } from '../common/access';
import { AuthUser, CurrentUser } from '../common/auth';
import { SettingsService } from '../settings/settings';
import { ABSENCE_LABEL, AbsencesService, todayUtc, toDay, workingDays } from '../absences/absences';
import { EndpointStatus } from '../generated/prisma/enums';

export interface Alert {
  kind: 'undocumented' | 'undocumented_late' | 'drift' | 'unplanned' | 'stale_pr' | 'inactive' | 'bad_branch' | 'review';
  severity: 'info' | 'warning' | 'critical';
  message: string;
  to: string; // destinataire lisible
  projectId: number | null;
  endpointId?: number;
  taskCode?: string;
  userId?: number | null;
  since: Date | null;
}

/** Jours ouvrés écoulés entre deux instants. */
function workingDaysSince(from: Date, to = new Date()) {
  const a = new Date(`${toDay(from)}T00:00:00Z`);
  const b = new Date(`${toDay(to)}T00:00:00Z`);
  if (b <= a) return 0;
  return workingDays(new Date(a.getTime() + 86400000), b);
}

@Injectable()
export class DashboardService {
  constructor(private prisma: PrismaService, private settings: SettingsService, private absences: AbsencesService) {}

  async alerts(projectIds: number[] | null): Promise<Alert[]> {
    const s = await this.settings.all();
    const docDelay = Number(s.docDelayHours);
    const prStale = Number(s.prStaleDays);
    const inactivity = Number(s.inactivityDays);
    const absentToday = await this.absences.absentOn();
    const pf = projectIds ? { in: projectIds } : undefined;
    const out: Alert[] = [];

    const endpoints = await this.prisma.endpoint.findMany({
      where: { section: { projectId: pf }, status: { not: 'DEPRECATED' } },
      select: { id: true, method: true, path: true, status: true, prodAt: true, reviewState: true, completeness: true, openApiDrift: true, owner: { select: { id: true, name: true } }, section: { select: { projectId: true } } },
    });
    for (const e of endpoints) {
      const label = `${e.method} ${e.path}`;
      const owner = e.owner?.name ?? 'non attribué';
      if (e.status === 'IN_PROD' && e.prodAt) {
        const hours = (Date.now() - e.prodAt.getTime()) / 3600000;
        const late = hours > docDelay;
        out.push({
          kind: late ? 'undocumented_late' : 'undocumented',
          severity: late ? 'critical' : 'warning',
          message: e.completeness === 100
            ? `${label} est en production : fiche complète mais pas encore publiée (${owner})`
            : `${label} est en production sans fiche complète (${e.completeness} %, ${owner})`,
          to: late ? 'Lead dev' : 'Responsable doc',
          projectId: e.section.projectId,
          endpointId: e.id,
          userId: e.owner?.id ?? null,
          since: e.prodAt,
        });
      }
      const drift = e.openApiDrift as any;
      if (drift?.unplanned) {
        out.push({ kind: 'unplanned', severity: 'warning', message: `${label} est apparu dans Swagger sans avoir été planifié`, to: 'Lead dev', projectId: e.section.projectId, endpointId: e.id, since: e.prodAt });
      } else if (drift?.removedFromCode) {
        out.push({ kind: 'drift', severity: 'warning', message: `${label} n'existe plus dans Swagger : à déprécier ou supprimer`, to: `${owner}, responsable doc`, projectId: e.section.projectId, endpointId: e.id, userId: e.owner?.id ?? null, since: null });
      } else if (drift?.hasChanges && e.reviewState !== 'PUBLISHED') {
        const parts = [drift.added?.length ? `${drift.added.length} ajouté(s)` : '', drift.removed?.length ? `${drift.removed.length} supprimé(s)` : '', drift.changed?.length ? `${drift.changed.length} modifié(s)` : ''].filter(Boolean).join(', ');
        out.push({ kind: 'drift', severity: 'warning', message: `${label} : Swagger diffère de la fiche (paramètres ${parts})`, to: `${owner}, responsable doc`, projectId: e.section.projectId, endpointId: e.id, userId: e.owner?.id ?? null, since: null });
      }
      if (e.reviewState === 'IN_REVIEW') {
        out.push({ kind: 'review', severity: 'info', message: `${label} attend une relecture`, to: 'Responsable doc', projectId: e.section.projectId, endpointId: e.id, since: null });
      }
    }

    const tasks = await this.prisma.task.findMany({
      where: { projectId: pf, status: { in: ['IN_DEV', 'IN_TEST'] } },
      include: { assignee: { select: { id: true, name: true } }, events: { where: { type: { startsWith: 'pull_request.' } }, orderBy: { createdAt: 'desc' }, take: 1 } },
    });
    for (const t of tasks) {
      const who = t.assignee?.name ?? 'non attribuée';
      if (t.status === 'IN_TEST' && t.prNumber) {
        const opened = t.events[0]?.createdAt ?? t.updatedAt;
        const d = workingDaysSince(opened);
        if (d > prStale) out.push({ kind: 'stale_pr', severity: 'warning', message: `PR #${t.prNumber} (${t.code}) ouverte depuis ${d} jours ouvrés`, to: 'Lead dev', projectId: t.projectId, taskCode: t.code, userId: t.assignee?.id ?? null, since: opened });
      }
      if (t.status === 'IN_DEV') {
        if (t.assigneeId && absentToday.has(t.assigneeId)) continue; // personne absente : pas d'alerte
        const last = t.lastActivity ?? t.updatedAt;
        let d = workingDaysSince(last);
        if (t.assigneeId) d -= await this.absences.absentDaysBetween(t.assigneeId, last, new Date());
        if (d > inactivity) out.push({ kind: 'inactive', severity: 'warning', message: `${t.code} « ${t.title} » sans activité GitHub depuis ${d} jours ouvrés (${who})`, to: 'Lead dev', projectId: t.projectId, taskCode: t.code, userId: t.assignee?.id ?? null, since: last });
      }
    }

    const badBranches = await this.prisma.githubEvent.findMany({ where: { type: 'create', taskId: null, createdAt: { gte: new Date(Date.now() - 14 * 86400000) } }, orderBy: { createdAt: 'desc' }, take: 20 });
    const projects = await this.prisma.project.findMany({ where: { id: pf }, select: { id: true, githubRepo: true } });
    for (const ev of badBranches) {
      const p = projects.find((x) => x.githubRepo === ev.repo);
      if (!p) continue;
      out.push({ kind: 'bad_branch', severity: 'info', message: `Branche « ${ev.branch} » (${ev.actor ?? '?'}) : aucun code de tâche reconnu`, to: ev.actor ?? 'Dev concerné', projectId: p.id, since: ev.createdAt });
    }

    const rank = { critical: 0, warning: 1, info: 2 };
    return out.sort((a, b) => rank[a.severity] - rank[b.severity] || (a.since?.getTime() ?? 0) - (b.since?.getTime() ?? 0));
  }
}

@Controller('dashboard')
export class DashboardController {
  constructor(private prisma: PrismaService, private access: AccessService, private dash: DashboardService, private absences: AbsencesService) {}

  @Get()
  async overview(@CurrentUser() me: AuthUser, @Query('cycleId') cycleId?: string, @Query('projectId') projectId?: string) {
    const ids = await this.access.projectIds(me);
    const pf = ids ? { in: ids } : undefined;
    let selectedCycleId: number | undefined;
    if (cycleId !== undefined) {
      selectedCycleId = Number(cycleId);
      if (!Number.isSafeInteger(selectedCycleId) || selectedCycleId < 1) throw new BadRequestException('Cycle invalide.');
    }
    let activityProjectFilter = pf;
    if (projectId !== undefined) {
      const selectedProjectId = Number(projectId);
      if (!Number.isSafeInteger(selectedProjectId) || selectedProjectId < 1) throw new BadRequestException('Projet invalide.');
      const allowedIds = ids === null ? [selectedProjectId] : ids.filter((id) => id === selectedProjectId);
      activityProjectFilter = { in: allowedIds };
    }

    // --- Projets
    const projects = await this.prisma.project.findMany({ where: { id: pf }, orderBy: [{ order: 'asc' }, { name: 'asc' }], select: { id: true, key: true, name: true, description: true } });
    const grouped = await this.prisma.endpoint.findMany({ where: { section: { projectId: pf } }, select: { status: true, section: { select: { projectId: true } }, openApiDrift: true } });
    const projectStats = projects.map((p) => {
      const mine = grouped.filter((g) => g.section.projectId === p.id);
      const counts = Object.fromEntries((Object.values(EndpointStatus) as EndpointStatus[]).map((s) => [s, mine.filter((m) => m.status === s).length])) as Record<EndpointStatus, number>;
      const total = mine.length - counts.DEPRECATED;
      const inProgress = counts.IN_DEV + counts.IN_TEST + counts.IN_PROD;
      const unplanned = mine.filter((m) => m.status !== 'DEPRECATED' && (m.openApiDrift as any)?.unplanned).length;
      return {
        ...p,
        total,
        counts,
        docHealth: {
          completed: total ? Math.round((counts.DOCUMENTED / total) * 100) : 0,
          inProgress: total ? Math.round((inProgress / total) * 100) : 0,
          notStarted: total ? Math.max(0, 100 - Math.round((counts.DOCUMENTED / total) * 100) - Math.round((inProgress / total) * 100)) : 0,
        },
        documentedPct: total ? Math.round((counts.DOCUMENTED / total) * 100) : 0,
        designFirstPct: total ? Math.round(((total - unplanned) / total) * 100) : null,
      };
    });

    const cycles = await this.prisma.cycle.findMany({
      orderBy: { number: 'desc' },
      select: { id: true, number: true, startDate: true, endDate: true },
    });
    const now = new Date();
    const currentCycle = cycles.find((item) => item.startDate <= now && item.endDate >= now) ?? cycles[0] ?? null;

    // --- Cycle
    const cycle = selectedCycleId !== undefined
      ? await this.prisma.cycle.findUnique({ where: { id: selectedCycleId } })
      : ((await this.prisma.cycle.findFirst({ where: { startDate: { lte: now }, endDate: { gte: now } } })) ?? (await this.prisma.cycle.findFirst({ orderBy: { number: 'desc' } })));
    if (selectedCycleId !== undefined && !cycle) throw new BadRequestException('Cycle introuvable.');
    let cycleStats = null;
    if (cycle) {
      const tasks = await this.prisma.task.findMany({ where: { cycleId: cycle.id, projectId: pf }, select: { status: true } });
      const totalWeeks = Math.max(1, Math.round((cycle.endDate.getTime() - cycle.startDate.getTime()) / (7 * 86400000)));
      const week = Math.min(totalWeeks, Math.max(1, Math.floor((now.getTime() - cycle.startDate.getTime()) / (7 * 86400000)) + 1));
      cycleStats = {
        id: cycle.id,
        number: cycle.number,
        goal: cycle.goal,
        startDate: toDay(cycle.startDate),
        endDate: toDay(cycle.endDate),
        week: now < cycle.startDate ? 0 : week,
        totalWeeks,
        weeksLeft: Math.max(0, Math.ceil((cycle.endDate.getTime() - now.getTime()) / (7 * 86400000))),
        tasks: tasks.length,
        done: tasks.filter((t) => t.status === 'DONE').length,
        byStatus: ['TODO', 'IN_DEV', 'IN_TEST', 'MERGED', 'DONE'].map((s) => ({ status: s, count: tasks.filter((t) => t.status === s).length })),
      };
    }

    const projectTasks = await this.prisma.task.findMany({
      where: { projectId: pf, ...(cycle ? { cycleId: cycle.id } : {}) },
      select: { projectId: true, status: true, prNumber: true },
    });
    const projectsWithTasks = projectStats.map((project) => {
      const tasks = projectTasks.filter((task) => task.projectId === project.id);
      return {
        ...project,
        activeTasks: tasks.filter((task) => ['IN_DEV', 'IN_TEST', 'MERGED'].includes(task.status)).length,
        openPullRequests: tasks.filter((task) => task.status === 'IN_TEST' && task.prNumber !== null).length,
      };
    });

    // --- Personnes (pas de classement : voir et débloquer)
    const absentToday = await this.absences.absentOn();
    const users = await this.prisma.user.findMany({
      where: { active: true, role: { code: { in: ['ADMIN', 'LEAD', 'DEV', 'DOC'] } } },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, role: true, githubLogin: true },
    });
    const activeTasks = await this.prisma.task.findMany({ where: { projectId: pf, ...(cycle ? { cycleId: cycle.id } : {}), status: { in: ['IN_DEV', 'IN_TEST', 'MERGED'] } }, select: { code: true, title: true, status: true, branch: true, prNumber: true, prUrl: true, projectId: true, assigneeId: true, lastActivity: true } });
    const lastActs = await this.prisma.activity.groupBy({ by: ['actorId'], _max: { createdAt: true }, where: { actorId: { not: null }, type: { not: { startsWith: 'audit.' } } } });
    const people = users.map((u) => {
      const t = activeTasks.filter((x) => x.assigneeId === u.id);
      const a = absentToday.get(u.id);
      return {
        id: u.id,
        name: u.name,
        role: u.role?.code ?? 'DEV',
        githubLogin: u.githubLogin,
        tasks: t.map((x) => ({ code: x.code, title: x.title, status: x.status, projectId: x.projectId })),
        branches: t.filter((x) => x.branch).map((x) => x.branch),
        openPrs: t.filter((x) => x.status === 'IN_TEST' && x.prNumber).map((x) => ({ number: x.prNumber, url: x.prUrl, code: x.code })),
        lastActivity: lastActs.find((l) => l.actorId === u.id)?._max.createdAt ?? null,
        absent: a ? { until: toDay(a.endDate), halfDay: a.halfDay, label: me.role === 'ADMIN' || me.role === 'LEAD' || u.id === me.id ? ABSENCE_LABEL[a.type] : 'Absent' } : null,
      };
    });

    // --- Avancement par semaine (8 dernières semaines)
    const weeks: {
      week: string;
      prod: number;
      documented: number;
      byProject: { projectId: number; prod: number; documented: number }[];
    }[] = [];
    const monday = new Date(todayUtc());
    monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
    const since = new Date(monday.getTime() - 7 * 7 * 86400000);
    const moved = await this.prisma.endpoint.findMany({ where: { section: { projectId: pf }, OR: [{ prodAt: { gte: since } }, { documentedAt: { gte: since } }] }, select: { prodAt: true, documentedAt: true, section: { select: { projectId: true } } } });
    for (let i = 7; i >= 0; i--) {
      const start = new Date(monday.getTime() - i * 7 * 86400000);
      const end = new Date(start.getTime() + 7 * 86400000);
      const inWeek = (d: Date | null) => !!d && d >= start && d < end;
      const current = moved.filter((item) => inWeek(item.prodAt));
      const docs = moved.filter((item) => inWeek(item.documentedAt));
      weeks.push({
        week: toDay(start),
        prod: current.length,
        documented: docs.length,
        byProject: projects.map((project) => ({
          projectId: project.id,
          prod: current.filter((item) => item.section.projectId === project.id).length,
          documented: docs.filter((item) => item.section.projectId === project.id).length,
        })),
      });
    }

    const activityRows = await this.prisma.activity.findMany({
      where: { projectId: activityProjectFilter, NOT: { type: { startsWith: 'audit.' } } },
      orderBy: { createdAt: 'desc' },
      take: 8,
      select: { id: true, type: true, message: true, projectId: true, createdAt: true, actor: { select: { name: true } } },
    });
    const projectNames = new Map(projects.map((project) => [project.id, project.name]));
    const activity = activityRows.map((item) => ({
      id: item.id,
      type: item.type,
      message: item.message,
      projectId: item.projectId,
      projectName: item.projectId ? projectNames.get(item.projectId) ?? null : null,
      actorName: item.actor?.name ?? null,
      createdAt: item.createdAt,
    }));

    const alerts = await this.dash.alerts(ids);
    return {
      projects: projectsWithTasks,
      cycles,
      cycle: cycleStats,
      currentCycleId: currentCycle?.id ?? null,
      people,
      weekly: weeks,
      activity,
      alerts,
      absentToday: people.filter((p) => p.absent).map((p) => ({ id: p.id, name: p.name, ...p.absent })),
    };
  }

  @Get('alerts')
  async alerts(@CurrentUser() me: AuthUser) {
    return this.dash.alerts(await this.access.projectIds(me));
  }
}

@Module({ providers: [DashboardService], controllers: [DashboardController], exports: [DashboardService] })
export class DashboardModule {}
