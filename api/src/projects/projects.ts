import { Body, Controller, Delete, Get, Global, Module, Param, Patch, Post } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { ActivityService } from '../activity/activity';
import { AccessService, EDITORS } from '../common/access';
import { AuthUser, CurrentUser, Roles } from '../common/auth';
import { found, int, need, str } from '../common/http';
import { RequirePermission } from '../permissions/require-permission.decorator';

const newToken = () => `spd_${randomBytes(24).toString('hex')}`;

function baseUrls(v: unknown) {
  if (v === undefined) return undefined;
  need(v && typeof v === 'object' && !Array.isArray(v), 'URL de base invalides');
  const out: Record<string, string> = {};
  for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
    if (!val) continue;
    need(typeof val === 'string' && /^https?:\/\//.test(val), `URL invalide pour ${k}`);
    out[k] = val.replace(/\/$/, '');
  }
  return out;
}

@Controller('projects')
export class ProjectsController {
  constructor(private prisma: PrismaService, private access: AccessService, private activity: ActivityService) {}

  @Get()
  async list(@CurrentUser() me: AuthUser) {
    const ids = await this.access.projectIds(me);
    const projects = await this.prisma.project.findMany({ where: ids ? { id: { in: ids } } : undefined, orderBy: [{ order: 'asc' }, { name: 'asc' }] });
    return projects.map(({ apiToken, ...p }) => (me.role === 'ADMIN' ? { ...p, apiToken } : p));
  }

  @Post()
  @Roles('ADMIN')
  @RequirePermission('projects.create', 'Créer un nouveau projet')
  async create(@CurrentUser() me: AuthUser, @Body() b: Record<string, unknown>) {
    const key = str(b.key, 'Préfixe')!.toUpperCase();
    need(/^[A-Z][A-Z0-9]{1,9}$/.test(key), 'Le préfixe doit faire 2 à 10 lettres ou chiffres (ex. NOVA)');
    need(!(await this.prisma.project.findUnique({ where: { key } })), 'Ce préfixe existe déjà');
    const p = await this.prisma.project.create({
      data: {
        key,
        name: str(b.name, 'Nom')!,
        description: str(b.description, 'Description', { optional: true }),
        githubRepo: str(b.githubRepo, 'Dépôt GitHub', { optional: true }) ?? null,
        baseUrls: baseUrls(b.baseUrls) as any,
        apiToken: newToken(),
        sections: { create: [{ name: 'Général', order: 0 }] },
      },
    });
    await this.activity.log({ type: 'project.created', message: `${me.name} a créé le projet ${p.name}`, actorId: me.id, projectId: p.id });
    return p;
  }

  @Patch(':id')
  @Roles('ADMIN', 'LEAD')
  @RequirePermission('projects.update', "Modifier les informations d'un projet")
  async update(@CurrentUser() me: AuthUser, @Param('id') id: string, @Body() b: Record<string, unknown>) {
    const pid = int(id, 'id');
    await this.access.assertProject(me, pid);
    const githubRepo = b.githubRepo !== undefined ? (str(b.githubRepo, 'Dépôt GitHub', { optional: true }) ?? null) : undefined;
    if (githubRepo) need(/^[\w.-]+\/[\w.-]+$/.test(githubRepo), 'Dépôt GitHub au format organisation/depot');
    return this.prisma.project.update({
      where: { id: pid },
      data: {
        name: b.name !== undefined ? str(b.name, 'Nom') : undefined,
        description: b.description !== undefined ? str(b.description, 'Description', { optional: true }) ?? null : undefined,
        githubRepo,
        baseUrls: baseUrls(b.baseUrls) as any,
        order: b.order !== undefined ? int(b.order, 'Ordre') : undefined,
      },
      omit: { apiToken: true },
    });
  }

  @Post(':id/token')
  @Roles('ADMIN')
  @RequirePermission('projects.rotate_token', "Renouveler le jeton d'accès CI d'un projet")
  async rotateToken(@CurrentUser() me: AuthUser, @Param('id') id: string) {
    const p = await this.prisma.project.update({ where: { id: int(id, 'id') }, data: { apiToken: newToken() } });
    await this.activity.log({ type: 'audit.token_rotated', message: `${me.name} a renouvelé le jeton CI du projet ${p.name}`, actorId: me.id, projectId: p.id });
    return { apiToken: p.apiToken };
  }

