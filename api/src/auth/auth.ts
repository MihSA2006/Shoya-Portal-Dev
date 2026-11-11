import { Body, Controller, Get, HttpCode, Injectable, Module, Post, Req, UnauthorizedException, HttpException } from '@nestjs/common';
import { Request } from 'express';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { authenticator } from 'otplib';
import * as QRCode from 'qrcode';
import { PrismaService } from '../prisma/prisma.service';
import { ActivityService, extractIp } from '../activity/activity';
import { AllowWithout2fa, AuthUser, CurrentUser, Public } from '../common/auth';
import { need, str } from '../common/http';

authenticator.options = { window: 1 };

/** Limite simple anti force brute : 5 essais ratés par e-mail sur 15 minutes. */
const attempts = new Map<string, { count: number; until: number }>();
function checkRate(key: string) {
  const a = attempts.get(key);
  if (a && a.count >= 5 && a.until > Date.now()) throw new HttpException('Trop de tentatives, réessayez dans 15 minutes', 429);
}
function fail(key: string) {
  const a = attempts.get(key);
  const until = Date.now() + 15 * 60_000;
  attempts.set(key, { count: a && a.until > Date.now() ? a.count + 1 : 1, until });
}

export const require2fa = () => (process.env.REQUIRE_2FA ?? 'true') !== 'false';

@Injectable()
export class AuthService {
  constructor(private prisma: PrismaService, private jwt: JwtService, private activity: ActivityService) {}

  publicUser(u: { id: number; email: string; name: string; role: string; twoFactorEnabled: boolean; githubLogin: string | null; permissions?: string[] }) {
    return {
      id: u.id,
      email: u.email,
      name: u.name,
      role: u.role,
      twoFactorEnabled: u.twoFactorEnabled,
      githubLogin: u.githubLogin,
      mustSetup2fa: require2fa() && !u.twoFactorEnabled,
      permissions: u.permissions ?? [],
    };
  }

  async session(userId: number, ip?: string | null) {
    const u = await this.prisma.user.update({
      where: { id: userId },
      data: { lastLoginAt: new Date() },
      include: { role: true },
    });
    await this.activity.log({
      type: 'audit.login',
      message: `${u.name} s'est connecté`,
      actorId: u.id,
      ip: ip ?? null,
      result: 'success',
    });

    // Charger les permissions du rôle de l'utilisateur depuis la base de données
    let permissions: string[] = [];
    if (u.roleId) {
      const roleActions = await this.prisma.roleAction.findMany({
        where: { roleId: u.roleId },
        include: { action: true },
      });
      permissions = roleActions.map((ra) => ra.action.code);
    }

    const roleCode = u.role?.code ?? 'DEV';

    const payload = {
      sub: u.id,
      email: u.email,
      role: roleCode,
      roleId: u.roleId,
      permissions,
    };

    return { token: await this.jwt.signAsync(payload), user: this.publicUser({ ...u, role: roleCode, permissions }) };
  }
}

