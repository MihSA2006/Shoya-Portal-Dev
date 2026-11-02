import { Body, Controller, Get, Module, Param, Patch, Post } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { ActivityService } from '../activity/activity';
import { AuthUser, CurrentUser, Roles } from '../common/auth';
import { found, int, need, oneOf, str } from '../common/http';
import { Role } from '../generated/prisma/enums';

const ROLES = Object.values(Role) as Role[];
const ROLE_LABEL: Record<Role, string> = { ADMIN: 'Admin', LEAD: 'Lead dev', DEV: 'Développeur', DOC: 'Responsable documentation', READER: 'Lecteur' };

function tempPassword() {
  return randomBytes(9).toString('base64url');
}

@Controller('users')
export class UsersController {
  constructor(private prisma: PrismaService, private activity: ActivityService) {}

  /** Liste légère pour tout le monde (assignation des tâches, filtres) ; détails pour l'admin. */
  @Get()
  async list(@CurrentUser() me: AuthUser) {
    const users = await this.prisma.user.findMany({ orderBy: { name: 'asc' }, include: { projectAccess: true } });
    return users.map((u) =>
      me.role === 'ADMIN'
        ? { id: u.id, email: u.email, name: u.name, role: u.role, githubLogin: u.githubLogin, active: u.active, twoFactorEnabled: u.twoFactorEnabled, lastLoginAt: u.lastLoginAt, projectIds: u.projectAccess.map((p) => p.projectId) }
        : { id: u.id, name: u.name, role: u.role, githubLogin: u.githubLogin, active: u.active },
    );
  }

  @Post()
  @Roles('ADMIN')
  async create(@CurrentUser() me: AuthUser, @Body() b: Record<string, unknown>) {
    const email = str(b.email, 'E-mail')!.toLowerCase();
    need(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email), 'E-mail invalide');
    need(!(await this.prisma.user.findUnique({ where: { email } })), 'Cet e-mail existe déjà');
    const password = tempPassword();
    const u = await this.prisma.user.create({
      data: {
        email,
        name: str(b.name, 'Nom')!,
        role: oneOf(b.role ?? 'DEV', ROLES, 'Rôle'),
        githubLogin: str(b.githubLogin, 'Identifiant GitHub', { optional: true }) ?? null,
        passwordHash: await bcrypt.hash(password, 11),
        projectAccess: Array.isArray(b.projectIds) ? { create: (b.projectIds as unknown[]).map((id) => ({ projectId: int(id, 'Projet') })) } : undefined,
      },
    });
    await this.activity.log({ type: 'audit.user_created', message: `${me.name} a créé le compte de ${u.name} (${ROLE_LABEL[u.role]})`, actorId: me.id });
    return { id: u.id, temporaryPassword: password };
  }

  @Patch(':id')
  @Roles('ADMIN')
  async update(@CurrentUser() me: AuthUser, @Param('id') id: string, @Body() b: Record<string, unknown>) {
    const user = found(await this.prisma.user.findUnique({ where: { id: int(id, 'id') } }), 'Utilisateur');
    const role = b.role !== undefined ? oneOf(b.role, ROLES, 'Rôle') : undefined;
    if (user.id === me.id) need(role === undefined || role === 'ADMIN', 'Vous ne pouvez pas retirer votre propre rôle admin');
    if (user.id === me.id) need(b.active !== false, 'Vous ne pouvez pas désactiver votre propre compte');
    const u = await this.prisma.user.update({
      where: { id: user.id },
      data: {
        name: b.name !== undefined ? str(b.name, 'Nom') : undefined,
        role,
        githubLogin: b.githubLogin !== undefined ? str(b.githubLogin, 'Identifiant GitHub', { optional: true }) ?? null : undefined,
        active: typeof b.active === 'boolean' ? b.active : undefined,
      },
    });
    if (Array.isArray(b.projectIds)) {
      await this.prisma.projectAccess.deleteMany({ where: { userId: u.id } });
      for (const pid of b.projectIds) await this.prisma.projectAccess.create({ data: { userId: u.id, projectId: int(pid, 'Projet') } });
    }
    if (role && role !== user.role) await this.activity.log({ type: 'audit.role_changed', message: `${me.name} a changé le rôle de ${u.name} : ${ROLE_LABEL[user.role]} → ${ROLE_LABEL[role]}`, actorId: me.id });
    if (b.active === false && user.active) await this.activity.log({ type: 'audit.user_disabled', message: `${me.name} a désactivé le compte de ${u.name}`, actorId: me.id });
    return { ok: true };
  }

  @Post(':id/reset-password')
  @Roles('ADMIN')
  async resetPassword(@CurrentUser() me: AuthUser, @Param('id') id: string) {
    const password = tempPassword();
    const u = await this.prisma.user.update({ where: { id: int(id, 'id') }, data: { passwordHash: await bcrypt.hash(password, 11) } });
    await this.activity.log({ type: 'audit.password_reset', message: `${me.name} a réinitialisé le mot de passe de ${u.name}`, actorId: me.id });
    return { temporaryPassword: password };
  }

  @Post(':id/reset-2fa')
  @Roles('ADMIN')
  async reset2fa(@CurrentUser() me: AuthUser, @Param('id') id: string) {
    const u = await this.prisma.user.update({ where: { id: int(id, 'id') }, data: { twoFactorEnabled: false, twoFactorSecret: null } });
    await this.activity.log({ type: 'audit.2fa_reset', message: `${me.name} a réinitialisé la double authentification de ${u.name}`, actorId: me.id });
    return { ok: true };
  }
}

@Module({ controllers: [UsersController] })
export class UsersModule {}
