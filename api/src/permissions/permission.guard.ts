import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSION_METADATA_KEY, PermissionDefinition } from './require-permission.decorator';

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermission = this.reflector.getAllAndOverride<PermissionDefinition | undefined>(
      PERMISSION_METADATA_KEY,
      [context.getHandler(), context.getClass()],
    );

    // Les routes qui ne possèdent pas @RequirePermission ne sont pas bloquées
    if (!requiredPermission) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('Utilisateur non authentifié');
    }

    // Le tableau permissions est lu exclusivement depuis le JWT (aucune requête SQL)
    const permissions: string[] = Array.isArray(user.permissions) ? user.permissions : [];

    if (!permissions.includes(requiredPermission.code)) {
      throw new ForbiddenException(
        `Action interdite : vous n'avez pas la permission requise ('${requiredPermission.code}' - ${requiredPermission.label})`,
      );
    }

    return true;
  }
}