@Controller('auth')
export class AuthController {
  constructor(private prisma: PrismaService, private jwt: JwtService, private auth: AuthService, private activity: ActivityService) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  async login(@Req() req: Request, @Body() body: { email?: string; password?: string }) {
    const email = str(body.email, 'E-mail')!.toLowerCase();
    const password = str(body.password, 'Mot de passe')!;
    const ip = extractIp(req);
    checkRate(email);
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !user.active || !(await bcrypt.compare(password, user.passwordHash))) {
      fail(email);
      // Journalise la tentative échouée si l'utilisateur existe
      if (user) {
        await this.activity.log({ type: 'audit.login_failed', message: `Tentative de connexion échouée pour ${user.name}`, actorId: user.id, ip, result: 'failed' });
      }
      throw new UnauthorizedException('E-mail ou mot de passe incorrect');
    }
    if (user.twoFactorEnabled) {
      const tempToken = await this.jwt.signAsync({ sub: user.id, stage: '2fa' }, { expiresIn: '5m' });
      return { stage: '2fa', tempToken };
    }
    return { stage: 'done', ...(await this.auth.session(user.id, ip)) };
  }

  @Public()
  @Post('login/2fa')
  @HttpCode(200)
  async login2fa(@Req() req: Request, @Body() body: { tempToken?: string; code?: string }) {
    const ip = extractIp(req);
    let payload: { sub: number; stage?: string };
    try {
      payload = await this.jwt.verifyAsync(str(body.tempToken, 'Jeton')!);
    } catch {
      throw new UnauthorizedException('Délai dépassé, recommencez la connexion');
    }
    need(payload.stage === '2fa', 'Jeton invalide');
    const key = `2fa:${payload.sub}`;
    checkRate(key);
    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user?.twoFactorSecret || !authenticator.check(String(body.code ?? '').replace(/\s/g, ''), user.twoFactorSecret)) {
      fail(key);
      if (user) {
        await this.activity.log({ type: 'audit.2fa_failed', message: `Code 2FA incorrect pour ${user.name}`, actorId: user.id, ip, result: 'failed' });
      }
      throw new UnauthorizedException('Code incorrect');
    }
    return { stage: 'done', ...(await this.auth.session(user.id, ip)) };
  }

  @AllowWithout2fa()
  @Get('me')
  async me(@CurrentUser() me: AuthUser) {
    const u = await this.prisma.user.findUniqueOrThrow({
      where: { id: me.id },
      include: { role: true },
    });
    return this.auth.publicUser({ ...u, role: u.role?.code ?? me.role, permissions: me.permissions });
  }

  @AllowWithout2fa()
  @Post('2fa/setup')
  @HttpCode(200)
  async setup(@CurrentUser() me: AuthUser) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: me.id } });
    need(!user.twoFactorEnabled, "La double authentification est déjà active. Demandez à l'admin de la réinitialiser.");
    const secret = authenticator.generateSecret();
    await this.prisma.user.update({ where: { id: me.id }, data: { twoFactorSecret: secret } });
    const otpauthUrl = authenticator.keyuri(user.email, process.env.TOTP_ISSUER ?? 'Portail Dev Shoya', secret);
    return { secret, otpauthUrl, qrDataUrl: await QRCode.toDataURL(otpauthUrl) };
  }

  @AllowWithout2fa()
  @Post('2fa/enable')
  @HttpCode(200)
  async enable(@Req() req: Request, @CurrentUser() me: AuthUser, @Body() body: { code?: string }) {
    const ip = extractIp(req);
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: me.id } });
    need(user.twoFactorSecret, 'Lancez d\'abord la configuration');
    need(authenticator.check(String(body.code ?? '').replace(/\s/g, ''), user.twoFactorSecret!), 'Code incorrect, vérifiez l\'heure de votre téléphone');
    const u = await this.prisma.user.update({ where: { id: me.id }, data: { twoFactorEnabled: true } });
    await this.activity.log({ type: 'audit.2fa_enabled', message: `${u.name} a activé la double authentification`, actorId: u.id, ip, result: 'success' });
    return this.auth.publicUser({ ...u, role: me.role, permissions: me.permissions });
  }

  @AllowWithout2fa()
  @Post('password')
  @HttpCode(200)
  async password(@Req() req: Request, @CurrentUser() me: AuthUser, @Body() body: { current?: string; next?: string }) {
    const ip = extractIp(req);
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: me.id } });
    need(await bcrypt.compare(str(body.current, 'Mot de passe actuel')!, user.passwordHash), 'Mot de passe actuel incorrect');
    const next = str(body.next, 'Nouveau mot de passe')!;
    need(next.length >= 10, 'Le nouveau mot de passe doit faire au moins 10 caractères');
    await this.prisma.user.update({ where: { id: me.id }, data: { passwordHash: await bcrypt.hash(next, 11) } });
    await this.activity.log({ type: 'audit.password_changed', message: `${user.name} a changé son mot de passe`, actorId: me.id, ip, result: 'success' });
    return { ok: true };
  }
}

@Module({ providers: [AuthService], controllers: [AuthController] })
export class AuthModule {}
