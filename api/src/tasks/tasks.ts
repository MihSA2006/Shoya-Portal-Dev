import { Body, Controller, Delete, Get, HttpCode, Module, Param, Patch, Post, Query } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ActivityService } from '../activity/activity';
import { AccessService } from '../common/access';
import { AuthUser, CurrentUser, Roles } from '../common/auth';
import { day, found, int, need, oneOf, str } from '../common/http';
import { TaskStatus } from '../generated/prisma/enums';
import { RequirePermission } from '../permissions/require-permission.decorator';

const STATUSES = Object.values(TaskStatus) as TaskStatus[];
export const TASK_LABEL: Record<TaskStatus, string> = { TODO: 'À faire', IN_DEV: 'En développement', IN_TEST: 'En test', MERGED: 'Code fusionné', DONE: 'Terminée' };

function parseAcceptanceCriteria(value: unknown) {
  need(Array.isArray(value), 'Les sous-tâches doivent être une liste');
  const ids = new Set<string>();
  return value.map((item, index) => {
    need(typeof item === 'object' && item !== null && !Array.isArray(item), 'Sous-tâche invalide');
    const criterion = item as Record<string, unknown>;
    const text = str(criterion.text, 'Titre de la sous-tâche', { max: 255 }) ?? '';
    need(text.length > 0, 'Le titre de la sous-tâche est obligatoire');
    need(criterion.done === undefined || typeof criterion.done === 'boolean', 'État de sous-tâche invalide');
    need(criterion.autoChecked === undefined || typeof criterion.autoChecked === 'boolean', 'État de validation automatique invalide');
    const id = criterion.id == null || criterion.id === ''
      ? undefined
      : str(criterion.id, 'Identifiant de sous-tâche', { max: 191 });
    if (id) {
      need(!ids.has(id), 'Chaque sous-tâche doit avoir un identifiant unique');
      ids.add(id);
    }
    const description = criterion.description == null
      ? null
      : str(criterion.description, 'Description de la sous-tâche', { optional: true, max: 5000 })?.trim() || null;

    return {
      ...(id ? { id } : {}),
      text,
      description,
      done: criterion.done === true,
      autoChecked: criterion.autoChecked === true,
      order: index,
    };
  });
}

const TASK_INCLUDE = {
  project: { select: { id: true, key: true, name: true, githubRepo: true } },
  assignee: { select: { id: true, name: true } },
  cycle: { select: { id: true, number: true } },
  acceptanceCriteria: { orderBy: { order: 'asc' as const } },
  endpoints: { include: { endpoint: { select: { id: true, method: true, path: true, title: true, status: true, completeness: true } } } },
};

