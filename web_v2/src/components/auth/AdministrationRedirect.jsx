import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/authContext';
import AccessDenied from './AccessDenied';
import { canAccess } from '../../utils/access';

const AdministrationRedirect = ({ pages }) => {
  const { user } = useAuth();
  const destination = pages.find((page) => canAccess(user, page.access));
  const permissions = pages.flatMap((page) => page.access?.permissions ?? []);

  return destination
    ? <Navigate to={destination.path} replace />
    : <AccessDenied access={{ permissions }} />;
};

export default AdministrationRedirect;
