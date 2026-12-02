import { Body, Controller, Get, Headers, HttpCode, Module, Post, Query, Req, UnauthorizedException, UnprocessableEntityException } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { ActivityService } from '../activity/activity';
import { LifecycleService } from '../endpoints/lifecycle';
import { ParamInput } from '../endpoints/params';
import { Public } from '../common/auth';
import { need } from '../common/http';
import { findSecrets } from '../common/secrets';
import { diffParams, parseOpenApi } from './openapi';

/** Code de tâche en tête du nom de branche : NOVA-12-retrait → NOVA-12 */
export const BRANCH_RE = /^(?:[\w.-]+\/)?([A-Z][A-Z0-9]{1,9}-\d+)(?:-|$)/;
export function taskCodeFromBranch(branch?: string | null) {
  return branch?.match(BRANCH_RE)?.[1] ?? null;
}

@Controller('integrations')
export class IntegrationsController {
  constructor(private prisma: PrismaService, private activity: ActivityService, private life: LifecycleService) {}

  private async projectFromToken(auth?: string, header?: string) {
    const token = header ?? (auth?.startsWith('Bearer ') ? auth.slice(7) : undefined);
    if (!token) throw new UnauthorizedException('Jeton de projet manquant (en-tête X-Project-Token)');
    const p = await this.prisma.project.findUnique({ where: { apiToken: token } });
    if (!p) throw new UnauthorizedException('Jeton de projet invalide');
    return p;
  }

  // ------------------------------------------------------------------
  // Contrôle du nom de branche (appelé par GitHub Actions sur chaque PR)
  // ------------------------------------------------------------------
  @Public()
  @Get('branch-check')
  async branchCheck(@Query('branch') branch: string, @Headers('authorization') auth?: string, @Headers('x-project-token') token?: string) {
    const project = await this.projectFromToken(auth, token);
    const code = taskCodeFromBranch(branch);
    if (!code) throw new UnprocessableEntityException(`La branche « ${branch} » doit commencer par un code de tâche, ex. ${project.key}-12-description`);
    const task = await this.prisma.task.findUnique({ where: { code }, select: { code: true, title: true, projectId: true, status: true } });
    if (!task) throw new UnprocessableEntityException(`La tâche ${code} n'existe pas dans le portail. Créez-la avant d'ouvrir la Pull Request.`);
    if (task.projectId !== project.id) throw new UnprocessableEntityException(`La tâche ${code} appartient à un autre projet que ${project.name}`);
    return { ok: true, task };
  }

  // ------------------------------------------------------------------
  // Webhook de l'application GitHub (branches, commits, PR, déploiements)
  // ------------------------------------------------------------------
  @Public()
  @Post('github/webhook')
  @HttpCode(200)
  async github(@Req() req: any, @Headers('x-github-event') event: string, @Headers('x-github-delivery') delivery: string, @Headers('x-hub-signature-256') signature: string, @Body() body: any) {
    const secret = process.env.GITHUB_WEBHOOK_SECRET;
    if (!secret) throw new UnauthorizedException('GITHUB_WEBHOOK_SECRET non configuré');
    const expected = 'sha256=' + createHmac('sha256', secret).update(req.rawBody ?? JSON.stringify(body)).digest('hex');
    if (!signature || signature.length !== expected.length || !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
      throw new UnauthorizedException('Signature GitHub invalide');
    }
    if (event === 'ping') return { ok: true, pong: true };
    if (delivery && (await this.prisma.githubEvent.findUnique({ where: { deliveryId: delivery } }))) return { ok: true, duplicate: true };
    return this.handleGithub(event, delivery ?? null, body);
  }

