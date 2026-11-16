import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, Global, HttpCode, Module, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ActivityService } from '../activity/activity';
import { AccessService, EDITORS, PUBLISHERS } from '../common/access';
import { AuthUser, CurrentUser, Roles } from '../common/auth';
import { found, int, need, oneOf, str } from '../common/http';
import { findSecrets } from '../common/secrets';
import { EndpointStatus, ExampleKind, HttpMethod } from '../generated/prisma/enums';
import { LifecycleService, STATUS_LABEL, completeness } from './lifecycle';
import { LOCATIONS, ParamInput, paramsFromJson, validateParams } from './params';
import { RequirePermission } from '../permissions/require-permission.decorator';

const METHODS = Object.values(HttpMethod) as HttpMethod[];
const KINDS = Object.values(ExampleKind) as ExampleKind[];
const STATUSES = Object.values(EndpointStatus) as EndpointStatus[];

export const ENDPOINT_INCLUDE = {
  section: { select: { id: true, name: true, projectId: true, project: { select: { id: true, key: true, name: true } } } },
  owner: { select: { id: true, name: true } },
  params: { orderBy: { order: 'asc' as const } },
  examples: { orderBy: { order: 'asc' as const } },
  errorCodes: { orderBy: { code: 'asc' as const } },
  tasks: { include: { task: { select: { id: true, code: true, title: true, status: true, prUrl: true, prNumber: true } } } },
  _count: { select: { comments: { where: { resolved: false } }, versions: true } },
};

/** Transforme la liste plate des paramètres en arborescence. */
export function paramTree<T extends { id: number; parentId: number | null }>(rows: T[]): (T & { children: unknown[] })[] {
  const map = new Map<number, T & { children: unknown[] }>();
  rows.forEach((r) => map.set(r.id, { ...r, children: [] }));
  const roots: (T & { children: unknown[] })[] = [];
  for (const r of map.values()) {
    if (r.parentId && map.has(r.parentId)) map.get(r.parentId)!.children.push(r);
    else roots.push(r);
  }
  return roots;
}

export function shapeEndpoint(e: any) {
  const c = completeness(e);
  return { ...e, params: paramTree(e.params), missing: c.missing, statusLabel: STATUS_LABEL[e.status as EndpointStatus] };
}

function normalizePath(p: string) {
  const path = p.trim().replace(/\s+/g, '');
  need(path.startsWith('/'), "L'URL doit commencer par /");
  return path.replace(/\/+$/, '') || '/';
}

@Controller('endpoints')
export class EndpointsController {
  constructor(private prisma: PrismaService, private access: AccessService, private activity: ActivityService, private life: LifecycleService) {}

  @Get()
  async list(
    @CurrentUser() me: AuthUser,
    @Query('projectId') projectId?: string,
    @Query('sectionId') sectionId?: string,
    @Query('status') status?: string,
    @Query('method') method?: string,
    @Query('q') q?: string,
  ) {
    const ids = await this.access.projectIds(me);
    const pid = projectId ? int(projectId, 'projectId') : undefined;
    if (pid) await this.access.assertProject(me, pid);
    const sid = sectionId ? int(sectionId, 'sectionId') : undefined;
    const term = q ? q.trim().slice(0, 100) : '';

    const where: any = {
      section: {
        ...(pid ? { projectId: pid } : ids ? { projectId: { in: ids } } : {}),
        ...(sid ? { id: sid } : {}),
      },
      ...(status && status !== 'all' ? { status: status as EndpointStatus } : {}),
      ...(method && method !== 'all' ? { method: method as HttpMethod } : {}),
      ...(term
        ? {
            OR: [
              { title: { contains: term } },
              { path: { contains: term } },
              { description: { contains: term } },
              { section: { name: { contains: term } } },
            ],
          }
        : {}),
    };

    const endpoints = await this.prisma.endpoint.findMany({
      where,
      include: ENDPOINT_INCLUDE,
      orderBy: [{ section: { projectId: 'asc' } }, { section: { order: 'asc' } }, { order: 'asc' }],
    });

    return endpoints.map(shapeEndpoint);
  }

  @Get(':id')
  async get(@CurrentUser() me: AuthUser, @Param('id') id: string) {
    const eid = int(id, 'id');
    await this.access.assertEndpoint(me, eid);
    return shapeEndpoint(found(await this.prisma.endpoint.findUnique({ where: { id: eid }, include: ENDPOINT_INCLUDE }), 'Endpoint'));
  }

