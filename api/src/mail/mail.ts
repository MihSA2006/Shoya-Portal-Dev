import { Injectable, Logger, Module } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import * as nodemailer from 'nodemailer';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings';
import { DashboardModule, DashboardService } from '../dashboard/dashboard';
import { AbsencesService } from '../absences/absences';

/** Récapitulatif quotidien par e-mail (direction, leads, responsable doc). */
@Injectable()
export class DigestService {
  private log = new Logger('Récapitulatif');
  private transport = process.env.SMTP_HOST
    ? nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT ?? 587),
        secure: Number(process.env.SMTP_PORT ?? 587) === 465,
        auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
      })
    : null;
  private lastSent = '';

  constructor(private prisma: PrismaService, private settings: SettingsService, private dash: DashboardService, private absences: AbsencesService) {}

  @Cron('0 */15 * * * 1-5')
  async tick() {
    const hour = Number((await this.settings.all()).dailyDigestHour);
    const now = new Date();
    const key = now.toISOString().slice(0, 10);
    if (now.getHours() !== hour || this.lastSent === key) return;
    this.lastSent = key;
    await this.send().catch((e) => this.log.error(e.message));
  }

  async send() {
    const alerts = await this.dash.alerts(null);
    const absent = await this.absences.absentOn();
    const absentNames = (await this.prisma.user.findMany({ where: { id: { in: [...absent.keys()] } }, select: { name: true } })).map((u) => u.name);
    const pending = await this.prisma.absence.count({ where: { status: 'PENDING' } });
    const url = process.env.APP_URL ?? 'http://localhost:5173';
    const recipients = await this.prisma.user.findMany({
      where: { active: true, role: { code: { in: ['ADMIN', 'LEAD', 'DOC'] } } },
      include: { role: true },
    });
    for (const r of recipients) {
      const roleCode = r.role?.code ?? '';
      const mine = alerts.filter((a) => roleCode === 'ADMIN' || (roleCode === 'DOC' && /doc/i.test(a.to)) || (roleCode === 'LEAD' && /lead/i.test(a.to)));
      const lines = [
        `Bonjour ${r.name.split(' ')[0]},`,
        '',
        mine.length ? `${mine.length} point(s) à traiter :` : 'Aucune alerte aujourd’hui.',
        ...mine.slice(0, 30).map((a) => `• ${a.message}`),
        '',
        absentNames.length ? `Absents aujourd’hui : ${absentNames.join(', ')}` : 'Toute l’équipe est présente.',
        roleCode !== 'DOC' && pending ? `${pending} demande(s) d’absence en attente de validation.` : '',
        '',
        `Tableau de bord : ${url}/tableau-de-bord`,
      ].filter((l) => l !== undefined);
      const text = lines.join('\n');
      if (!this.transport) {
        this.log.log(`(SMTP non configuré) récapitulatif pour ${r.email} :\n${text}`);
        continue;
      }
      await this.transport.sendMail({ from: process.env.SMTP_FROM ?? 'Portail Dev Shoya <no-reply@shoya.local>', to: r.email, subject: `Portail Dev — ${mine.length} point(s) à traiter`, text });
    }
  }
}

@Module({ imports: [DashboardModule], providers: [DigestService] })
export class MailModule {}