  async handleGithub(event: string, delivery: string | null, body: any) {
    const repo: string | undefined = body?.repository?.full_name;
    if (!repo) return { ok: true, ignored: 'pas de dépôt' };
    const project = await this.prisma.project.findFirst({ where: { githubRepo: repo } });
    if (!project) return { ok: true, ignored: `dépôt ${repo} non relié à un projet` };
    const login: string | undefined = body.sender?.login;
    const actor = login ? await this.prisma.user.findUnique({ where: { githubLogin: login } }) : null;
    const who = actor?.name ?? login ?? 'GitHub';

    let branch: string | null = null;
    let prNumber: number | null = null;
    if (event === 'create' && body.ref_type === 'branch') branch = body.ref;
    if (event === 'push') branch = String(body.ref ?? '').replace('refs/heads/', '') || null;
    if (event === 'pull_request') {
      branch = body.pull_request?.head?.ref ?? null;
      prNumber = body.pull_request?.number ?? null;
    }
    const code = taskCodeFromBranch(branch);
    const task = code ? await this.prisma.task.findUnique({ where: { code }, include: { endpoints: true } }) : null;

    await this.prisma.githubEvent.create({
      data: {
        deliveryId: delivery,
        type: event + (body.action ? `.${body.action}` : ''),
        repo,
        branch,
        prNumber,
        actor: login ?? null,
        taskId: task?.id ?? null,
        payload: { action: body.action ?? null, after: body.after ?? null, commits: body.commits?.length ?? null, environment: body.deployment?.environment ?? null, state: body.deployment_status?.state ?? null },
      },
    });

    const log = (type: string, message: string) => this.activity.log({ type, message, actorId: actor?.id ?? null, projectId: project.id, data: { task: task?.code ?? null, branch } });
    const endpoints = task?.endpoints.map((e) => e.endpointId) ?? [];
    const touch = (data: Record<string, unknown> = {}) => (task ? this.prisma.task.update({ where: { id: task.id }, data: { lastActivity: new Date(), ...data } }) : null);

    // Branche créée → « En développement »
    if (event === 'create' && branch) {
      if (!task) {
        await log('github.branch_unknown', `${who} a créé la branche ${branch} sans code de tâche valide`);
        return { ok: true, warning: 'branche sans tâche' };
      }
      await touch({ branch, status: task.status === 'TODO' ? 'IN_DEV' : undefined });
      for (const id of endpoints) await this.life.advance(id, 'IN_DEV');
      await log('github.branch', `${who} a créé la branche ${branch} (${task.code})`);
    }

    // Commits poussés → activité
    if (event === 'push' && branch && task && Array.isArray(body.commits) && body.commits.length) {
      await touch({ branch, status: task.status === 'TODO' ? 'IN_DEV' : undefined });
      for (const id of endpoints) await this.life.advance(id, 'IN_DEV');
      const n = body.commits.length;
      await log('github.push', `${who} a poussé ${n} commit${n > 1 ? 's' : ''} sur ${branch}`);
    }

    // Pull Request
    if (event === 'pull_request' && task) {
      const pr = body.pull_request;
      if (body.action === 'opened') {
        await this.prisma.taskSubtask.updateMany({
          where: { taskId: task.id },
          data: { done: true, autoChecked: true },
        });
      }
      if (['opened', 'reopened', 'ready_for_review'].includes(body.action) && !pr.draft) {
        await touch({ status: ['DONE', 'MERGED'].includes(task.status) ? undefined : 'IN_TEST', prNumber: pr.number, prUrl: pr.html_url });
        for (const id of endpoints) await this.life.advance(id, 'IN_TEST');
        await log('github.pr_opened', `${who} a ouvert la PR #${pr.number} pour ${task.code}`);
      } else if (body.action === 'closed' && pr.merged) {
        await touch({ status: 'MERGED', prNumber: pr.number, prUrl: pr.html_url });
        if (endpoints.length === 0) await this.life.syncTask(task.id); // tâche sans endpoint : terminée à la fusion
        await log('github.pr_merged', `${who} a fusionné la PR #${pr.number} (${task.code})`);
      } else if (body.action === 'closed') {
        await touch({ status: task.status === 'IN_TEST' ? 'IN_DEV' : undefined });
        await log('github.pr_closed', `La PR #${pr.number} (${task.code}) a été fermée sans fusion`);
      }
    }

    // Déploiement en production réussi
    if (event === 'deployment_status' && body.deployment_status?.state === 'success') {
      const env = String(body.deployment?.environment ?? '').toLowerCase();
      if (['production', 'prod'].includes(env)) {
        await this.markProduction(project.id);
        await log('github.deployed', `Déploiement en production réussi sur ${repo}`);
      }
    }
    return { ok: true };
  }

