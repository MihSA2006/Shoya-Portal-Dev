import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/authContext';
import Logo from '../ui/Logo';

/**
 * Composant de protection de route global.
 * Vérifie l'état d'authentification de l'utilisateur sans aucune distinction de rôle.
 * - En cours de vérification de session : affiche un écran de chargement adapté.
 * - Non connecté : redirige vers /login en mémorisant l'URL demandée.
 * - Connecté : affiche la route protégée demandée.
 */
export const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-[var(--surface)] text-[var(--text)]">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-pulse">
            <Logo />
          </div>
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-[var(--accent)] border-t-transparent" />
          <p className="text-xs text-[var(--text-soft)]">Vérification de la session en cours...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children ? children : <Outlet />;
};

export default ProtectedRoute;