  /** Conception d'abord : la fiche est créée « Planifié » avant le code. */
  @Post()
  @Roles(...EDITORS)
  @RequirePermission('endpoints.create', 'Créer une fiche endpoint')
  async create(@CurrentUser() me: AuthUser, @Body() b: Record<string, unknown>) {
    let sectionId: number;
    let projectId: number;

    if (b.sectionId !== undefined && b.sectionId !== null && b.sectionId !== '') {
      sectionId = int(b.sectionId, 'Section');
      const section = found(await this.prisma.section.findUnique({ where: { id: sectionId }, include: { project: true } }), 'Section');
      projectId = section.projectId;
      await this.access.assertProject(me, projectId);
    } else if (b.projectId !== undefined && (b.section || b.sectionName)) {
      projectId = int(b.projectId, 'Projet');
      await this.access.assertProject(me, projectId);
      const sName = str(b.section || b.sectionName, 'Nom de section')!;
      let section = await this.prisma.section.findFirst({ where: { projectId, name: sName } });
      if (!section) {
        const count = await this.prisma.section.count({ where: { projectId } });
        section = await this.prisma.section.create({ data: { projectId, name: sName, order: count } });
      }
      sectionId = section.id;
    } else {
      throw new BadRequestException('Section ou Projet requis');
    }

    const method = oneOf(b.method, METHODS, 'Méthode');
    const path = normalizePath(str(b.path, 'URL')!);
    const version = str(b.version, 'Version', { optional: true }) ?? 'v1';
    need(!(await this.prisma.endpoint.findFirst({ where: { sectionId, method, path, version } })), 'Cet endpoint existe déjà dans cette section');

    const statusVal = b.status && STATUSES.includes(b.status as any) ? (b.status as EndpointStatus) : EndpointStatus.PLANNED;

    const e = await this.prisma.endpoint.create({
      data: {
        sectionId,
        method,
        path,
        version,
        title: str(b.title || b.name, 'Titre')!,
        description: str(b.description, 'Description', { optional: true }),
        authRequired: str(b.authRequired || b.auth, 'Authentification', { optional: true }),
        status: statusVal,
        ownerId: b.ownerId ? int(b.ownerId, 'Responsable') : me.role === 'DEV' ? me.id : null,
        order: await this.prisma.endpoint.count({ where: { sectionId } }),
        tasks: Array.isArray(b.taskIds)
          ? { create: (b.taskIds as unknown[]).map((t) => ({ taskId: int(t, 'Tâche') })) }
          : b.taskId
          ? { create: [{ taskId: int(b.taskId, 'Tâche') }] }
          : undefined,
      },
    });

    // Paramètres (HEADER, QUERY, PATH, BODY, RESPONSE)
    if (Array.isArray(b.params) && b.params.length > 0) {
      const params = validateParams(b.params);
      const insert = async (list: ParamInput[], parentId: number | null) => {
        for (const [i, p] of list.entries()) {
          const row = await this.prisma.parameter.create({
            data: { endpointId: e.id, parentId, order: i, location: p.location, name: p.name, type: p.type, required: !!p.required, defaultValue: p.defaultValue, constraints: p.constraints, description: p.description },
          });
          if (p.children?.length) await insert(p.children.map((c) => ({ ...c, location: p.location })), row.id);
        }
      };
      await insert(params, null);
    }

    // Exemples
    if (Array.isArray(b.examples) && b.examples.length > 0) {
      for (const [i, x] of (b.examples as Record<string, unknown>[]).entries()) {
        const kind = oneOf(x.kind, KINDS, "Type d'exemple");
        const raw = str(x.body, 'Contenu JSON', { max: 200000 })!;
        let pretty = raw;
        try { pretty = JSON.stringify(JSON.parse(raw), null, 2); } catch {}
        const httpStatus = x.httpStatus !== undefined && x.httpStatus !== null && x.httpStatus !== '' ? int(x.httpStatus, 'Code HTTP') : null;
        await this.prisma.example.create({
          data: { endpointId: e.id, kind, order: i, title: str(x.title, 'Titre', { optional: true, max: 200 }) ?? null, httpStatus, body: pretty },
        });
      }
    }

    // Codes d'erreur
    if (Array.isArray(b.errorCodes) && b.errorCodes.length > 0) {
      for (const ec of b.errorCodes as Record<string, unknown>[]) {
        const code = str(ec.code, 'Code');
        const message = str(ec.title || ec.message, 'Message') || 'Erreur';
        if (code) {
          await this.prisma.errorCode.create({
            data: {
              projectId,
              endpointId: e.id,
              code,
              message,
              explanation: str(ec.description || ec.explanation, 'Explication', { optional: true }),
            },
          });
        }
      }
    }

    await this.life.refresh(e.id);
    await this.activity.log({ type: 'endpoint.created', message: `${me.name} a planifié ${method} ${path}`, actorId: me.id, projectId, data: { endpointId: e.id } });
    return this.get(me, String(e.id));
  }