  /** Les tâches fusionnées du projet sont en production : leurs endpoints aussi. */
  private async markProduction(projectId: number) {
    const tasks = await this.prisma.task.findMany({ where: { projectId, status: 'MERGED' }, include: { endpoints: true } });
    for (const t of tasks) {
      for (const e of t.endpoints) await this.life.advance(e.endpointId, 'IN_PROD');
      await this.life.syncTask(t.id);
    }
  }

  // ------------------------------------------------------------------
  // Import Swagger / OpenAPI après chaque déploiement (étape GitHub Actions)
  // ------------------------------------------------------------------
  @Public()
  @Post('openapi')
  @HttpCode(200)
  async openapi(@Body() doc: any, @Query('commit') commit?: string, @Query('environment') environment = 'production', @Headers('authorization') auth?: string, @Headers('x-project-token') token?: string) {
    const project = await this.projectFromToken(auth, token);
    let ops;
    try {
      ops = parseOpenApi(doc);
    } catch (e) {
      need(false, (e as Error).message);
    }
    const isProd = ['production', 'prod'].includes(environment.toLowerCase());
    const sections = await this.prisma.section.findMany({ where: { projectId: project.id } });
    const existing = await this.prisma.endpoint.findMany({ where: { section: { projectId: project.id } }, include: { params: true, examples: true } });
    const report = { added: [] as string[], changed: [] as { endpoint: string; diff: ReturnType<typeof diffParams> }[], removed: [] as string[], unchanged: 0 };
    const seen = new Set<number>();

    const sectionFor = async (tag: string | null) => {
      const name = tag ?? 'Importé depuis Swagger';
      let s = sections.find((x) => x.name.toLowerCase() === name.toLowerCase());
      if (!s) {
        s = await this.prisma.section.create({ data: { projectId: project.id, name, order: sections.length } });
        sections.push(s);
      }
      return s;
    };

    for (const op of ops!) {
      const label = `${op.method} ${op.path}`;
      const match = existing.find((e) => e.method === op.method && e.path.replace(/:([A-Za-z0-9_]+)/g, '{$1}') === op.path);
      if (!match) {
        // Endpoint codé mais jamais planifié dans le portail
        const section = await sectionFor(op.tag);
        const e = await this.prisma.endpoint.create({
          data: { sectionId: section.id, method: op.method, path: op.path, title: op.title, description: op.description, status: isProd ? 'IN_PROD' : 'IN_TEST', prodAt: isProd ? new Date() : null, inOpenApi: true, openApiDrift: { unplanned: true } },
        });
        await this.writeParams(e.id, op.params, []);
        await this.writeExamples(e.id, op, []);
        await this.life.refresh(e.id);
        report.added.push(label);
        seen.add(e.id);
        continue;
      }
      seen.add(match.id);
      const diff = diffParams(match.params, op.params);
      await this.writeParams(match.id, op.params, match.params);
      await this.writeExamples(match.id, op, match.examples);
      await this.prisma.endpoint.update({
        where: { id: match.id },
        data: {
          inOpenApi: true,
          openApiDrift: diff.hasChanges ? (diff as any) : undefined,
          description: match.description ?? op.description,
          // La partie technique a changé : la fiche publiée doit être relue.
          reviewState: diff.hasChanges && match.reviewState === 'PUBLISHED' ? 'DRAFT' : undefined,
        },
      });
      if (isProd) await this.life.advance(match.id, 'IN_PROD');
      else await this.life.advance(match.id, 'IN_TEST');
      await this.life.refresh(match.id);
      if (diff.hasChanges) report.changed.push({ endpoint: label, diff });
      else report.unchanged++;
    }

    for (const e of existing) {
      if (!seen.has(e.id) && e.inOpenApi && e.status !== 'DEPRECATED') {
        await this.prisma.endpoint.update({ where: { id: e.id }, data: { inOpenApi: false, openApiDrift: { removedFromCode: true } } });
        report.removed.push(`${e.method} ${e.path}`);
      }
    }
    if (isProd) await this.markProduction(project.id);

    await this.prisma.openApiImport.create({ data: { projectId: project.id, commit: commit ?? null, added: report.added.length, changed: report.changed.length, removed: report.removed.length, report: report as any } });
    await this.activity.log({
      type: 'openapi.imported',
      message: `Swagger ${project.name} importé (${environment}) : ${report.added.length} nouveau(x), ${report.changed.length} modifié(s), ${report.removed.length} retiré(s)`,
      projectId: project.id,
      data: { commit: commit ?? null },
    });
    return { ok: true, project: project.key, ...report };
  }

