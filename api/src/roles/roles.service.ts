import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class RolesService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Trouve un rôle par son ID numérique ou par son code (ex: 'ADMIN', 'admin', 1).
   */
  async findRole(identifier: string | number) {
    if (typeof identifier === 'number' || /^\d+$/.test(String(identifier))) {
      const r = await this.prisma.role.findUnique({
        where: { id: Number(identifier) },
        include: { permissions: { include: { action: true } } },
      });
      if (r) return r;
    }

    const strId = String(identifier).trim();
    const r = await this.prisma.role.findFirst({
      where: {
        OR: [
          { code: strId },
          { code: strId.toUpperCase() },
          { code: strId.toLowerCase() },
        ],
      },
      include: { permissions: { include: { action: true } } },
    });

    if (!r) {
      throw new NotFoundException(`Rôle '${identifier}' introuvable`);
    }
    return r;
  }

  /**
   * Retourne tous les rôles avec leurs permissions attribuées et le groupement par module.
   */
  async listRolesWithPermissions() {
    const roles = await this.prisma.role.findMany({
      include: {
        permissions: {
          include: { action: true },
        },
      },
      orderBy: { id: 'asc' },
    });

    return roles.map((role) => {
      const actions = role.permissions.map((ra) => ({
        id: ra.action.id,
        code: ra.action.code,
        label: ra.action.label,
        module: ra.action.code.includes('.')
          ? ra.action.code.split('.')[0]
          : ra.action.code.includes('_')
            ? ra.action.code.split('_')[0].toLowerCase()
            : 'general',
      }));

      // Groupement par module
      const modules: Record<string, typeof actions> = {};
      for (const a of actions) {
        if (!modules[a.module]) modules[a.module] = [];
        modules[a.module].push(a);
      }

      return {
        id: role.code.toLowerCase(),
        dbId: role.id,
        role: role.code,
        code: role.code,
        label: role.label,
        description: role.description ?? '',
        color: role.color ?? 'var(--accent)',
        system: role.system,
        locked: role.locked,
        permissionsCount: actions.length,
        actions: actions.map((a) => a.code),
        actionsDetails: actions,
        modules,
      };
    });
  }

  /**
   * Retourne les permissions associées à un rôle spécifique.
   */
  async getRolePermissions(roleStr: string) {
    const role = await this.findRole(roleStr);

    const actions = role.permissions.map((ra) => ({
      id: ra.action.id,
      code: ra.action.code,
      label: ra.action.label,
      module: ra.action.code.includes('.')
        ? ra.action.code.split('.')[0]
        : ra.action.code.includes('_')
          ? ra.action.code.split('_')[0].toLowerCase()
          : 'general',
    }));

    const modules: Record<string, typeof actions> = {};
    for (const a of actions) {
      if (!modules[a.module]) modules[a.module] = [];
      modules[a.module].push(a);
    }

    return {
      id: role.code.toLowerCase(),
      dbId: role.id,
      role: role.code,
      code: role.code,
      label: role.label,
      description: role.description ?? '',
      color: role.color,
      system: role.system,
      locked: role.locked,
      actions: actions.map((a) => a.code),
      actionsDetails: actions,
      modules,
    };
  }

  /**
   * Création d'un nouveau rôle.
   */
  async createRole(data: { label: string; description?: string; color?: string; copyFrom?: string | number }) {
    const name = data.label.trim();
    if (!name) throw new BadRequestException('Le nom du rôle est requis');

    const code = `CUSTOM_${Date.now().toString(36).toUpperCase()}`;

    const newRole = await this.prisma.role.create({
      data: {
        code,
        label: name,
        description: data.description?.trim() || 'Rôle personnalisé',
        color: data.color || 'var(--accent)',
        system: false,
        locked: false,
      },
    });

    // Copie éventuelle des permissions depuis un autre rôle
    if (data.copyFrom) {
      try {
        const sourceRole = await this.findRole(data.copyFrom);
        if (sourceRole.permissions.length > 0) {
          await this.prisma.roleAction.createMany({
            data: sourceRole.permissions.map((p) => ({
              roleId: newRole.id,
              actionId: p.actionId,
            })),
          });
        }
      } catch {
        // Ignorer si source introuvable
      }
    }

    return this.getRolePermissions(String(newRole.id));
  }

  /**
   * Mise à jour des informations d'un rôle.
   */
  async updateRole(identifier: string, data: { label?: string; description?: string; color?: string }) {
    const role = await this.findRole(identifier);

    const updated = await this.prisma.role.update({
      where: { id: role.id },
      data: {
        label: data.label !== undefined ? data.label.trim() : undefined,
        description: data.description !== undefined ? data.description.trim() : undefined,
        color: data.color !== undefined ? data.color : undefined,
      },
    });

    return this.getRolePermissions(String(updated.id));
  }

  /**
   * Suppression d'un rôle.
   */
  async deleteRole(identifier: string) {
    const role = await this.findRole(identifier);

    if (role.system || role.locked) {
      throw new BadRequestException('Les rôles système ne peuvent pas être supprimés');
    }

    await this.prisma.role.delete({
      where: { id: role.id },
    });

    return { ok: true, deletedId: role.id, deletedCode: role.code };
  }

  /**
   * Remplacement atomique complet des permissions d'un rôle dans une transaction.
   */
  async updateRolePermissions(roleIdentifier: string, actionCodes: string[]) {
    const role = await this.findRole(roleIdentifier);

    if (!Array.isArray(actionCodes)) {
      throw new BadRequestException("Le champ 'actions' doit être un tableau de codes de permissions");
    }

    const uniqueCodes = [...new Set(actionCodes.map((c) => String(c).trim()))].filter(Boolean);

    // Vérifier l'existence de toutes les actions demandées
    const existingActions = await this.prisma.action.findMany({
      where: { code: { in: uniqueCodes } },
    });

    if (existingActions.length !== uniqueCodes.length) {
      const existingSet = new Set(existingActions.map((a) => a.code));
      const missing = uniqueCodes.filter((c) => !existingSet.has(c));
      throw new NotFoundException(`Certaines permissions n'existent pas en base de données : ${missing.join(', ')}`);
    }

    // Mise à jour transactionnelle
    await this.prisma.$transaction(async (tx) => {
      await tx.roleAction.deleteMany({
        where: { roleId: role.id },
      });

      if (existingActions.length > 0) {
        await tx.roleAction.createMany({
          data: existingActions.map((action) => ({
            roleId: role.id,
            actionId: action.id,
          })),
        });
      }
    });

    return {
      role: role.code,
      message: `Permissions mises à jour pour le rôle ${role.label}`,
      actions: existingActions.map((a) => a.code),
    };
  }

  /**
   * Sauvegarde globale de la matrice rôles x permissions.
   * Format matrix : { [actionCode]: { [roleIdentifier]: boolean } }
   */
  async saveMatrix(matrix: Record<string, Record<string, boolean>>) {
    if (!matrix || typeof matrix !== 'object') {
      throw new BadRequestException('Matrice invalide');
    }

    const allRoles = await this.prisma.role.findMany();
    const roleMap = new Map<string, typeof allRoles[0]>();
    for (const r of allRoles) {
      roleMap.set(String(r.id), r);
      roleMap.set(r.code, r);
      roleMap.set(r.code.toLowerCase(), r);
    }

    // Récupérer toutes les actions existantes
    const allActions = await this.prisma.action.findMany();
    const actionMap = new Map(allActions.map((a) => [a.code, a]));

    // Grouper les permissions accordées par rôle
    const grantsByRoleId = new Map<number, Set<number>>();
    for (const r of allRoles) {
      grantsByRoleId.set(r.id, new Set());
    }

    for (const [actionCode, rolesObj] of Object.entries(matrix)) {
      const action = actionMap.get(actionCode);
      if (!action) continue;

      for (const [roleIdKey, isGranted] of Object.entries(rolesObj)) {
        if (!isGranted) continue;
        const role = roleMap.get(roleIdKey);
        if (role) {
          grantsByRoleId.get(role.id)?.add(action.id);
        }
      }
    }

    // Appliquer les mises à jour dans une transaction
    await this.prisma.$transaction(async (tx) => {
      for (const [rId, actionIds] of grantsByRoleId.entries()) {
        const role = allRoles.find((r) => r.id === rId);
        if (role?.locked) continue; // Les rôles verrouillés ne sont pas modifiés

        await tx.roleAction.deleteMany({ where: { roleId: rId } });
        if (actionIds.size > 0) {
          await tx.roleAction.createMany({
            data: Array.from(actionIds).map((actionId) => ({
              roleId: rId,
              actionId,
            })),
          });
        }
      }
    });

    return { ok: true, message: 'Matrice de permissions enregistrée avec succès' };
  }
}
