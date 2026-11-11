import { Global, Module } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import { ActionsSeederService } from './actions-seeder.service';
import { PermissionGuard } from './permission.guard';

@Global()
@Module({
  imports: [DiscoveryModule],
  providers: [ActionsSeederService, PermissionGuard],
  exports: [ActionsSeederService, PermissionGuard],
})
export class PermissionsModule {}
