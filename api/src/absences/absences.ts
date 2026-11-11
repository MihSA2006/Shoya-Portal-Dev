import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Global,
  Header,
  HttpCode,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { basename, extname, join } from 'path';
import { existsSync, mkdirSync } from 'fs';
import { Response } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { ActivityService } from '../activity/activity';
import { AuthUser, CurrentUser, Roles } from '../common/auth';
import { day, found, int, need, oneOf, str } from '../common/http';
import { AbsenceType } from '../generated/prisma/enums';
import { RequirePermission } from '../permissions/require-permission.decorator';

const UPLOAD_DIR = join(process.cwd(), 'uploads', 'absences');
if (!existsSync(UPLOAD_DIR)) {
  mkdirSync(UPLOAD_DIR, { recursive: true });
}

const absenceStorage = diskStorage({
  destination: (_req, _file, cb) => {
    if (!existsSync(UPLOAD_DIR)) mkdirSync(UPLOAD_DIR, { recursive: true });
    cb(null, UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = extname(file.originalname).toLowerCase();
    const cleanBase = file.originalname
      .replace(ext, '')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 40);
    const unique = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
    cb(null, `${cleanBase}-${unique}${ext}`);
  },
});

const absenceFileFilter = (_req: any, file: Express.Multer.File, cb: any) => {
  const allowed = ['.pdf', '.png', '.jpg', '.jpeg'];
  const ext = extname(file.originalname).toLowerCase();
  if (!allowed.includes(ext)) {
    return cb(
      new BadRequestException(
        `Format de fichier non supporté (${ext}). Formats autorisés : PDF, PNG, JPG, JPEG.`
      ),
      false
    );
  }
  cb(null, true);
};

const TYPES = Object.values(AbsenceType) as AbsenceType[];
export const ABSENCE_LABEL: Record<AbsenceType, string> = { CONGE: 'Congé', MALADIE: 'Maladie', PERMISSION: 'Permission', AUTRE: 'Autre' };
const STATUS_LABEL = { PENDING: 'En attente', APPROVED: 'Validée', REJECTED: 'Refusée', CANCELLED: 'Annulée' };

export const toDay = (d: Date) => d.toISOString().slice(0, 10);
export const todayUtc = () => new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);

/** Jours ouvrés (lundi à vendredi) entre deux dates incluses. */
export function workingDays(start: Date, end: Date, halfDay = false) {
  let n = 0;
  for (let d = new Date(start); d <= end; d = new Date(d.getTime() + 86400000)) if (d.getUTCDay() % 6 !== 0) n++;
  return halfDay && n === 1 ? 0.5 : n;
}

@Injectable()
export class AbsencesService {
  constructor(private prisma: PrismaService) {}

  /** Personnes absentes (absence validée) à une date donnée. */
  async absentOn(date = todayUtc()) {
    const rows = await this.prisma.absence.findMany({ where: { status: 'APPROVED', startDate: { lte: date }, endDate: { gte: date } }, select: { userId: true, type: true, endDate: true, halfDay: true } });
    return new Map(rows.map((r) => [r.userId, r]));
  }

  /** Jours ouvrés d'absence validée d'un utilisateur dans une période (pour ne pas compter ces jours dans les alertes d'inactivité). */
  async absentDaysBetween(userId: number, from: Date, to: Date) {
    const rows = await this.prisma.absence.findMany({ where: { userId, status: 'APPROVED', startDate: { lte: to }, endDate: { gte: from } } });
    let n = 0;
    for (const r of rows) n += workingDays(r.startDate > from ? r.startDate : from, r.endDate < to ? r.endDate : to);
    return n;
  }
}

@Controller('absences')
export class AbsencesController {
  constructor(private prisma: PrismaService, private activity: ActivityService) {}

