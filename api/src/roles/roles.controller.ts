import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { RolesService } from './roles.service';
import { UpdateRolePermissionsDto } from './dto/update-role-permissions.dto';
import { RequirePermission } from '../permissions/require-permission.decorator';
import { Roles } from '../common/auth';

@Controller('roles')
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Get()
  @Roles('ADMIN')
  @RequirePermission('roles.list', 'Lister tous les rôles et leurs permissions')
  async listAll() {
    return this.rolesService.listRolesWithPermissions();
  }

  @Post()
  @Roles('ADMIN')
  @RequirePermission('roles.create', 'Créer un nouveau rôle')
  async createRole(@Body() body: { label: string; description?: string; color?: string; copyFrom?: string }) {
    return this.rolesService.createRole(body);
  }

  @Post('matrix')
  @Roles('ADMIN')
  @RequirePermission('roles.manage', 'Enregistrer la matrice des permissions')
  async saveMatrix(@Body() body: { matrix: Record<string, Record<string, boolean>> }) {
    return this.rolesService.saveMatrix(body.matrix);
  }

  @Get(':role/permissions')
  @Roles('ADMIN')
  @RequirePermission('roles.read', "Consulter les permissions d'un rôle spécifique")
  async getPermissions(@Param('role') role: string) {
    return this.rolesService.getRolePermissions(role);
  }

  @Post(':role/permissions')
  @Roles('ADMIN')
  @RequirePermission('roles.manage', "Attribuer ou modifier les permissions d'un rôle")
  async updatePermissions(
    @Param('role') role: string,
    @Body() dto: UpdateRolePermissionsDto,
  ) {
    return this.rolesService.updateRolePermissions(role, dto?.actions ?? []);
  }

  @Patch(':role')
  @Roles('ADMIN')
  @RequirePermission('roles.manage', "Modifier les informations d'un rôle")
  async updateRole(
    @Param('role') role: string,
    @Body() body: { label?: string; description?: string; color?: string },
  ) {
    return this.rolesService.updateRole(role, body);
  }

  @Delete(':role')
  @Roles('ADMIN')
  @RequirePermission('roles.delete', 'Supprimer un rôle')
  async deleteRole(@Param('role') role: string) {
    return this.rolesService.deleteRole(role);
  }
}
