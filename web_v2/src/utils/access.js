export const hasPermission = (user, permission) =>
  Array.isArray(user?.permissions) && user.permissions.includes(permission);

export const canAccess = (user, access) => {
  if (!access) return true;
  return Array.isArray(access.permissions)
    && access.permissions.every((permission) => hasPermission(user, permission));
};
