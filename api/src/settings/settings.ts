import { Body, Controller, Get, Global, Injectable, Module, Put } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Roles } from '../common/auth';
import { need } from '../common/http';
import { RequirePermission } from '../permissions/require-permission.decorator';

/** Seuils d'alerte réglables par l'admin (cahier des charges §7). */
export const DEFAULT_SETTINGS = {
  docDelayHours: '48', // endpoint en production sans fiche complète → escalade au lead
  prStaleDays: '3', // Pull Request ouverte depuis N jours ouvrés
  inactivityDays: '3', // tâche en développement sans activité GitHub
  dailyDigestHour: '8', // heure d'envoi du récapitulatif (heure du serveur)
  codeLanguages: 'curl,javascript,php',
};
export type SettingKey = keyof typeof DEFAULT_SETTINGS;

@Injectable()
export class SettingsService {
  constructor(private prisma: PrismaService) {}
  async all(): Promise<Record<SettingKey, string>> {
    const rows = await this.prisma.setting.findMany();
    const out = { ...DEFAULT_SETTINGS };
    for (const r of rows) if (r.key in out) (out as any)[r.key] = r.value;
    return out;
  }
  async num(key: SettingKey) {
    return Number((await this.all())[key]);
  }
}

@Controller('settings')
export class SettingsController {
  constructor(private settings: SettingsService, private prisma: PrismaService) {}
  @Get()
  get() {
    return this.settings.all();
  }
  @Put()
  @Roles('ADMIN')
  @RequirePermission('settings.update', 'Modifier les réglages du portail')
  async put(@Body() body: Record<string, unknown>) {
    for (const [k, v] of Object.entries(body)) {
      need(k in DEFAULT_SETTINGS, `Réglage inconnu : ${k}`);
      need(typeof v === 'string' || typeof v === 'number', `Valeur invalide pour ${k}`);
      if (k !== 'codeLanguages') need(Number(v) >= 0, `${k} doit être un nombre positif`);
      await this.prisma.setting.upsert({ where: { key: k }, update: { value: String(v) }, create: { key: k, value: String(v) } });
    }
    return this.settings.all();
  }
}

@Global()
@Module({ providers: [SettingsService], controllers: [SettingsController], exports: [SettingsService] })
export class SettingsModule {}
