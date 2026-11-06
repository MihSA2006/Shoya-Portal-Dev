import { Controller, Get } from '@nestjs/common';
import { ActionsService } from './actions.service';
import { RequirePermission } from '../permissions/require-permission.decorator';
import { Roles } from '../common/auth';

@Controller('actions')
export class ActionsController {
  constructor(private readonly actionsService: ActionsService) {}

  @Get()
  @Roles('ADMIN')
  @RequirePermission('actions.list', 'Lister toutes les actions et permissions disponibles')
  async list() {
    return this.actionsService.findAll();
  }
}