/** Lecture simple d'un CSV (export Notion) : gère guillemets et retours à la ligne. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const src = text.replace(/^﻿/, '');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',' || ch === ';') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim())) rows.push(row);
  return rows;
}

@Controller()
export class TasksController {
  constructor(private prisma: PrismaService, private access: AccessService, private activity: ActivityService) {}

  // ----- Cycles de 6 semaines -----
  @Get('cycles')
  cycles() {
    return this.prisma.cycle.findMany({ orderBy: { number: 'desc' }, include: { _count: { select: { tasks: true } } } });
  }

  @Get('cycles/current')
  async current() {
    const now = new Date();
    return (
      (await this.prisma.cycle.findFirst({ where: { startDate: { lte: now }, endDate: { gte: now } }, orderBy: { number: 'desc' } })) ??
      (await this.prisma.cycle.findFirst({ orderBy: { number: 'desc' } }))
    );
  }

  @Post('cycles')
  @Roles('ADMIN', 'LEAD')
  @RequirePermission('cycles.create', 'Créer un cycle')
  async createCycle(@CurrentUser() me: AuthUser, @Body() b: Record<string, unknown>) {
    const startDate = day(b.startDate, 'Date de début');
    const endDate = b.endDate ? day(b.endDate, 'Date de fin') : new Date(startDate.getTime() + 41 * 86400000);
    need(endDate > startDate, 'La fin doit être après le début');
    const last = await this.prisma.cycle.findFirst({ orderBy: { number: 'desc' } });
    const number = b.number ? int(b.number, 'Numéro') : (last?.number ?? 0) + 1;
    need(!(await this.prisma.cycle.findUnique({ where: { number } })), `Le cycle ${number} existe déjà`);
    const c = await this.prisma.cycle.create({ data: { number, startDate, endDate, goal: str(b.goal, 'Objectif', { optional: true }) } });
    await this.activity.log({ type: 'cycle.created', message: `${me.name} a ouvert le cycle ${c.number}`, actorId: me.id });
    return c;
  }

  @Patch('cycles/:id')
  @Roles('ADMIN', 'LEAD')
  @RequirePermission('cycles.update', 'Modifier un cycle')
  updateCycle(@Param('id') id: string, @Body() b: Record<string, unknown>) {
    return this.prisma.cycle.update({
      where: { id: int(id, 'id') },
      data: {
        startDate: b.startDate ? day(b.startDate, 'Date de début') : undefined,
        endDate: b.endDate ? day(b.endDate, 'Date de fin') : undefined,
        goal: b.goal !== undefined ? str(b.goal, 'Objectif', { optional: true }) ?? null : undefined,
      },
    });
  }

  // ----- Tâches -----
  @Get('tasks')
  async list(@CurrentUser() me: AuthUser, @Query() q: Record<string, string>) {
    const ids = await this.access.projectIds(me);
    return this.prisma.task.findMany({
      where: {
        projectId: q.projectId ? Number(q.projectId) : ids ? { in: ids } : undefined,
        cycleId: q.cycleId ? Number(q.cycleId) : undefined,
        assigneeId: q.assigneeId ? Number(q.assigneeId) : undefined,
        status: q.status ? oneOf(q.status, STATUSES, 'Statut') : undefined,
      },
      include: TASK_INCLUDE,
      orderBy: [{ updatedAt: 'desc' }],
      take: 500,
    });
  }

  @Get('tasks/:code')
  async get(@CurrentUser() me: AuthUser, @Param('code') code: string) {
    const t = found(await this.prisma.task.findUnique({ where: { code: code.toUpperCase() }, include: { ...TASK_INCLUDE, events: { orderBy: { createdAt: 'desc' }, take: 30 } } }), 'Tâche');
    await this.access.assertProject(me, t.projectId);
    return t;
  }

  @Post('tasks')
  @Roles('ADMIN', 'LEAD')
  @RequirePermission('tasks.create', 'Créer une tâche')
  async create(@CurrentUser() me: AuthUser, @Body() b: Record<string, unknown>) {
    const project = found(await this.prisma.project.findUnique({ where: { id: int(b.projectId, 'Projet') } }), 'Projet');
    await this.access.assertProject(me, project.id);
    const task = await this.createTask(project, {
      title: str(b.title, 'Titre')!,
      description: str(b.description, 'Description', { optional: true }) ?? null,
      cycleId: b.cycleId ? int(b.cycleId, 'Cycle') : null,
      assigneeId: b.assigneeId ? int(b.assigneeId, 'Assigné') : null,
    });
    await this.activity.log({ type: 'task.created', message: `${me.name} a créé ${task.code} « ${task.title} »${task.assignee ? ` pour ${task.assignee.name}` : ''}`, actorId: me.id, projectId: project.id });
    return task;
  }

  private async createTask(project: { id: number; key: string }, data: { title: string; description: string | null; cycleId: number | null; assigneeId: number | null; status?: TaskStatus }) {
    const existing = await this.prisma.task.findMany({ where: { projectId: project.id }, select: { code: true } });
    const max = existing.reduce((m, t) => Math.max(m, Number(t.code.split('-').pop()) || 0), 0);
    return this.prisma.task.create({ data: { ...data, projectId: project.id, code: `${project.key}-${max + 1}` }, include: TASK_INCLUDE });
  }

  @Patch('tasks/:code')
  @Roles('ADMIN', 'LEAD')
  @RequirePermission('tasks.update', 'Modifier une tâche')
  async update(@CurrentUser() me: AuthUser, @Param('code') code: string, @Body() b: Record<string, unknown>) {
    const t = found(await this.prisma.task.findUnique({ where: { code: code.toUpperCase() } }), 'Tâche');
    await this.access.assertProject(me, t.projectId);
    const status = b.status !== undefined ? oneOf(b.status, STATUSES, 'Statut') : undefined;
    const updated = await this.prisma.task.update({
      where: { id: t.id },
      data: {
        title: b.title !== undefined ? str(b.title, 'Titre') : undefined,
        description: b.description !== undefined ? str(b.description, 'Description', { optional: true }) ?? null : undefined,
        cycleId: b.cycleId !== undefined ? (b.cycleId ? int(b.cycleId, 'Cycle') : null) : undefined,
        assigneeId: b.assigneeId !== undefined ? (b.assigneeId ? int(b.assigneeId, 'Assigné') : null) : undefined,
        acceptanceCriteria: b.acceptanceCriteria !== undefined
          ? {
              deleteMany: {},
              create: parseAcceptanceCriteria(b.acceptanceCriteria),
            }
          : undefined,
        status,
      },
      include: TASK_INCLUDE,
    });
    if (status && status !== t.status) await this.activity.log({ type: 'task.status_forced', message: `${me.name} a passé ${t.code} en « ${TASK_LABEL[status]} » (manuel)`, actorId: me.id, projectId: t.projectId });
    return updated;
  }

  @Patch('tasks/:code/subtasks')
  async updateSubtasks(@CurrentUser() me: AuthUser, @Param('code') code: string, @Body() b: Record<string, unknown>) {
    const t = found(await this.prisma.task.findUnique({ where: { code: code.toUpperCase() } }), 'Tâche');
    await this.access.assertProject(me, t.projectId);
    return this.prisma.task.update({
      where: { id: t.id },
      data: {
        acceptanceCriteria: {
          deleteMany: {},
          create: parseAcceptanceCriteria(b.acceptanceCriteria),
        },
      },
      include: TASK_INCLUDE,
    });
  }

  @Delete('tasks/:code')
  @Roles('ADMIN', 'LEAD')
  @RequirePermission('tasks.delete', 'Supprimer une tâche')
  async remove(@CurrentUser() me: AuthUser, @Param('code') code: string) {
    const t = found(await this.prisma.task.findUnique({ where: { code: code.toUpperCase() } }), 'Tâche');
    await this.access.assertProject(me, t.projectId);
    await this.prisma.task.delete({ where: { id: t.id } });
    await this.activity.log({ type: 'audit.task_deleted', message: `${me.name} a supprimé la tâche ${t.code}`, actorId: me.id, projectId: t.projectId });
    return { ok: true };
  }

  /**
   * Import unique depuis Notion (Exporter → Markdown & CSV).
   * Colonnes reconnues : Name/Nom/Titre, Status/Statut, Assign/Assignee/Assigné, Description.
   */
  @Post('tasks/import')
  @Roles('ADMIN')
  @RequirePermission('tasks.import', 'Importer des tâches depuis un fichier CSV')
  @HttpCode(200)
  async importCsv(@CurrentUser() me: AuthUser, @Body() b: Record<string, unknown>) {
    const project = found(await this.prisma.project.findUnique({ where: { id: int(b.projectId, 'Projet') } }), 'Projet');
    const rows = parseCsv(str(b.csv, 'Fichier CSV', { max: 2_000_000 })!);
    need(rows.length >= 2, 'Le fichier ne contient aucune ligne');
    const header = rows[0].map((h) => h.trim().toLowerCase());
    const col = (...names: string[]) => header.findIndex((h) => names.includes(h));
    const iTitle = col('name', 'nom', 'titre', 'title', 'tâche', 'tache', 'task');
    need(iTitle >= 0, 'Colonne du titre introuvable (Name, Nom ou Titre)');
    const iStatus = col('status', 'statut', 'état', 'etat');
    const iAssignee = col('assign', 'assignee', 'assigné', 'assigne', 'assigned to', 'responsable');
    const iDesc = col('description', 'notes');
    const users = await this.prisma.user.findMany({ select: { id: true, name: true, email: true } });
    const findUser = (v: string) => {
      const n = v.trim().toLowerCase();
      if (!n) return null;
      return users.find((u) => u.name.toLowerCase() === n || u.email.toLowerCase() === n || u.name.toLowerCase().split(' ')[0] === n.split(' ')[0])?.id ?? null;
    };
    const mapStatus = (v: string): TaskStatus => {
      const s = v.toLowerCase();
      if (/(done|termin|fini|complet)/.test(s)) return 'DONE';
      if (/(review|test|revue)/.test(s)) return 'IN_TEST';
      if (/(progress|cours|doing|dev)/.test(s)) return 'IN_DEV';
      return 'TODO';
    };
    let created = 0;
    let skipped = 0;
    for (const r of rows.slice(1)) {
      const title = r[iTitle]?.trim();
      if (!title) continue;
      const status = iStatus >= 0 ? mapStatus(r[iStatus] ?? '') : 'TODO';
      if (status === 'DONE' && b.skipDone !== false) { skipped++; continue; }
      await this.createTask(project, {
        title: title.slice(0, 250),
        description: iDesc >= 0 ? r[iDesc]?.trim() || null : null,
        cycleId: b.cycleId ? int(b.cycleId, 'Cycle') : null,
        assigneeId: iAssignee >= 0 ? findUser(r[iAssignee] ?? '') : null,
        status,
      });
      created++;
    }
    await this.activity.log({ type: 'task.imported', message: `${me.name} a importé ${created} tâches depuis Notion dans ${project.name}`, actorId: me.id, projectId: project.id });
    return { created, skipped };
  }
}

@Module({ controllers: [TasksController] })
export class TasksModule {}