  @Delete(':id')
  @Roles('ADMIN')
  @RequirePermission('projects.delete', 'Supprimer un projet')
  async remove(@CurrentUser() me: AuthUser, @Param('id') id: string) {
    const p = found(await this.prisma.project.findUnique({ where: { id: int(id, 'id') } }), 'Projet');
    await this.prisma.project.delete({ where: { id: p.id } });
    await this.activity.log({ type: 'audit.project_deleted', message: `${me.name} a supprimé le projet ${p.name}`, actorId: me.id });
    return { ok: true };
  }

  // ----- Sections -----
  @Post(':id/sections')
  @Roles(...EDITORS)
  @RequirePermission('projects.sections.create', 'Créer une section dans un projet')
  async addSection(@CurrentUser() me: AuthUser, @Param('id') id: string, @Body() b: Record<string, unknown>) {
    const pid = int(id, 'id');
    await this.access.assertProject(me, pid);
    const count = await this.prisma.section.count({ where: { projectId: pid } });
    return this.prisma.section.create({ data: { projectId: pid, name: str(b.name, 'Nom')!, order: count } });
  }

  // ----- Guides -----
  @Get(':id/guides')
  async guides(@CurrentUser() me: AuthUser, @Param('id') id: string) {
    const pid = int(id, 'id');
    await this.access.assertProject(me, pid);
    return this.prisma.guide.findMany({ where: { projectId: pid }, orderBy: { order: 'asc' } });
  }

  @Post(':id/guides')
  @Roles(...EDITORS)
  @RequirePermission('projects.guides.create', 'Créer un guide dans un projet')
  async addGuide(@CurrentUser() me: AuthUser, @Param('id') id: string, @Body() b: Record<string, unknown>) {
    const pid = int(id, 'id');
    await this.access.assertProject(me, pid);
    const count = await this.prisma.guide.count({ where: { projectId: pid } });
    const g = await this.prisma.guide.create({ data: { projectId: pid, title: str(b.title, 'Titre')!, content: str(b.content, 'Contenu', { optional: true, max: 500000 }) ?? '', order: count } });
    await this.activity.log({ type: 'guide.created', message: `${me.name} a créé le guide « ${g.title} »`, actorId: me.id, projectId: pid });
    return g;
  }

  // ----- Codes d'erreur -----
  @Get(':id/errors')
  async errors(@CurrentUser() me: AuthUser, @Param('id') id: string) {
    const pid = int(id, 'id');
    await this.access.assertProject(me, pid);
    return this.prisma.errorCode.findMany({ where: { projectId: pid }, orderBy: { code: 'asc' } });
  }

  @Post(':id/errors')
  @Roles(...EDITORS)
  @RequirePermission('projects.errors.create', "Ajouter un code d'erreur à un projet")
  async addError(@CurrentUser() me: AuthUser, @Param('id') id: string, @Body() b: Record<string, unknown>) {
    const pid = int(id, 'id');
    await this.access.assertProject(me, pid);
    return this.prisma.errorCode.create({
      data: { projectId: pid, endpointId: b.endpointId ? int(b.endpointId, 'Endpoint') : null, code: str(b.code, 'Code')!, message: str(b.message, 'Message')!, explanation: str(b.explanation, 'Explication', { optional: true }) },
    });
  }
}

@Controller()
export class SectionsGuidesController {
  constructor(private prisma: PrismaService, private access: AccessService) {}

  @Patch('sections/:id')
  @Roles(...EDITORS)
  @RequirePermission('sections.update', 'Modifier une section')
  async updateSection(@CurrentUser() me: AuthUser, @Param('id') id: string, @Body() b: Record<string, unknown>) {
    const s = found(await this.prisma.section.findUnique({ where: { id: int(id, 'id') } }), 'Section');
    await this.access.assertProject(me, s.projectId);
    return this.prisma.section.update({ where: { id: s.id }, data: { name: b.name !== undefined ? str(b.name, 'Nom') : undefined, order: b.order !== undefined ? int(b.order, 'Ordre') : undefined } });
  }

