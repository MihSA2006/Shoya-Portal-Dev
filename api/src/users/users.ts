import { Body, Controller, Get, Module, Param, Patch, Post } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { ActivityService } from '../activity/activity';
import { AuthUser, CurrentUser, Roles } from '../common/auth';
import { found, int, need, str } from '../common/http';
import { RequirePermission } from '../permissions/require-permission.decorator';

function tempPassword() {
  return randomBytes(9).toString('base64url');
}

@Controller('users')
export class UsersController {
  constructor(private prisma: PrismaService, private activity: ActivityService) {}

  /** Liste légère pour tout le monde (assignation des tâches, filtres) ; détails pour l'admin. */
  @Get()
  async list(@CurrentUser() me: AuthUser) {
    const users = await this.prisma.user.findMany({
      orderBy: { name: 'asc' },
      include: { projectAccess: true, role: true },
    });
    return users.map((u) => {
      const roleCode = u.role?.code ?? 'DEV';
      return me.role === 'ADMIN'
        ? { id: u.id, email: u.email, name: u.name, role: roleCode, roleId: u.roleId, githubLogin: u.githubLogin, active: u.active, twoFactorEnabled: u.twoFactorEnabled, lastLoginAt: u.lastLoginAt, projectIds: u.projectAccess.map((p) => p.projectId) }
        : { id: u.id, name: u.name, role: roleCode, githubLogin: u.githubLogin, active: u.active };
    });
  }

  @Post()
  @Roles('ADMIN')
  @RequirePermission('users.create', 'Créer un compte utilisateur')
  async create(@CurrentUser() me: AuthUser, @Body() b: Record<string, unknown>) {
    const email = str(b.email, 'E-mail')!.toLowerCase();
    need(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email), 'E-mail invalide');
    need(!(await this.prisma.user.findUnique({ where: { email } })), 'Cet e-mail existe déjà');

    let roleId: number | undefined;
    if (b.roleId) {
      roleId = int(b.roleId, 'Rôle');
    } else if (b.role) {
      const r = await this.prisma.role.findFirst({ where: { code: String(b.role).toUpperCase() } });
      if (r) roleId = r.id;
    }
    if (!roleId) {
      const def = (await this.prisma.role.findFirst({ where: { code: 'DEV' } })) ?? (await this.prisma.role.findFirst());
      roleId = def?.id;
    }

    const password = tempPassword();
    const u = await this.prisma.user.create({
      data: {
        email,
        name: str(b.name, 'Nom')!,
        roleId,
        githubLogin: str(b.githubLogin, 'Identifiant GitHub', { optional: true }) ?? null,
        passwordHash: await bcrypt.hash(password, 11),
        projectAccess: Array.isArray(b.projectIds) ? { create: (b.projectIds as unknown[]).map((id) => ({ projectId: int(id, 'Projet') })) } : undefined,
      },
      include: { role: true },
    });
    const roleLabel = u.role?.label ?? u.role?.code ?? 'Utilisateur';
    await this.activity.log({ type: 'audit.user_created', message: `${me.name} a créé le compte de ${u.name} (${roleLabel})`, actorId: me.id });
    return { id: u.id, temporaryPassword: password };
  }

  @Patch(':id')
  @Roles('ADMIN')
  @RequirePermission('users.update', "Modifier les informations d'un utilisateur")
  async update(@CurrentUser() me: AuthUser, @Param('id') id: string, @Body() b: Record<string, unknown>) {
    const user = found(await this.prisma.user.findUnique({ where: { id: int(id, 'id') }, include: { role: true } }), 'Utilisateur');

    let targetRoleId: number | undefined;
    let targetRoleCode: string | undefined;
    if (b.roleId !== undefined) {
      targetRoleId = int(b.roleId, 'Rôle');
      const r = await this.prisma.role.findUnique({ where: { id: targetRoleId } });
      targetRoleCode = r?.code;
    } else if (b.role !== undefined) {
      targetRoleCode = String(b.role).toUpperCase();
      const r = await this.prisma.role.findFirst({ where: { code: targetRoleCode } });
      targetRoleId = r?.id;
    }

    if (user.id === me.id) need(targetRoleCode === undefined || targetRoleCode === 'ADMIN', 'Vous ne pouvez pas retirer votre propre rôle admin');
    if (user.id === me.id) need(b.active !== false, 'Vous ne pouvez pas désactiver votre propre compte');

    const u = await this.prisma.user.update({
      where: { id: user.id },
      data: {
        name: b.name !== undefined ? str(b.name, 'Nom') : undefined,
        roleId: targetRoleId !== undefined ? targetRoleId : undefined,
        githubLogin: b.githubLogin !== undefined ? str(b.githubLogin, 'Identifiant GitHub', { optional: true }) ?? null : undefined,
        active: typeof b.active === 'boolean' ? b.active : undefined,
      },
      include: { role: true },
    });

    if (Array.isArray(b.projectIds)) {
      await this.prisma.projectAccess.deleteMany({ where: { userId: u.id } });
      for (const pid of b.projectIds) await this.prisma.projectAccess.create({ data: { userId: u.id, projectId: int(pid, 'Projet') } });
    }

    const prevRole = user.role?.label ?? user.role?.code ?? 'Inconnu';
    const nextRole = u.role?.label ?? u.role?.code ?? 'Inconnu';
    if (targetRoleId !== undefined && user.roleId !== u.roleId) {
      await this.activity.log({ type: 'audit.role_changed', message: `${me.name} a changé le rôle de ${u.name} : ${prevRole} → ${nextRole}`, actorId: me.id });
    }
    if (b.active === false && user.active) await this.activity.log({ type: 'audit.user_disabled', message: `${me.name} a désactivé le compte de ${u.name}`, actorId: me.id });
    return { ok: true };
  }

  @Post(':id/reset-password')
  @Roles('ADMIN')
  @RequirePermission('users.reset_password', "Réinitialiser le mot de passe d'un utilisateur")
  async resetPassword(@CurrentUser() me: AuthUser, @Param('id') id: string) {
    const password = tempPassword();
    const u = await this.prisma.user.update({ where: { id: int(id, 'id') }, data: { passwordHash: await bcrypt.hash(password, 11) } });
    await this.activity.log({ type: 'audit.password_reset', message: `${me.name} a réinitialisé le mot de passe de ${u.name}`, actorId: me.id });
    return { temporaryPassword: password };
  }

  @Post(':id/reset-2fa')
  @Roles('ADMIN')
  @RequirePermission('users.reset_2fa', "Réinitialiser la double authentification d'un utilisateur")
  async reset2fa(@CurrentUser() me: AuthUser, @Param('id') id: string) {
    const u = await this.prisma.user.update({ where: { id: int(id, 'id') }, data: { twoFactorEnabled: false, twoFactorSecret: null } });
    await this.activity.log({ type: 'audit.2fa_reset', message: `${me.name} a réinitialisé la double authentification de ${u.name}`, actorId: me.id });
    return { ok: true };
  }
}

@Module({ controllers: [UsersController] })
export class UsersModule {}
