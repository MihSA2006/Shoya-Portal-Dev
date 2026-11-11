import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { DiscoveryService, MetadataScanner, Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import { PERMISSION_METADATA_KEY, PermissionDefinition } from './require-permission.decorator';
import { CATALOG_PERMISSIONS } from './catalog';

const SYSTEM_ROLES_DEF = [
  { code: 'SUPER_ADMIN', letter: 'S', label: 'Super Admin', description: 'Contrôle total du système', color: 'var(--role-doc)', system: true, locked: true },
  { code: 'ADMIN', letter: 'A', label: 'Admin', description: "Administration de l'application", color: 'var(--role-lead)', system: true, locked: false },
  { code: 'LEAD', letter: 'M', label: 'Manager / Lead Dev', description: 'Gestion des équipes et des opérations', color: 'var(--accent)', system: true, locked: false },
  { code: 'DEV', letter: 'D', label: 'Développeur', description: 'Opérations de développement et techniques', color: 'var(--role-admin)', system: true, locked: false },
  { code: 'DOC', letter: 'C', label: 'Responsable documentation', description: 'Gestion et publication de la documentation', color: 'var(--role-doc)', system: true, locked: false },
  { code: 'READER', letter: 'R', label: 'Lecteur', description: 'Accès en lecture seule', color: 'var(--cyan)', system: true, locked: false },
];

@Injectable()
export class ActionsSeederService implements OnApplicationBootstrap {
  private readonly logger = new Logger(ActionsSeederService.name);

  constructor(
    private readonly discovery: DiscoveryService,
    private readonly metadataScanner: MetadataScanner,
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async onApplicationBootstrap() {
    await this.syncPermissions();
  }

  async syncPermissions(): Promise<void> {
    const startTime = Date.now();

    // 1. Initialiser les rôles système
    const existingRoles = await this.prisma.role.findMany();
    const existingRoleMap = new Map(existingRoles.map((r) => [r.code, r]));

    for (const r of SYSTEM_ROLES_DEF) {
      if (!existingRoleMap.has(r.code)) {
        const created = await this.prisma.role.create({
          data: {
            code: r.code,
            label: r.label,
            description: r.description,
            color: r.color,
            system: r.system,
            locked: r.locked,
          },
        });
        existingRoleMap.set(r.code, created);
      }
    }

    // 2. Collecter les permissions déclarées dans le code via @RequirePermission
    const permissionsToSync = new Map<string, string>();

    // D'abord le catalogue complet (81 permissions)
    for (const cat of CATALOG_PERMISSIONS) {
      permissionsToSync.set(cat.code, cat.label);
    }

    // Ensuite les contrôleurs scannés dynamiquement
    const controllers = this.discovery.getControllers();
    for (const wrapper of controllers) {
      const { instance } = wrapper;
      if (!instance) continue;

      const prototype = Object.getPrototypeOf(instance);
      if (!prototype) continue;

      const methodNames = this.metadataScanner.getAllMethodNames(prototype);
      for (const methodName of methodNames) {
        const handler = prototype[methodName];
        if (typeof handler !== 'function') continue;

        const meta = this.reflector.get<PermissionDefinition | undefined>(PERMISSION_METADATA_KEY, handler);
        if (meta && meta.code && meta.label) {
          permissionsToSync.set(meta.code.trim(), meta.label.trim());
        }
      }

      if (wrapper.metatype) {
        const classMeta = this.reflector.get<PermissionDefinition | undefined>(PERMISSION_METADATA_KEY, wrapper.metatype);
        if (classMeta && classMeta.code && classMeta.label) {
          permissionsToSync.set(classMeta.code.trim(), classMeta.label.trim());
        }
      }
    }

    // 3. Batch insert des permissions manquantes
    const existingActions = await this.prisma.action.findMany();
    const existingActionMap = new Map(existingActions.map((a) => [a.code, a]));

    const actionsToCreate: Array<{ code: string; label: string }> = [];
    for (const [code, label] of permissionsToSync.entries()) {
      if (!existingActionMap.has(code)) {
        actionsToCreate.push({ code, label });
      }
    }

    if (actionsToCreate.length > 0) {
      await this.prisma.action.createMany({
        data: actionsToCreate,
      });
    }

    // Recharger toutes les actions pour avoir leurs IDs
    const allActions = await this.prisma.action.findMany();
    const allActionMap = new Map(allActions.map((a) => [a.code, a]));

    // 4. Batch attribution des permissions aux rôles
    const existingRoleActions = await this.prisma.roleAction.findMany();
    const existingSet = new Set(existingRoleActions.map((ra) => `${ra.roleId}_${ra.actionId}`));

    const adminRole = existingRoleMap.get('ADMIN');
    const superAdminRole = existingRoleMap.get('SUPER_ADMIN');

    const roleActionsToCreate: Array<{ roleId: number; actionId: number }> = [];

    // ADMIN et SUPER_ADMIN ont toutes les permissions
    for (const act of allActions) {
      if (adminRole && !existingSet.has(`${adminRole.id}_${act.id}`)) {
        roleActionsToCreate.push({ roleId: adminRole.id, actionId: act.id });
        existingSet.add(`${adminRole.id}_${act.id}`);
      }
      if (superAdminRole && !existingSet.has(`${superAdminRole.id}_${act.id}`)) {
        roleActionsToCreate.push({ roleId: superAdminRole.id, actionId: act.id });
        existingSet.add(`${superAdminRole.id}_${act.id}`);
      }
    }

    // Attributions par défaut pour les autres rôles système (LEAD, DEV, DOC, READER)
    for (const r of SYSTEM_ROLES_DEF) {
      if (r.code === 'ADMIN' || r.code === 'SUPER_ADMIN') continue;
      const roleEntity = existingRoleMap.get(r.code);
      if (!roleEntity) continue;

      // Seulement si le rôle n'a encore aucune permission en base
      const hasGrants = existingRoleActions.some((ra) => ra.roleId === roleEntity.id);
      if (!hasGrants) {
        for (const cat of CATALOG_PERMISSIONS) {
          if (cat.grants.includes(r.letter)) {
            const act = allActionMap.get(cat.code);
            if (act && !existingSet.has(`${roleEntity.id}_${act.id}`)) {
              roleActionsToCreate.push({ roleId: roleEntity.id, actionId: act.id });
              existingSet.add(`${roleEntity.id}_${act.id}`);
            }
          }
        }
      }
    }

    if (roleActionsToCreate.length > 0) {
      await this.prisma.roleAction.createMany({
        data: roleActionsToCreate,
      });
    }

    // 5. Rattacher les utilisateurs existants sans roleId
    if (adminRole) {
      const devRole = existingRoleMap.get('DEV') ?? adminRole;
      await this.prisma.user.updateMany({
        where: { roleId: null, email: { contains: 'admin' } },
        data: { roleId: adminRole.id },
      });
      await this.prisma.user.updateMany({
        where: { roleId: null },
        data: { roleId: devRole.id },
      });
    }

    const duration = Date.now() - startTime;
    this.logger.log(`Synchronisation RBAC : ${allActions.length} permissions et ${existingRoleMap.size} rôles synchronisés en ${duration}ms.`);
  }
}