  private shape(a: any, me: AuthUser) {
    // Le motif et le type « Maladie » ne sont visibles que par la personne, l'admin et les leads.
    const full = me.role === 'ADMIN' || me.role === 'LEAD' || a.userId === me.id;
    return {
      id: a.id,
      user: a.user,
      userId: a.userId,
      employeeId: a.userId,
      type: full ? a.type : 'AUTRE',
      typeLabel: full ? ABSENCE_LABEL[a.type as AbsenceType] : 'Absent',
      startDate: toDay(a.startDate),
      endDate: toDay(a.endDate),
      fullDay: a.fullDay ?? !a.halfDay,
      halfDay: a.halfDay ?? !a.fullDay,
      startTime: a.startTime ?? null,
      endTime: a.endTime ?? null,
      days: workingDays(a.startDate, a.endDate, a.halfDay),
      reason: full ? a.reason : null,
      attachment: full ? a.attachment : null,
      attachmentUrl: full && a.attachment ? `/api/absences/attachments/${encodeURIComponent(a.attachment)}` : null,
      validatorId: a.validatorId ?? null,
      status: a.status,
      statusLabel: STATUS_LABEL[a.status as keyof typeof STATUS_LABEL],
      reviewer: a.reviewer ?? null,
      reviewNote: full ? a.reviewNote : null,
      reviewedAt: a.reviewedAt,
      createdAt: a.createdAt,
      updatedAt: a.updatedAt,
    };
  }

  @Get()
  async list(@CurrentUser() me: AuthUser, @Query('from') from?: string, @Query('to') to?: string, @Query('userId') userId?: string, @Query('status') status?: string, @Query('mine') mine?: string) {
    const where: any = {};
    if (from) where.endDate = { gte: day(from, 'Début') };
    if (to) where.startDate = { lte: day(to, 'Fin') };
    if (mine === '1') where.userId = me.id;
    else if (userId) where.userId = int(userId, 'Utilisateur');
    if (status) where.status = status;
    else if (mine !== '1') where.status = { in: ['PENDING', 'APPROVED'] };
    // Les demandes en attente des autres ne sont visibles que par ceux qui valident.
    if (!['ADMIN', 'LEAD'].includes(me.role) && mine !== '1') where.OR = [{ status: 'APPROVED' }, { userId: me.id }];
    const rows = await this.prisma.absence.findMany({
      where,
      orderBy: { startDate: 'asc' },
      take: 1000,
      include: { user: { select: { id: true, name: true } }, reviewer: { select: { id: true, name: true } } },
    });
    return rows.map((r) => this.shape(r, me));
  }