  @Patch(':id')
  @Roles(...EDITORS)
  @RequirePermission('endpoints.update', 'Modifier une fiche endpoint')
  async update(@CurrentUser() me: AuthUser, @Param('id') id: string, @Body() b: Record<string, unknown>) {
    const eid = int(id, 'id');
    await this.access.assertCanEditEndpoint(me, eid);
    const current = found(await this.prisma.endpoint.findUnique({ where: { id: eid } }), 'Endpoint');
    if (b.status !== undefined) {
      if (!['ADMIN', 'LEAD'].includes(me.role)) throw new ForbiddenException('Le statut est calculé automatiquement ; seuls admin et lead peuvent le forcer');
    }
    if (b.sectionId !== undefined) {
      const s = found(await this.prisma.section.findUnique({ where: { id: int(b.sectionId, 'Section') } }), 'Section');
      await this.access.assertProject(me, s.projectId);
    }
    const contentChanged = ['title', 'description', 'authRequired', 'notes', 'path', 'method'].some((k) => b[k] !== undefined);
    await this.prisma.endpoint.update({
      where: { id: eid },
      data: {
        sectionId: b.sectionId !== undefined ? int(b.sectionId, 'Section') : undefined,
        method: b.method !== undefined ? oneOf(b.method, METHODS, 'Méthode') : undefined,
        path: b.path !== undefined ? normalizePath(str(b.path, 'URL')!) : undefined,
        version: b.version !== undefined ? str(b.version, 'Version') : undefined,
        title: b.title !== undefined ? str(b.title, 'Titre') : undefined,
        description: b.description !== undefined ? str(b.description, 'Description', { optional: true }) ?? null : undefined,
        authRequired: b.authRequired !== undefined ? str(b.authRequired, 'Authentification', { optional: true }) ?? null : undefined,
        notes: b.notes !== undefined ? str(b.notes, 'Notes', { optional: true }) ?? null : undefined,
        ownerId: b.ownerId !== undefined ? (b.ownerId ? int(b.ownerId, 'Responsable') : null) : undefined,
        status: b.status !== undefined ? oneOf(b.status, STATUSES, 'Statut') : undefined,
        // Toute modification d'une fiche publiée la repasse en brouillon : elle sera relue avant republication.
        reviewState: contentChanged && current.reviewState === 'PUBLISHED' ? 'DRAFT' : undefined,
      },
    });
    if (Array.isArray(b.taskIds)) {
      await this.prisma.taskEndpoint.deleteMany({ where: { endpointId: eid } });
      for (const t of b.taskIds) await this.prisma.taskEndpoint.create({ data: { endpointId: eid, taskId: int(t, 'Tâche') } });
    }
    if (b.status !== undefined) {
      const projectId = await this.access.assertEndpoint(me, eid);
      await this.activity.log({ type: 'endpoint.status_forced', message: `${me.name} a passé ${current.method} ${current.path} en « ${STATUS_LABEL[b.status as EndpointStatus]} »`, actorId: me.id, projectId });
    }
    await this.life.refresh(eid);
    return this.get(me, id);
  }

  /** Remplace tous les paramètres (arborescence). */
  @Put(':id/params')
  @Roles(...EDITORS)
  @RequirePermission('endpoints.params.update', "Modifier les paramètres d'un endpoint")
  async setParams(@CurrentUser() me: AuthUser, @Param('id') id: string, @Body() body: { params?: unknown }) {
    const eid = int(id, 'id');
    await this.access.assertCanEditEndpoint(me, eid);
    const params = validateParams(body.params ?? []);
    await this.prisma.$transaction(async (tx) => {
      await tx.parameter.deleteMany({ where: { endpointId: eid } });
      const insert = async (list: ParamInput[], parentId: number | null) => {
        for (const [i, p] of list.entries()) {
          const row = await tx.parameter.create({
            data: { endpointId: eid, parentId, order: i, location: p.location, name: p.name, type: p.type, required: !!p.required, defaultValue: p.defaultValue, constraints: p.constraints, description: p.description },
          });
          if (p.children?.length) await insert(p.children.map((c) => ({ ...c, location: p.location })), row.id);
        }
      };
      await insert(params, null);
    });
    await this.markDraft(eid);
    await this.life.refresh(eid);
    return this.get(me, id);
  }

