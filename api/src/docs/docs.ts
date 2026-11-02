import { Controller, Get, Module, NotFoundException, Param, Query } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AccessService } from '../common/access';
import { AuthUser, CurrentUser } from '../common/auth';
import { found, int } from '../common/http';
import { ENDPOINT_INCLUDE, paramTree, shapeEndpoint } from '../endpoints/endpoints';
import { STATUS_LABEL } from '../endpoints/lifecycle';

/** Lecture de la documentation (espace « style Bybit »). */
@Controller('docs')
export class DocsController {
  constructor(private prisma: PrismaService, private access: AccessService) {}

  /** Arborescence Projet › Section › Endpoint pour le menu de gauche. */
  @Get('tree')
  async tree(@CurrentUser() me: AuthUser) {
    const ids = await this.access.projectIds(me);
    const readerOnly = me.role === 'READER';
    const projects = await this.prisma.project.findMany({
      where: ids ? { id: { in: ids } } : undefined,
      orderBy: [{ order: 'asc' }, { name: 'asc' }],
      select: {
        id: true, key: true, name: true, description: true, baseUrls: true,
        guides: { select: { id: true, title: true }, orderBy: { order: 'asc' } },
        sections: {
          orderBy: { order: 'asc' },
          select: {
            id: true, name: true, order: true,
            endpoints: {
              where: readerOnly ? { versions: { some: {} } } : undefined,
              orderBy: { order: 'asc' },
              select: { id: true, method: true, path: true, title: true, status: true, reviewState: true, version: true, completeness: true },
            },
          },
        },
      },
    });
    return projects;
  }

  @Get('projects/:id')
  async project(@CurrentUser() me: AuthUser, @Param('id') id: string) {
    const pid = int(id, 'id');
    await this.access.assertProject(me, pid);
    return found(
      await this.prisma.project.findUnique({
        where: { id: pid },
        select: { id: true, key: true, name: true, description: true, baseUrls: true, githubRepo: true, errorCodes: { where: { endpointId: null }, orderBy: { code: 'asc' } } },
      }),
      'Projet',
    );
  }

  /** Fiche lue dans la doc. Un lecteur voit la dernière version publiée. */
  @Get('endpoints/:id')
  async endpoint(@CurrentUser() me: AuthUser, @Param('id') id: string) {
    const eid = int(id, 'id');
    await this.access.assertEndpoint(me, eid);
    const e = found(await this.prisma.endpoint.findUnique({ where: { id: eid }, include: ENDPOINT_INCLUDE }), 'Endpoint');
    if (me.role === 'READER' && e.reviewState !== 'PUBLISHED') {
      const v = await this.prisma.endpointVersion.findFirst({ where: { endpointId: eid }, orderBy: { number: 'desc' } });
      if (!v) throw new NotFoundException('Fiche pas encore publiée');
      const s = v.snapshot as any;
      return { ...shapeEndpoint({ ...e, ...s, params: s.params ?? [], examples: s.examples ?? [] }), publishedVersion: v.number };
    }
    const last = await this.prisma.endpointVersion.findFirst({ where: { endpointId: eid }, orderBy: { number: 'desc' }, select: { number: true, createdAt: true } });
    return { ...shapeEndpoint(e), publishedVersion: last?.number ?? null, publishedAt: last?.createdAt ?? null };
  }

  @Get('guides/:id')
  async guide(@CurrentUser() me: AuthUser, @Param('id') id: string) {
    const g = found(await this.prisma.guide.findUnique({ where: { id: int(id, 'id') }, include: { project: { select: { id: true, name: true, key: true } } } }), 'Guide');
    await this.access.assertProject(me, g.projectId);
    return g;
  }

  /** Recherche plein texte : titres, URL, descriptions, paramètres, guides. */
  @Get('search')
  async search(@CurrentUser() me: AuthUser, @Query('q') q = '') {
    const term = q.trim().slice(0, 100);
    if (term.length < 2) return { endpoints: [], guides: [] };
    const ids = await this.access.projectIds(me);
    const projectFilter = ids ? { section: { projectId: { in: ids } } } : {};
    const endpoints = await this.prisma.endpoint.findMany({
      where: {
        ...projectFilter,
        ...(me.role === 'READER' ? { versions: { some: {} } } : {}),
        OR: [{ title: { contains: term } }, { path: { contains: term } }, { description: { contains: term } }, { params: { some: { name: { contains: term } } } }],
      },
      take: 25,
      select: { id: true, method: true, path: true, title: true, status: true, section: { select: { name: true, project: { select: { id: true, name: true, key: true } } } }, params: { where: { name: { contains: term } }, select: { name: true, location: true }, take: 3 } },
    });
    const guides = await this.prisma.guide.findMany({
      where: { ...(ids ? { projectId: { in: ids } } : {}), OR: [{ title: { contains: term } }, { content: { contains: term } }] },
      take: 10,
      select: { id: true, title: true, project: { select: { id: true, name: true } } },
    });
    return { endpoints: endpoints.map((e) => ({ ...e, statusLabel: STATUS_LABEL[e.status] })), guides };
  }

  /** Journal des changements, généré à chaque publication. */
  @Get('changelog')
  async changelog(@CurrentUser() me: AuthUser, @Query('projectId') projectId?: string) {
    const ids = await this.access.projectIds(me);
    const pid = projectId ? int(projectId, 'Projet') : undefined;
    if (pid) await this.access.assertProject(me, pid);
    const rows = await this.prisma.endpointVersion.findMany({
      where: { endpoint: { section: pid ? { projectId: pid } : ids ? { projectId: { in: ids } } : undefined } },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { author: { select: { name: true } }, endpoint: { select: { id: true, method: true, path: true, title: true, section: { select: { project: { select: { name: true, key: true } } } } } } },
    });
    return rows.map((r) => ({ id: r.id, number: r.number, summary: r.summary, createdAt: r.createdAt, author: r.author?.name ?? null, endpoint: r.endpoint }));
  }
}

@Module({ controllers: [DocsController] })
export class DocsModule {}

export { paramTree };
