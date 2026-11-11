import {
  CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata,
  UnauthorizedException, createParamDecorator,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';

export const IS_PUBLIC = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC, true);
export const ROLES = 'roles';
export const Roles = (...roles: string[]) => SetMetadata(ROLES, roles);
/** Route accessible même si la double authentification n'est pas encore configurée */
export const ALLOW_NO_2FA = 'allowNo2fa';
export const AllowWithout2fa = () => SetMetadata(ALLOW_NO_2FA, true);

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  role: string;
  roleId?: number;
  twoFactorEnabled: boolean;
  permissions?: string[];
}

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser => {
  return ctx.switchToHttp().getRequest().user;
});

/** Garde globale : JWT obligatoire sauf @Public(), puis contrôle des rôles. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private reflector: Reflector, private jwt: JwtService, private prisma: PrismaService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const req = ctx.switchToHttp().getRequest();
    const header: string | undefined = req.headers.authorization;
    // Le flux temps réel (EventSource) ne peut pas envoyer d'en-tête : jeton en paramètre.
    const token = header?.startsWith('Bearer ') ? header.slice(7) : (req.query?.access_token as string | undefined);
    if (!token) throw new UnauthorizedException('Connexion requise');

    let payload: { sub: number; email?: string; role?: string; permissions?: string[]; stage?: string };
    try {
      payload = await this.jwt.verifyAsync(token);
    } catch {
      throw new UnauthorizedException('Session expirée, reconnectez-vous');
    }
    if (payload.stage === '2fa') throw new UnauthorizedException('Code de double authentification requis');

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: { role: true },
    });
    if (!user || !user.active) throw new UnauthorizedException('Compte désactivé');

    const roleCode = user.role?.code ?? 'DEV';

    req.user = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: roleCode,
      roleId: user.roleId ?? undefined,
      twoFactorEnabled: user.twoFactorEnabled,
      permissions: Array.isArray(payload.permissions) ? payload.permissions : [],
    } satisfies AuthUser;

    const require2fa = (process.env.REQUIRE_2FA ?? 'true') !== 'false';
    if (require2fa && !user.twoFactorEnabled && !this.reflector.getAllAndOverride<boolean>(ALLOW_NO_2FA, targets)) {
      throw new ForbiddenException({ message: 'Configurez la double authentification pour continuer', code: 'SETUP_2FA' });
    }

    const roles = this.reflector.getAllAndOverride<string[]>(ROLES, targets);
    if (roles?.length && !roles.includes(roleCode)) throw new ForbiddenException("Vous n'avez pas les droits pour cette action");
    return true;
  }
}