  /** Remplace tous les exemples. Le JSON est validé et les secrets bloqués. */
  @Put(':id/examples')
  @Roles(...EDITORS)
  @RequirePermission('endpoints.examples.update', 'Modifier les exemples d un endpoint')
  async setExamples(@CurrentUser() me: AuthUser, @Param('id') id: string, @Body() body: { examples?: unknown }) {
    const eid = int(id, 'id');
    await this.access.assertCanEditEndpoint(me, eid);
    need(Array.isArray(body.examples), 'Liste des exemples invalide');
    const rows = (body.examples as Record<string, unknown>[]).map((x, i) => {
      const kind = oneOf(x.kind, KINDS, "Type d'exemple");
      const raw = str(x.body, 'Contenu JSON', { max: 200000 })!;
      let pretty: string;
      try {
        pretty = JSON.stringify(JSON.parse(raw), null, 2);
      } catch (err) {
        need(false, `Exemple ${i + 1} : JSON invalide (${(err as Error).message})`);
      }
      const secrets = findSecrets(raw);
      need(secrets.length === 0, `Exemple ${i + 1} : remplacez les données sensibles par des valeurs fictives (${secrets.join(', ')})`);
      const httpStatus = x.httpStatus !== undefined && x.httpStatus !== null && x.httpStatus !== '' ? int(x.httpStatus, 'Code HTTP') : null;
      if (httpStatus !== null) need(httpStatus >= 100 && httpStatus <= 599, 'Code HTTP invalide');
      return { endpointId: eid, kind, order: i, title: str(x.title, 'Titre', { optional: true, max: 200 }) ?? null, httpStatus, body: pretty! };
    });
    await this.prisma.$transaction([this.prisma.example.deleteMany({ where: { endpointId: eid } }), ...rows.map((data) => this.prisma.example.create({ data }))]);
    await this.markDraft(eid);
    await this.life.refresh(eid);
    return this.get(me, id);
  }

