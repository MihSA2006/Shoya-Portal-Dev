import { useAuth } from '../../context/authContext';
import { canAccess } from '../../utils/access';
import AccessDenied from './AccessDenied';

const RouteAccess = ({ access, children }) => {
  const { user } = useAuth();
  return canAccess(user, access) ? children : <AccessDenied access={access} />;
};

export default RouteAccess;