  @Delete('sections/:id')
  @Roles('ADMIN', 'LEAD')
  @RequirePermission('sections.delete', 'Supprimer une section')
  async deleteSection(@CurrentUser() me: AuthUser, @Param('id') id: string) {
    const s = found(await this.prisma.section.findUnique({ where: { id: int(id, 'id') }, include: { _count: { select: { endpoints: true } } } }), 'Section');
    await this.access.assertProject(me, s.projectId);
    need(s._count.endpoints === 0, 'Déplacez ou supprimez d\'abord les endpoints de cette section');
    await this.prisma.section.delete({ where: { id: s.id } });
    return { ok: true };
  }

  /** Réordonner (glisser-déposer) : { sections: [id...] } ou { endpoints: [id...] } */
  @Post('reorder')
  @Roles(...EDITORS)
  @RequirePermission('projects.reorder', 'Réorganiser les sections et les endpoints')
  async reorder(@CurrentUser() me: AuthUser, @Body() b: { sections?: unknown[]; endpoints?: unknown[]; sectionId?: unknown }) {
    if (Array.isArray(b.sections)) {
      for (const [i, id] of b.sections.entries()) {
        const s = found(await this.prisma.section.findUnique({ where: { id: int(id, 'Section') } }), 'Section');
        await this.access.assertProject(me, s.projectId);
        await this.prisma.section.update({ where: { id: s.id }, data: { order: i } });
      }
    }
    if (Array.isArray(b.endpoints)) {
      const sectionId = b.sectionId !== undefined ? int(b.sectionId, 'Section') : undefined;
      for (const [i, id] of b.endpoints.entries()) {
        const eid = int(id, 'Endpoint');
        await this.access.assertEndpoint(me, eid);
        await this.prisma.endpoint.update({ where: { id: eid }, data: { order: i, sectionId } });
      }
    }
    return { ok: true };
  }

  @Patch('guides/:id')
  @Roles(...EDITORS)
  @RequirePermission('guides.update', 'Modifier un guide')
  async updateGuide(@CurrentUser() me: AuthUser, @Param('id') id: string, @Body() b: Record<string, unknown>) {
    const g = found(await this.prisma.guide.findUnique({ where: { id: int(id, 'id') } }), 'Guide');
    await this.access.assertProject(me, g.projectId);
    return this.prisma.guide.update({
      where: { id: g.id },
      data: { title: b.title !== undefined ? str(b.title, 'Titre') : undefined, content: b.content !== undefined ? str(b.content, 'Contenu', { optional: true, max: 500000 }) ?? '' : undefined, order: b.order !== undefined ? int(b.order, 'Ordre') : undefined },
    });
  }

  @Delete('guides/:id')
  @Roles('ADMIN', 'LEAD', 'DOC')
  @RequirePermission('guides.delete', 'Supprimer un guide')
  async deleteGuide(@CurrentUser() me: AuthUser, @Param('id') id: string) {
    const g = found(await this.prisma.guide.findUnique({ where: { id: int(id, 'id') } }), 'Guide');
    await this.access.assertProject(me, g.projectId);
    await this.prisma.guide.delete({ where: { id: g.id } });
    return { ok: true };
  }

  @Delete('errors/:id')
  @Roles(...EDITORS)
  @RequirePermission('projects.errors.delete', "Supprimer un code d'erreur")
  async deleteError(@CurrentUser() me: AuthUser, @Param('id') id: string) {
    const e = found(await this.prisma.errorCode.findUnique({ where: { id: int(id, 'id') } }), "Code d'erreur");
    await this.access.assertProject(me, e.projectId);
    await this.prisma.errorCode.delete({ where: { id: e.id } });
    return { ok: true };
  }
}

@Global()
@Module({ providers: [AccessService], controllers: [ProjectsController, SectionsGuidesController], exports: [AccessService] })
export class ProjectsModule {}