  @Post()
  async create(@CurrentUser() me: AuthUser, @Body() b: Record<string, unknown>) {
    const onBehalf = b.userId !== undefined && Number(b.userId) !== me.id;
    if (onBehalf) need(me.role === 'ADMIN', "Seul l'admin peut saisir une absence pour quelqu'un d'autre");
    const userId = onBehalf ? int(b.userId, 'Utilisateur') : me.id;
    const user = found(await this.prisma.user.findUnique({ where: { id: userId } }), 'Utilisateur');
    const startDate = day(b.startDate, 'Date de début');
    const endDate = b.endDate ? day(b.endDate, 'Date de fin') : startDate;
    need(endDate >= startDate, 'La date de fin doit être après la date de début');
    need(endDate.getTime() - startDate.getTime() <= 120 * 86400000, 'Une absence ne peut pas dépasser 120 jours');
    const fullDay = b.fullDay !== undefined ? !!b.fullDay : (b.halfDay !== undefined ? !b.halfDay : true);
    const halfDay = b.halfDay !== undefined ? !!b.halfDay : !fullDay;
    need(!halfDay || startDate.getTime() === endDate.getTime(), "La demi-journée ne s'applique qu'à un seul jour");
    const overlap = await this.prisma.absence.findFirst({ where: { userId, status: { in: ['PENDING', 'APPROVED'] }, startDate: { lte: endDate }, endDate: { gte: startDate } } });
    need(!overlap, `Une absence existe déjà sur cette période (${toDay(overlap?.startDate ?? startDate)} → ${toDay(overlap?.endDate ?? endDate)})`);
    const autoApprove = me.role === 'ADMIN';
    const a = await this.prisma.absence.create({
      data: {
        userId,
        type: oneOf(b.type ?? 'CONGE', TYPES, "Type d'absence"),
        startDate,
        endDate,
        fullDay,
        halfDay,
        startTime: str(b.startTime, 'Heure de début', { optional: true, max: 10 }) ?? null,
        endTime: str(b.endTime, 'Heure de fin', { optional: true, max: 10 }) ?? null,
        reason: str(b.reason, 'Motif', { optional: true, max: 500 }) ?? null,
        attachment: str(b.attachment, 'Justificatif', { optional: true, max: 255 }) ?? null,
        validatorId: str(b.validatorId, 'Validateur', { optional: true, max: 100 }) ?? null,
        status: autoApprove ? 'APPROVED' : 'PENDING',
        reviewerId: autoApprove ? me.id : null,
        reviewedAt: autoApprove ? new Date() : null,
      },
      include: { user: { select: { id: true, name: true } }, reviewer: { select: { id: true, name: true } } },
    });
    const period = startDate.getTime() === endDate.getTime() ? `le ${toDay(startDate)}${halfDay ? ' (demi-journée)' : ''}` : `du ${toDay(startDate)} au ${toDay(endDate)}`;
    await this.activity.log({
      type: autoApprove ? 'absence.approved' : 'absence.requested',
      message: autoApprove ? `Absence de ${user.name} ${period} enregistrée` : `${user.name} demande une absence ${period}`,
      actorId: me.id,
      data: { absenceId: a.id },
    });
    return this.shape(a, me);
  }

