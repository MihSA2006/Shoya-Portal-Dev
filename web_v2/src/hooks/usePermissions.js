import { useMemo } from 'react';
import { useAuth } from '../context/authContext';
import { hasPermission } from '../utils/access';

const usePermissions = () => {
  const { user } = useAuth();

  return useMemo(() => ({
    can: (permission) => hasPermission(user, permission),
    canAny: (permissions) => permissions.some((permission) => hasPermission(user, permission)),
  }), [user]);
};

export default usePermissions;
