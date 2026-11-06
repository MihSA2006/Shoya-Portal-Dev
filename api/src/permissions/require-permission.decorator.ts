import { SetMetadata } from '@nestjs/common';

export const PERMISSION_METADATA_KEY = 'require_permission';

export interface PermissionDefinition {
  code: string;
  label: string;
}

/**
 * Déclare la permission nécessaire pour exécuter cette route.
 * Les métadonnées sont scannées au démarrage pour alimenter la table `actions`.
 *
 * @param code Identifiant unique de l'action en anglais (ex: 'users.create', 'posts.delete')
 * @param label Libellé explicatif en français (ex: 'Créer un utilisateur')
 */
export const RequirePermission = (code: string, label: string) =>
  SetMetadata(PERMISSION_METADATA_KEY, { code, label } satisfies PermissionDefinition);
