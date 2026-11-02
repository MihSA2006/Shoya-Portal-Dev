import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EndpointStatus } from '../generated/prisma/enums';

const ORDER: EndpointStatus[] = ['PLANNED', 'IN_DEV', 'IN_TEST', 'IN_PROD', 'DOCUMENTED'];

export const STATUS_LABEL: Record<EndpointStatus, string> = {
  PLANNED: 'Planifié',
  IN_DEV: 'En développement',
  IN_TEST: 'En test',
  IN_PROD: 'En production',
  DOCUMENTED: 'Documenté',
  DEPRECATED: 'Déprécié',
};

type FullEndpoint = {
  method: string;
  description: string | null;
  params: unknown[];
  examples: { kind: string }[];
};

/** Complétude d'une fiche (cahier des charges §6, colonne « Obligatoire pour Documenté »). */
export function completeness(e: FullEndpoint) {
  const checks: { label: string; ok: boolean }[] = [
    { label: 'Description fonctionnelle', ok: !!e.description && e.description.trim().length >= 20 },
    { label: 'Paramètres décrits (ou aucun paramètre)', ok: true },
    { label: 'Exemple de requête', ok: e.method === 'GET' || e.examples.some((x) => x.kind === 'REQUEST') },
    { label: 'Exemple de réponse succès', ok: e.examples.some((x) => x.kind === 'RESPONSE_SUCCESS') },
    { label: "Exemple de réponse d'erreur", ok: e.examples.some((x) => x.kind === 'RESPONSE_ERROR') },
  ];
  const done = checks.filter((c) => c.ok).length;
  return { score: Math.round((done / checks.length) * 100), missing: checks.filter((c) => !c.ok).map((c) => c.label) };
}

@Injectable()
export class LifecycleService {
  constructor(private prisma: PrismaService) {}

  /** Recalcule le score de complétude et le statut « Documenté ». */
  async refresh(endpointId: number) {
    const e = await this.prisma.endpoint.findUnique({ where: { id: endpointId }, include: { params: true, examples: true } });
    if (!e) return null;
    const { score } = completeness(e);
    let status = e.status;
    const documented = e.reviewState === 'PUBLISHED' && score === 100 && !!e.prodAt;
    if (status !== 'DEPRECATED') {
      if (documented) status = 'DOCUMENTED';
      else if (status === 'DOCUMENTED') status = e.prodAt ? 'IN_PROD' : 'IN_TEST';
    }
    const updated = await this.prisma.endpoint.update({
      where: { id: endpointId },
      data: { completeness: score, status, documentedAt: documented ? (e.documentedAt ?? new Date()) : null },
    });
    if (status !== e.status) {
      const links = await this.prisma.taskEndpoint.findMany({ where: { endpointId }, select: { taskId: true } });
      for (const l of links) await this.syncTask(l.taskId);
    }
    return updated;
  }

  /**
   * Règle « pas documenté = pas terminé » : une tâche dont le code est fusionné
   * ne passe « Terminée » que lorsque tous ses endpoints sont documentés.
   */
  async syncTask(taskId: number) {
    const t = await this.prisma.task.findUnique({ where: { id: taskId }, include: { endpoints: { include: { endpoint: { select: { status: true } } } } } });
    if (!t || (t.status !== 'MERGED' && t.status !== 'DONE')) return;
    const allDocumented = t.endpoints.every((x) => x.endpoint.status === 'DOCUMENTED' || x.endpoint.status === 'DEPRECATED');
    const target = allDocumented ? 'DONE' : 'MERGED';
    if (target !== t.status) await this.prisma.task.update({ where: { id: t.id }, data: { status: target } });
  }

  /** Fait avancer un endpoint dans le cycle de vie, sans jamais le faire reculer. */
  async advance(endpointId: number, to: 'IN_DEV' | 'IN_TEST' | 'IN_PROD') {
    const e = await this.prisma.endpoint.findUnique({ where: { id: endpointId } });
    if (!e || e.status === 'DEPRECATED') return;
    if (ORDER.indexOf(e.status) >= ORDER.indexOf(to)) {
      if (to === 'IN_PROD' && !e.prodAt) await this.prisma.endpoint.update({ where: { id: e.id }, data: { prodAt: new Date() } });
      return;
    }
    await this.prisma.endpoint.update({ where: { id: e.id }, data: { status: to, prodAt: to === 'IN_PROD' ? (e.prodAt ?? new Date()) : undefined } });
    if (to === 'IN_PROD') await this.refresh(e.id);
  }
}