  @Post('tools/params-from-json')
  @HttpCode(200)
  fromJson(@Body() b: { json?: string; location?: string }) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(str(b.json, 'JSON', { max: 200000 })!);
    } catch (err) {
      need(false, `JSON invalide (${(err as Error).message})`);
    }
    return paramsFromJson(parsed, oneOf(b.location ?? 'BODY', LOCATIONS, 'Emplacement'));
  }

  /** Le développeur soumet sa fiche en relecture. */
  @Post(':id/submit')
  @Roles(...EDITORS)
  @RequirePermission('endpoints.submit', 'Soumettre une fiche endpoint pour relecture')
  @HttpCode(200)
  async submit(@CurrentUser() me: AuthUser, @Param('id') id: string) {
    const eid = int(id, 'id');
    await this.access.assertCanEditEndpoint(me, eid);
    const e = await this.prisma.endpoint.update({ where: { id: eid }, data: { reviewState: 'IN_REVIEW' }, include: { section: true } });
    await this.activity.log({ type: 'endpoint.submitted', message: `${me.name} a soumis ${e.method} ${e.path} en relecture`, actorId: me.id, projectId: e.section.projectId, data: { endpointId: eid } });
    return this.get(me, id);
  }

  /** Relecture validée : publication + nouvelle version figée. */
  @Post(':id/publish')
  @Roles(...PUBLISHERS)
  @RequirePermission('endpoints.publish', 'Valider et publier une fiche endpoint')
  @HttpCode(200)
  async publish(@CurrentUser() me: AuthUser, @Param('id') id: string, @Body() b: { summary?: string }) {
    const eid = int(id, 'id');
    await this.access.assertEndpoint(me, eid);
    const e = found(await this.prisma.endpoint.findUnique({ where: { id: eid }, include: ENDPOINT_INCLUDE }), 'Endpoint');
    const last = await this.prisma.endpointVersion.findFirst({ where: { endpointId: eid }, orderBy: { number: 'desc' } });
    const { section, owner, tasks, _count, ...content } = e as any;
    await this.prisma.endpointVersion.create({
      data: { endpointId: eid, number: (last?.number ?? 0) + 1, snapshot: JSON.parse(JSON.stringify(content)), summary: str(b.summary, 'Résumé', { optional: true, max: 300 }) ?? null, authorId: me.id },
    });
    await this.prisma.endpoint.update({ where: { id: eid }, data: { reviewState: 'PUBLISHED' } });
    await this.life.refresh(eid);
    await this.activity.log({ type: 'endpoint.published', message: `${me.name} a publié la fiche ${e.method} ${e.path}`, actorId: me.id, projectId: e.section.projectId, data: { endpointId: eid, version: (last?.number ?? 0) + 1 } });
    return this.get(me, id);
  }

  @Get(':id/versions')
  async versions(@CurrentUser() me: AuthUser, @Param('id') id: string) {
    const eid = int(id, 'id');
    await this.access.assertEndpoint(me, eid);
    return this.prisma.endpointVersion.findMany({ where: { endpointId: eid }, orderBy: { number: 'desc' }, include: { author: { select: { id: true, name: true } } } });
  }

  /** Restaure une version : son contenu redevient le brouillon courant. */
  @Post(':id/versions/:number/restore')
  @Roles(...EDITORS)
  @RequirePermission('endpoints.versions.restore', "Restaurer une version précédente d'un endpoint")
  @HttpCode(200)
  async restore(@CurrentUser() me: AuthUser, @Param('id') id: string, @Param('number') number: string) {
    const eid = int(id, 'id');
    await this.access.assertCanEditEndpoint(me, eid);
    const v = found(await this.prisma.endpointVersion.findFirst({ where: { endpointId: eid, number: int(number, 'Version') } }), 'Version');
    const s = v.snapshot as any;
    await this.prisma.endpoint.update({ where: { id: eid }, data: { title: s.title, description: s.description, authRequired: s.authRequired, notes: s.notes, method: s.method, path: s.path, reviewState: 'DRAFT' } });
    const flat = (s.params ?? []) as any[];
    const children = (pid: number | null) => flat.filter((p) => (p.parentId ?? null) === pid).map((p): ParamInput => ({ ...p, children: children(p.id) }));
    await this.setParams(me, id, { params: children(null) });
    await this.setExamples(me, id, { examples: (s.examples ?? []).map((x: any) => ({ kind: x.kind, title: x.title, httpStatus: x.httpStatus, body: x.body })) });
    return this.get(me, id);
  }

  @Delete(':id')
  @Roles('ADMIN', 'LEAD')
  @RequirePermission('endpoints.delete', 'Supprimer une fiche endpoint')
  async remove(@CurrentUser() me: AuthUser, @Param('id') id: string) {
    const eid = int(id, 'id');
    const projectId = await this.access.assertEndpoint(me, eid);
    const e = found(await this.prisma.endpoint.findUnique({ where: { id: eid } }), 'Endpoint');
    await this.prisma.endpoint.delete({ where: { id: eid } });
    await this.activity.log({ type: 'audit.endpoint_deleted', message: `${me.name} a supprimé ${e.method} ${e.path}`, actorId: me.id, projectId });
    return { ok: true };
  }

  // ----- Commentaires -----
  @Get(':id/comments')
  async comments(@CurrentUser() me: AuthUser, @Param('id') id: string) {
    const eid = int(id, 'id');
    await this.access.assertEndpoint(me, eid);
    return this.prisma.comment.findMany({ where: { endpointId: eid }, orderBy: { createdAt: 'asc' }, include: { author: { select: { id: true, name: true } } } });
  }

  @Post(':id/comments')
  async addComment(@CurrentUser() me: AuthUser, @Param('id') id: string, @Body() b: { body?: string }) {
    const eid = int(id, 'id');
    const projectId = await this.access.assertEndpoint(me, eid);
    const e = found(await this.prisma.endpoint.findUnique({ where: { id: eid }, include: { owner: true } }), 'Endpoint');
    const c = await this.prisma.comment.create({ data: { endpointId: eid, authorId: me.id, body: str(b.body, 'Commentaire', { max: 5000 })! }, include: { author: { select: { id: true, name: true } } } });
    await this.activity.log({
      type: 'endpoint.comment',
      message: `${me.name} a commenté ${e.method} ${e.path}${e.owner && e.owner.id !== me.id ? ` (pour ${e.owner.name})` : ''}`,
      actorId: me.id,
      projectId,
      data: { endpointId: eid, notify: e.ownerId },
    });
    return c;
  }

  private async markDraft(eid: number) {
    await this.prisma.endpoint.updateMany({ where: { id: eid, reviewState: 'PUBLISHED' }, data: { reviewState: 'DRAFT' } });
  }
}

@Controller('comments')
export class CommentsController {
  constructor(private prisma: PrismaService, private access: AccessService) {}

  @Patch(':id')
  async resolve(@CurrentUser() me: AuthUser, @Param('id') id: string, @Body() b: { resolved?: boolean }) {
    const c = found(await this.prisma.comment.findUnique({ where: { id: int(id, 'id') } }), 'Commentaire');
    await this.access.assertEndpoint(me, c.endpointId);
    return this.prisma.comment.update({ where: { id: c.id }, data: { resolved: b.resolved !== false } });
  }
}

@Global()
@Module({ providers: [LifecycleService], controllers: [EndpointsController, CommentsController], exports: [LifecycleService] })
export class EndpointsModule {}
