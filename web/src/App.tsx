import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './lib/auth';
import type { Role } from './lib/types';
import Layout from './components/Layout';
import { Spinner } from './components/ui';
import Login from './pages/Login';
import TwoFactorSetup from './pages/TwoFactorSetup';
import Docs from './pages/Docs';
import Editor from './pages/Editor';
import Tasks from './pages/Tasks';
import Dashboard from './pages/Dashboard';
import Absences from './pages/Absences';
import Admin from './pages/Admin';
import Account from './pages/Account';

function Only({ roles, children }: { roles: Role[]; children: JSX.Element }) {
  const { can } = useAuth();
  return can(...roles) ? children : <Navigate to="/docs" replace />;
}

export default function App() {
  const { me, loading } = useAuth();
  if (loading) return <div className="center-page"><Spinner /></div>;
  if (!me) return <Login />;
  if (me.mustSetup2fa) return <TwoFactorSetup />;
  const team: Role[] = ['ADMIN', 'LEAD', 'DEV', 'DOC'];
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Navigate to={['ADMIN', 'LEAD'].includes(me.role) ? '/tableau-de-bord' : '/docs'} replace />} />
        <Route path="/docs/*" element={<Docs />} />
        <Route path="/saisie/*" element={<Only roles={team}><Editor /></Only>} />
        <Route path="/taches" element={<Only roles={team}><Tasks /></Only>} />
        <Route path="/tableau-de-bord" element={<Only roles={['ADMIN', 'LEAD', 'DOC']}><Dashboard /></Only>} />
        <Route path="/absences" element={<Only roles={team}><Absences /></Only>} />
        <Route path="/admin/*" element={<Only roles={['ADMIN']}><Admin /></Only>} />
        <Route path="/compte" element={<Account />} />
        <Route path="*" element={<Navigate to="/docs" replace />} />
      </Route>
    </Routes>
  );
}
