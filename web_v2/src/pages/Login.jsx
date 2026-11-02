import { useRef, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import useThemeFade from '../hooks/useThemeFade';
import LoginBackground from '../components/login/LoginBackground';
import LoginBrand from '../components/login/LoginBrand';
import LoginCard from '../components/login/LoginCard';
import LoginAuthenticatorCard from '../components/login/LoginAuthenticatorCard';
import LoginFeatures from '../components/login/LoginFeatures';
import LoginFooter from '../components/login/LoginFooter';
import LoginThemeToggle from '../components/login/LoginThemeToggle';
import { useAuth } from '../context/authContext';

/** Page de connexion connectée à l'API. Clair et sombre, avec fondu au changement de thème. */
const Login = () => {
  const rootRef = useRef(null);
  const location = useLocation();
  const { isAuthenticated, loading } = useAuth();
  const [authenticatorData, setAuthenticatorData] = useState(null);

  useThemeFade(rootRef);

  // Si l'utilisateur est déjà authentifié, redirection vers la page d'accueil ou la page demandée
  if (!loading && isAuthenticated && authenticatorData?.stage !== 'setup') {
    const destination = location.state?.from?.pathname || '/';
    return <Navigate to={destination} replace />;
  }

  return (
    <div ref={rootRef} className="login-page relative isolate flex min-h-screen flex-col overflow-hidden text-[var(--text)]">
      <LoginBackground />
      <LoginThemeToggle />

      <main className="mx-auto grid w-full max-w-[1440px] flex-1 items-center gap-12 px-6 py-16 lg:grid-cols-[minmax(0,1fr)_minmax(420px,490px)] lg:px-14">
        <section className="hidden space-y-14 lg:block" aria-label="Présentation du portail">
          <LoginBrand />
          <div className="space-y-8">
            <div className="animate-enter space-y-3">
              <p className="font-display text-4xl font-medium xl:text-5xl">
                Portail <span className="text-[var(--accent)]">d'ingénierie</span>
              </p>
              <p className="text-base text-[var(--text-soft)]">Documentation · Équipe · Avancement · Tout au même endroit</p>
            </div>
            <LoginFeatures />
          </div>
        </section>

        <section className="mx-auto w-full max-w-[490px] space-y-8 lg:mx-0 lg:justify-self-end">
          <div className="flex justify-center lg:hidden"><LoginBrand /></div>
          {authenticatorData ? (
            <LoginAuthenticatorCard
              stage={authenticatorData.stage}
              tempToken={authenticatorData.tempToken}
              rememberMe={authenticatorData.rememberMe}
              name={authenticatorData.name}
              email={authenticatorData.email}
              onBack={authenticatorData.stage === '2fa' ? () => setAuthenticatorData(null) : undefined}
            />
          ) : (
            <LoginCard onRequire2fa={(data) => setAuthenticatorData(data)} />
          )}
        </section>
      </main>

      <LoginFooter />
    </div>
  );
};

export default Login;