  @Post(':id/review')
  @Roles('ADMIN', 'LEAD')
  @RequirePermission('absences.review', "Valider ou refuser une demande d'absence")
  @HttpCode(200)
  async review(@CurrentUser() me: AuthUser, @Param('id') id: string, @Body() b: { decision?: string; note?: string }) {
    const a = found(await this.prisma.absence.findUnique({ where: { id: int(id, 'id') }, include: { user: true } }), 'Absence');
    if (a.userId === me.id && me.role !== 'ADMIN') throw new ForbiddenException('Vous ne pouvez pas valider votre propre absence');
    need(a.status === 'PENDING', 'Cette demande a déjà été traitée');
    const decision = oneOf(b.decision, ['APPROVED', 'REJECTED'] as const, 'Décision');
    const updated = await this.prisma.absence.update({
      where: { id: a.id },
      data: { status: decision, reviewerId: me.id, reviewedAt: new Date(), reviewNote: str(b.note, 'Commentaire', { optional: true, max: 500 }) ?? null },
      include: { user: { select: { id: true, name: true } }, reviewer: { select: { id: true, name: true } } },
    });
    await this.activity.log({
      type: decision === 'APPROVED' ? 'absence.approved' : 'absence.rejected',
      message: `${me.name} a ${decision === 'APPROVED' ? 'validé' : 'refusé'} l'absence de ${a.user.name} (${toDay(a.startDate)} → ${toDay(a.endDate)})`,
      actorId: me.id,
      data: { absenceId: a.id, notify: a.userId },
    });
    return this.shape(updated, me);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  async cancel(@CurrentUser() me: AuthUser, @Param('id') id: string) {
    const a = found(await this.prisma.absence.findUnique({ where: { id: int(id, 'id') }, include: { user: true } }), 'Absence');
    const own = a.userId === me.id;
    need(own || me.role === 'ADMIN', "Vous ne pouvez annuler que vos propres absences");
    need(['PENDING', 'APPROVED'].includes(a.status), 'Cette absence est déjà close');
    if (own && me.role !== 'ADMIN' && a.status === 'APPROVED') need(a.startDate > todayUtc(), "Une absence validée déjà commencée ne peut être annulée que par l'admin");
    await this.prisma.absence.update({ where: { id: a.id }, data: { status: 'CANCELLED' } });
    await this.activity.log({ type: 'absence.cancelled', message: `Absence de ${a.user.name} (${toDay(a.startDate)} → ${toDay(a.endDate)}) annulée`, actorId: me.id });
    return { ok: true };
  }

  @Patch(':id')
  async update(@CurrentUser() me: AuthUser, @Param('id') id: string, @Body() b: Record<string, unknown>) {
    const a = found(await this.prisma.absence.findUnique({ where: { id: int(id, 'id') }, include: { user: true } }), 'Absence');
    const own = a.userId === me.id;
    need(own || me.role === 'ADMIN', "Vous ne pouvez modifier que vos propres absences");
    need(a.status === 'PENDING' || me.role === 'ADMIN', "Seule une demande en attente peut être modifiée");

    const startDate = b.startDate ? day(b.startDate, 'Date de début') : a.startDate;
    const endDate = b.endDate ? day(b.endDate, 'Date de fin') : (b.startDate ? startDate : a.endDate);
    need(endDate >= startDate, 'La date de fin doit être après la date de début');
    need(endDate.getTime() - startDate.getTime() <= 120 * 86400000, 'Une absence ne peut pas dépasser 120 jours');

    const fullDay = b.fullDay !== undefined ? !!b.fullDay : (b.halfDay !== undefined ? !b.halfDay : a.fullDay);
    const halfDay = b.halfDay !== undefined ? !!b.halfDay : !fullDay;
    need(!halfDay || startDate.getTime() === endDate.getTime(), "La demi-journée ne s'applique qu'à un seul jour");

    const overlap = await this.prisma.absence.findFirst({
      where: {
        id: { not: a.id },
        userId: a.userId,
        status: { in: ['PENDING', 'APPROVED'] },
        startDate: { lte: endDate },
        endDate: { gte: startDate },
      },
    });
    need(!overlap, `Une autre absence existe déjà sur cette période (${toDay(overlap?.startDate ?? startDate)} → ${toDay(overlap?.endDate ?? endDate)})`);

    const data: any = {};
    if (b.type !== undefined) data.type = oneOf(b.type, TYPES, "Type d'absence");
    data.startDate = startDate;
    data.endDate = endDate;
    data.fullDay = fullDay;
    data.halfDay = halfDay;
    if (b.startTime !== undefined) data.startTime = str(b.startTime, 'Heure de début', { optional: true, max: 10 }) ?? null;
    if (b.endTime !== undefined) data.endTime = str(b.endTime, 'Heure de fin', { optional: true, max: 10 }) ?? null;
    if (b.reason !== undefined) data.reason = str(b.reason, 'Motif', { optional: true, max: 500 }) ?? null;
    if (b.attachment !== undefined) data.attachment = str(b.attachment, 'Justificatif', { optional: true, max: 255 }) ?? null;
    if (b.validatorId !== undefined) data.validatorId = str(b.validatorId, 'Validateur', { optional: true, max: 100 }) ?? null;

    const updated = await this.prisma.absence.update({
      where: { id: a.id },
      data,
      include: { user: { select: { id: true, name: true } }, reviewer: { select: { id: true, name: true } } },
    });

    await this.activity.log({
      type: 'absence.updated',
      message: `Absence de ${a.user.name} mise à jour`,
      actorId: me.id,
      data: { absenceId: a.id },
    });

    return this.shape(updated, me);
  }

  @Delete(':id')
  @HttpCode(200)
  async delete(@CurrentUser() me: AuthUser, @Param('id') id: string) {
    const a = found(await this.prisma.absence.findUnique({ where: { id: int(id, 'id') }, include: { user: true } }), 'Absence');
    const own = a.userId === me.id;
    need(own || me.role === 'ADMIN', "Vous ne pouvez supprimer que vos propres absences");
    if (a.status === 'PENDING') {
      await this.prisma.absence.delete({ where: { id: a.id } });
      await this.activity.log({ type: 'absence.deleted', message: `Demande d'absence de ${a.user.name} supprimée`, actorId: me.id });
      return { ok: true, deleted: true };
    }
    need(['APPROVED'].includes(a.status), 'Cette absence est déjà close');
    if (own && me.role !== 'ADMIN') need(a.startDate > todayUtc(), "Une absence validée déjà commencée ne peut être annulée que par l'admin");
    await this.prisma.absence.update({ where: { id: a.id }, data: { status: 'CANCELLED' } });
    await this.activity.log({ type: 'absence.cancelled', message: `Absence de ${a.user.name} annulée`, actorId: me.id });
    return { ok: true, cancelled: true };
  }

  /** Téléversement d'un justificatif pour une absence. */
  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: absenceStorage,
      fileFilter: absenceFileFilter,
      limits: { fileSize: 10 * 1024 * 1024 }, // 10 Mo
    }),
  )
  uploadAttachment(@CurrentUser() me: AuthUser, @UploadedFile() file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('Aucun fichier fourni');
    return {
      filename: file.filename,
      originalName: file.originalname,
      size: file.size,
      mimetype: file.mimetype,
      url: `/api/absences/attachments/${encodeURIComponent(file.filename)}`,
    };
  }

  /** Récupération sécurisée d'un justificatif téléversé. */
  @Get('attachments/:filename')
  async getAttachment(
    @CurrentUser() me: AuthUser,
    @Param('filename') filename: string,
    @Res() res: Response,
  ) {
    const safeName = basename(filename);
    const filePath = join(UPLOAD_DIR, safeName);
    if (!existsSync(filePath)) {
      throw new NotFoundException('Fichier introuvable');
    }

    // Sécurité : l'admin et les leads ont accès à tous les justificatifs,
    // sinon l'utilisateur doit être le propriétaire de l'absence rattachée.
    if (!['ADMIN', 'LEAD'].includes(me.role)) {
      const absence = await this.prisma.absence.findFirst({
        where: { attachment: safeName, userId: me.id },
      });
      if (!absence) {
        throw new ForbiddenException("Vous n'êtes pas autorisé à consulter ce justificatif");
      }
    }

    return res.sendFile(filePath);
  }

  /** Historique exportable (CSV, ouverture directe dans Excel). */
  @Get('export')
  @Roles('ADMIN')
  @RequirePermission('absences.export', "Exporter l'historique des absences")
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="absences.csv"')
  async export(@Query('year') year?: string) {
    const y = year ? int(year, 'Année') : new Date().getUTCFullYear();
    const rows = await this.prisma.absence.findMany({
      where: { startDate: { lte: new Date(`${y}-12-31T00:00:00Z`) }, endDate: { gte: new Date(`${y}-01-01T00:00:00Z`) } },
      orderBy: [{ userId: 'asc' }, { startDate: 'asc' }],
      include: { user: true, reviewer: true },
    });
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [['Personne', 'Type', 'Début', 'Fin', 'Jours ouvrés', 'Statut', 'Motif', 'Validée par', 'Commentaire'].map(esc).join(';')];
    for (const r of rows) {
      lines.push([r.user.name, ABSENCE_LABEL[r.type], toDay(r.startDate), toDay(r.endDate), String(workingDays(r.startDate, r.endDate, r.halfDay)).replace('.', ','), STATUS_LABEL[r.status], r.reason, r.reviewer?.name, r.reviewNote].map(esc).join(';'));
    }
    return '﻿' + lines.join('\r\n');
  }
}

@Global()
@Module({ providers: [AbsencesService], controllers: [AbsencesController], exports: [AbsencesService] })
export class AbsencesModule {}
