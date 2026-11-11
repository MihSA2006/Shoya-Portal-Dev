import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface ActionWithModule {
  id: number;
  code: string;
  label: string;
  module: string;
}

export interface ActionsByModuleResponse {
  modules: Record<string, ActionWithModule[]>;
  total: number;
  actions: ActionWithModule[];
}

@Injectable()
export class ActionsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Retourne la liste de toutes les actions enregistrées,
   * avec un groupement automatique par module (basé sur le préfixe du code).
   */
  async findAll(): Promise<ActionsByModuleResponse> {
    const actions = await this.prisma.action.findMany({
      orderBy: { code: 'asc' },
    });

    const modules: Record<string, ActionWithModule[]> = {};
    const formattedActions: ActionWithModule[] = [];

    for (const act of actions) {
      const moduleName = act.code.includes('.') ? act.code.split('.')[0] : 'general';
      const item: ActionWithModule = {
        id: act.id,
        code: act.code,
        label: act.label,
        module: moduleName,
      };

      if (!modules[moduleName]) {
        modules[moduleName] = [];
      }
      modules[moduleName].push(item);
      formattedActions.push(item);
    }

    return {
      modules,
      total: formattedActions.length,
      actions: formattedActions,
    };
  }
}
