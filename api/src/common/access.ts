import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser } from './auth';
import { Role } from '../generated/prisma/enums';

export const EDITORS: Role[] = ['ADMIN', 'LEAD', 'DEV', 'DOC'];
export const PUBLISHERS: Role[] = ['ADMIN', 'LEAD', 'DOC'];

/** Projets visibles : l'admin voit tout ; un autre rôle voit ses projets autorisés, ou tous s'il n'a aucune restriction. */
@Injectable()
export class AccessService {
  constructor(private prisma: PrismaService) {}

  async projectIds(user: AuthUser): Promise<number[] | null> {
    if (user.role === 'ADMIN') return null;
    const rows = await this.prisma.projectAccess.findMany({ where: { userId: user.id } });
    return rows.length ? rows.map((r) => r.projectId) : null;
  }

  async assertProject(user: AuthUser, projectId: number) {
    const ids = await this.projectIds(user);
    if (ids && !ids.includes(projectId)) throw new ForbiddenException("Vous n'avez pas accès à ce projet");
  }

  async assertEndpoint(user: AuthUser, endpointId: number) {
    const e = await this.prisma.endpoint.findUnique({ where: { id: endpointId }, select: { section: { select: { projectId: true } } } });
    if (e) await this.assertProject(user, e.section.projectId);
    return e?.section.projectId;
  }

  /** Un développeur ne modifie que les fiches dont il est responsable ou non attribuées. */
  async assertCanEditEndpoint(user: AuthUser, endpointId: number) {
    await this.assertEndpoint(user, endpointId);
    if (user.role !== 'DEV') return;
    const e = await this.prisma.endpoint.findUnique({ where: { id: endpointId }, select: { ownerId: true } });
    if (e && e.ownerId && e.ownerId !== user.id) throw new ForbiddenException('Cette fiche appartient à un autre développeur');
  }
}
