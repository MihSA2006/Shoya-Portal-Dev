import { Controller, Get, Global, Injectable, MessageEvent, Module, Query, Sse } from '@nestjs/common';
import { Observable, Subject, filter, map } from 'rxjs';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, CurrentUser } from '../common/auth';

export interface ActivityInput {
  type: string;
  message: string;
  actorId?: number | null;
  projectId?: number | null;
  data?: Record<string, unknown>;
}

/** Fil d'activité + journal d'audit, diffusé en temps réel (Server-Sent Events). */
@Injectable()
export class ActivityService {
  private bus = new Subject<{ id: number; type: string; message: string; projectId: number | null; createdAt: Date; actor: { id: number; name: string } | null }>();
  constructor(private prisma: PrismaService) {}

  async log(a: ActivityInput) {
    const row = await this.prisma.activity.create({
      data: { type: a.type, message: a.message, actorId: a.actorId ?? null, projectId: a.projectId ?? null, data: (a.data ?? undefined) as any },
      include: { actor: { select: { id: true, name: true } } },
    });
    this.bus.next({ id: row.id, type: row.type, message: row.message, projectId: row.projectId, createdAt: row.createdAt, actor: row.actor });
    return row;
  }

  stream() {
    return this.bus.asObservable();
  }
}

@Controller('activity')
export class ActivityController {
  constructor(private prisma: PrismaService, private activity: ActivityService) {}

  @Get()
  list(@CurrentUser() me: AuthUser, @Query('projectId') projectId?: string, @Query('actorId') actorId?: string, @Query('type') type?: string, @Query('before') before?: string, @Query('audit') audit?: string) {
    return this.prisma.activity.findMany({
      where: {
        projectId: projectId ? Number(projectId) : undefined,
        actorId: actorId ? Number(actorId) : undefined,
        // Le journal d'audit (connexions, rôles, suppressions) est réservé à l'admin.
        type: me.role !== 'ADMIN' || (!type && audit !== '1') ? { ...(type ? { startsWith: type } : {}), not: { startsWith: 'audit.' } } : type ? { startsWith: type } : undefined,
        id: before ? { lt: Number(before) } : undefined,
      },
      include: { actor: { select: { id: true, name: true } } },
      orderBy: { id: 'desc' },
      take: 50,
    });
  }

  /** Flux temps réel : GET /api/activity/stream?access_token=… */
  @Sse('stream')
  stream(@CurrentUser() _user: AuthUser): Observable<MessageEvent> {
    return this.activity.stream().pipe(
      filter((e) => !e.type.startsWith('audit.')),
      map((e) => ({ data: e }) as MessageEvent),
    );
  }
}

@Global()
@Module({ providers: [ActivityService], controllers: [ActivityController], exports: [ActivityService] })
export class ActivityModule {}
