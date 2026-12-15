export const hasPermission = (user, permission) =>
  Array.isArray(user?.permissions) && user.permissions.includes(permission);

export const canAccess = (user, access) => {
  if (!access) return true;
  if (access.roles?.length && !access.roles.includes(user?.role)) return false;
  return (access.permissions ?? []).every((permission) => hasPermission(user, permission));
};
