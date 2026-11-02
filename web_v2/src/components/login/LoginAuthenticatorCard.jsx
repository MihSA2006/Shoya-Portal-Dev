import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ShieldCheck, AlertCircle, Loader2 } from 'lucide-react';
import LoginField from './LoginField';
import LoginMark from './LoginMark';
import { useAuth } from '../../context/authContext';

/** Étape de validation de l'authentification à deux facteurs connectée à l'API. */
const LoginAuthenticatorCard = ({ stage, tempToken, rememberMe = true, name, email, onBack }) => {
  const { setup2fa, enable2fa, verify2fa } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isSetup = stage === 'setup';

  const [code, setCode] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [setupLoading, setSetupLoading] = useState(isSetup);
  const setupStarted = useRef(false);

  const loadSetup = useCallback(async () => {
    setSetupLoading(true);
    setError('');
    try {
      const setup = await setup2fa();
      setQrDataUrl(setup.qrDataUrl);
    } catch (err) {
      setError(err.message || 'Impossible de préparer le code QR.');
    } finally {
      setSetupLoading(false);
    }
  }, [setup2fa]);

  useEffect(() => {
    if (!isSetup || setupStarted.current) return;
    setupStarted.current = true;
    loadSetup();
  }, [isSetup, loadSetup]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    const cleanCode = code.replace(/\s/g, '');
    if (!/^\d{6}$/.test(cleanCode)) {
      setError('Veuillez saisir le code de validation à 6 chiffres.');
      return;
    }

    setLoading(true);
    try {
      if (isSetup) {
        await enable2fa(cleanCode);
      } else {
        await verify2fa(tempToken, cleanCode, rememberMe);
      }
      const destination = location.state?.from?.pathname || '/';
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err.message || 'Code de vérification incorrect ou expiré.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-card-wrap w-full">
      <div className="login-card">
        <span aria-hidden="true" className="chamfer-ring pointer-events-none absolute inset-3.5" />

        <div className="relative space-y-7 px-7 pb-8 pt-10 sm:px-10 sm:pb-9 sm:pt-12">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              disabled={loading}
              className="inline-flex items-center gap-2 text-sm text-[var(--text-soft)] transition-colors hover:text-[var(--accent)] disabled:opacity-50"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              Retour
            </button>
          )}

          <header className="animate-enter space-y-3 text-center">
            <div className="flex justify-center"><LoginMark size={50} /></div>
            <h1 className="font-display text-2xl font-medium sm:text-3xl">
              {isSetup ? 'Activez la double authentification' : 'Validation en deux étapes'}
            </h1>
            <p className="text-sm text-[var(--text-soft)]">
              {isSetup
                ? `Bonjour ${name || 'et bienvenue'}. Pour protéger le code et les données de Shoya, chaque compte utilise un code temporaire en plus du mot de passe.`
                : email ? `Compte : ${email}` : 'Saisissez le code temporaire affiché dans votre application d’authentification.'}
            </p>
          </header>

          {isSetup ? (
            <>
              <ol className="animate-enter list-inside list-decimal space-y-2 text-sm text-[var(--text-soft)]" style={{ animationDelay: '45ms' }}>
                <li>Installez Google Authenticator, Microsoft Authenticator ou Authy sur votre téléphone.</li>
                <li>Scannez ce QR code avec l’application.</li>
                <li>Saisissez le code à 6 chiffres affiché.</li>
              </ol>

              <div className="space-y-3 text-center">
                <p className="text-sm text-[var(--text-soft)]">Scannez ce code avec votre application d’authentification</p>
                <div className="animate-enter flex justify-center" style={{ animationDelay: '90ms' }}>
                  {qrDataUrl ? (
                    <div className="border border-[var(--login-field-line)] bg-white p-2 shadow-lg">
                      <img src={qrDataUrl} alt="Code QR de configuration de la double authentification" className="h-44 w-44" />
                    </div>
                  ) : setupLoading ? (
                    <Loader2 size={24} className="animate-spin text-[var(--accent)]" aria-label="Préparation du code QR" />
                  ) : null}
                </div>
              </div>
            </>
          ) : (
            <p className="text-center text-sm text-[var(--text-soft)]">
              Ouvrez Google Authenticator, Microsoft Authenticator ou Authy, puis saisissez le code affiché.
            </p>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-center gap-3 rounded border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-400"
            >
              <AlertCircle size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {isSetup && !qrDataUrl && !setupLoading && error && (
            <button
              type="button"
              onClick={loadSetup}
              className="w-full text-sm text-[var(--accent)] underline underline-offset-4 hover:opacity-80"
            >
              Réessayer de charger le code QR
            </button>
          )}

          <form className="space-y-5" onSubmit={handleSubmit} noValidate>
            <LoginField
              id="authenticator-code"
              label="Code de validation à 6 chiffres"
              icon={ShieldCheck}
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              pattern="[0-9]{6}"
              placeholder="000000"
              className="text-center font-mono text-lg tracking-[0.45em]"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              disabled={loading || (isSetup && !qrDataUrl)}
              required
            />

            <button
              type="submit"
              disabled={loading || (isSetup && !qrDataUrl)}
              className="btn btn-primary relative !h-12 w-full text-base transition-opacity disabled:opacity-60"
            >
              <span className="relative z-10 flex items-center justify-center gap-2">
                {loading ? (
                  <>
                    <Loader2 size={18} className="animate-spin" />
                    {isSetup ? 'Activation en cours...' : 'Validation en cours...'}
                  </>
                ) : (
                  isSetup ? 'Activer la double authentification' : 'Valider le code'
                )}
              </span>
              {!loading && <ArrowRight size={19} className="absolute right-5" />}
            </button>
          </form>

          <footer className="pt-1 text-center">
            <svg viewBox="0 0 460 26" preserveAspectRatio="none" className="h-5 w-full" aria-hidden="true">
              <path d="M0 24H78L106 3H354L382 24H460" fill="none" strokeWidth="1" vectorEffect="non-scaling-stroke" style={{ stroke: 'var(--login-line)' }} />
            </svg>
            <p className="-mt-1 flex items-center justify-center gap-3 text-xs text-[var(--accent)]">
              Sécurisé <span aria-hidden="true">·</span> Privé <span aria-hidden="true">·</span> Shoya Labs
            </p>
          </footer>
        </div>
      </div>
    </div>
  );
};

export default LoginAuthenticatorCard;
