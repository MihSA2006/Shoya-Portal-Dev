import { useEffect } from 'react';
import { Routes, Route, matchPath, useLocation } from 'react-router-dom';
import { ROUTES, STANDALONE_ROUTES } from './constants/routes';
import Layout from './components/layout/Layout';
import ProtectedRoute from './components/auth/ProtectedRoute';
import RouteAccess from './components/auth/RouteAccess';

const App = () => {
  const location = useLocation();

  useEffect(() => {
    // matchPath gère aussi les routes dynamiques (ex. /documentation/:projectSlug).
    const current = [...STANDALONE_ROUTES, ...ROUTES].find((route) =>
      matchPath({ path: route.path, end: true }, location.pathname)
    );
    if (current?.title) document.title = current.title;
  }, [location.pathname]);

  return (
    <Routes>
      {/* Pages publiques accessibles sans connexion (ex. /login) */}
      {STANDALONE_ROUTES.map((route) => (
        <Route key={route.path} path={route.path} element={route.element} />
      ))}

      {/* Protection globale : accès aux pages applicatives réservé aux utilisateurs connectés */}
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          {ROUTES.map((route) => {
            const element = route.access
              ? <RouteAccess access={route.access}>{route.element}</RouteAccess>
              : route.element;
            return <Route key={route.path} path={route.path} element={element} />;
          })}
        </Route>
      </Route>
    </Routes>
  );
};

export default App;