  /** Swagger fait foi pour la technique ; les descriptions écrites à la main sont conservées. */
  private async writeParams(endpointId: number, params: ParamInput[], previous: { id: number; location: string; name: string; parentId: number | null; description: string | null }[]) {
    const pathOf = (p: { id: number; parentId: number | null; name: string; location: string }): string => {
      const parent = p.parentId ? previous.find((x) => x.id === p.parentId) : null;
      return parent ? `${pathOf(parent as any)}.${p.name}` : `${p.location}:${p.name}`;
    };
    const kept = new Map(previous.filter((p) => p.description).map((p) => [pathOf(p as any), p.description]));
    await this.prisma.$transaction(async (tx) => {
      await tx.parameter.deleteMany({ where: { endpointId } });
      const insert = async (list: ParamInput[], parentId: number | null, prefix: string) => {
        for (const [i, p] of list.entries()) {
          const key = prefix ? `${prefix}.${p.name}` : `${p.location}:${p.name}`;
          const row = await tx.parameter.create({
            data: { endpointId, parentId, order: i, location: p.location, name: p.name, type: p.type, required: !!p.required, defaultValue: p.defaultValue ?? null, constraints: p.constraints ?? null, description: kept.get(key) ?? p.description ?? null },
          });
          if (p.children?.length) await insert(p.children, row.id, key);
        }
      };
      await insert(params, null, '');
    });
  }

  /** Importe les exemples OpenAPI sans remplacer une valeur déjà documentée. */
  private async writeExamples(endpointId: number, op: { requestExample: unknown; responseExample: { status: number; body: unknown } | null }, previous: { id: number; kind: string; body: string; order: number }[]) {
    const add = async (kind: 'REQUEST' | 'RESPONSE_SUCCESS', body: unknown, httpStatus: number | null) => {
      if (body === undefined) return;
      const existing = previous.find((example) => example.kind === kind);
      if (existing) {
        let current: unknown;
        try {
          current = JSON.parse(existing.body);
        } catch {
          return;
        }
        const isEmpty = current !== null && typeof current === 'object' && Object.keys(current).length === 0;
        if (!isEmpty) return;
      }

      const text = JSON.stringify(body, null, 2);
      if (findSecrets(text).length) return;
      const data = { body: text, httpStatus, title: 'Depuis Swagger' };
      if (existing) {
        await this.prisma.example.update({ where: { id: existing.id }, data });
      } else {
        await this.prisma.example.create({ data: { endpointId, kind, ...data, order: previous.length } });
      }
    };
    await add('REQUEST', op.requestExample, null);
    if (op.responseExample) await add('RESPONSE_SUCCESS', op.responseExample.body, op.responseExample.status);
  }
}

@Module({ controllers: [IntegrationsController] })
export class IntegrationsModule {}
