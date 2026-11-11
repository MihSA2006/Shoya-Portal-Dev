import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowRight, Check, Eye, EyeOff, Lock, Mail, ShieldCheck, AlertCircle, Loader2 } from 'lucide-react';
import LoginField from './LoginField';
import { useAuth } from '../../context/authContext';

/**
 * Formulaire de connexion connecté à l'API d'authentification.
 */
const LoginForm = ({ onRequire2fa }) => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setError('Veuillez renseigner votre adresse e-mail et votre mot de passe.');
      return;
    }

    setLoading(true);
    try {
      const result = await login(cleanEmail, password, rememberMe);
      if (result.stage === '2fa') {
        if (onRequire2fa) {
          onRequire2fa({ stage: '2fa', tempToken: result.tempToken, rememberMe, email: cleanEmail });
        }
      } else if (result.stage === 'setup') {
        onRequire2fa({ stage: 'setup', name: result.user?.name, email: cleanEmail });
      } else {
        const destination = location.state?.from?.pathname || '/';
        navigate(destination, { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Identifiants invalides');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-400"
        >
          <AlertCircle size={16} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <LoginField
        id="login-email"
        label="Adresse e-mail"
        icon={Mail}
        type="email"
        autoComplete="username"
        placeholder="vous@shoyalabs.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        disabled={loading}
        required
      />

      <LoginField
        id="login-password"
        label="Mot de passe"
        icon={Lock}
        type={showPassword ? 'text' : 'password'}
        autoComplete="current-password"
        placeholder="••••••••••"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        disabled={loading}
        required
        right={
          <button
            type="button"
            onClick={() => setShowPassword((s) => !s)}
            aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
            aria-pressed={showPassword}
            disabled={loading}
            className="icon-btn !h-9 !w-9"
          >
            {showPassword ? <Eye size={18} /> : <EyeOff size={18} />}
          </button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-sm">
        <label className="group flex cursor-pointer items-center gap-3 text-[var(--text-soft)]">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            disabled={loading}
            className="peer sr-only"
          />
          <span className="grid h-5 w-5 place-items-center border border-[var(--border-strong)] bg-[var(--login-field)] text-transparent transition-colors peer-checked:border-[var(--accent)] peer-checked:bg-[var(--accent)] peer-checked:text-[var(--on-accent)] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--accent)]">
            <Check size={14} strokeWidth={3} />
          </span>
          Se souvenir de moi
        </label>
        <button
          type="button"
          onClick={() => setError("Pour réinitialiser votre mot de passe, contactez l'administrateur du portail.")}
          className="text-[var(--accent)] underline underline-offset-4 hover:opacity-80"
        >
          Mot de passe oublié ?
        </button>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="btn btn-primary relative !h-12 w-full text-base transition-opacity disabled:opacity-60"
      >
        <span className="relative z-10 flex items-center justify-center gap-2">
          {loading ? (
            <>
              <Loader2 size={18} className="animate-spin" />
              Connexion en cours...
            </>
          ) : (
            'Se connecter'
          )}
        </span>
        {!loading && <ArrowRight size={19} className="absolute right-5" />}
      </button>

      <p className="flex items-center gap-4 pt-2 text-xs text-[var(--text-soft)]">
        <span className="h-px flex-1 bg-[var(--login-line)]" />
        <span className="flex items-center gap-2">
          <ShieldCheck size={15} className="text-[var(--accent)]" /> Authentification à deux facteurs (2FA) requise
        </span>
        <span className="h-px flex-1 bg-[var(--login-line)]" />
      </p>
    </form>
  );
};

export default LoginForm;
