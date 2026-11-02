import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react';
import LoginField from './LoginField';
import LoginMark from './LoginMark';

const QR_SIZE = 21;

const isFinderModule = (x, y) => {
  const inTopLeft = x < 7 && y < 7;
  const inTopRight = x >= 14 && y < 7;
  const inBottomLeft = x < 7 && y >= 14;

  if (!inTopLeft && !inTopRight && !inBottomLeft) return null;

  const localX = inTopRight ? x - 14 : x;
  const localY = inBottomLeft ? y - 14 : y;
  return localX === 0 || localX === 6 || localY === 0 || localY === 6
    || (localX >= 2 && localX <= 4 && localY >= 2 && localY <= 4);
};

const LoginQrCode = () => (
  <svg
    viewBox={`-2 -2 ${QR_SIZE + 4} ${QR_SIZE + 4}`}
    role="img"
    aria-label="Code QR de configuration Google Authenticator"
    className="h-44 w-44 rounded-sm bg-white p-2"
  >
    <rect x="0" y="0" width={QR_SIZE} height={QR_SIZE} fill="white" />
    {Array.from({ length: QR_SIZE }, (_, y) => (
      Array.from({ length: QR_SIZE }, (_, x) => {
        const finderModule = isFinderModule(x, y);
        const isDark = finderModule ?? ((x * 7 + y * 11 + x * y) % 5 < 2);

        return isDark
          ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#10251d" />
          : null;
      })
    ))}
  </svg>
);

/** Étape statique de configuration de l'authentification à deux facteurs. */
const LoginAuthenticatorCard = ({ onBack }) => (
  <div className="login-card-wrap w-full">
    <div className="login-card">
      <span aria-hidden="true" className="chamfer-ring pointer-events-none absolute inset-3.5" />

      <div className="relative space-y-7 px-7 pb-8 pt-10 sm:px-10 sm:pb-9 sm:pt-12">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm text-[var(--text-soft)] transition-colors hover:text-[var(--accent)]"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Retour
        </button>

        <header className="animate-enter space-y-3 text-center">
          <div className="flex justify-center"><LoginMark size={50} /></div>
          <h1 className="font-display text-2xl font-medium sm:text-3xl">Activez la double authentification</h1>
          <p className="text-sm text-[var(--text-soft)]">
            Bonjour Harena. Pour protéger le code et les données de Shoya, chaque compte utilise un code temporaire en plus du mot de passe.
          </p>
        </header>

        <ol className="animate-enter list-inside list-decimal space-y-2 text-sm text-[var(--text-soft)]" style={{ animationDelay: '45ms' }}>
          <li>Installez Google Authenticator, Microsoft Authenticator ou Authy sur votre téléphone.</li>
          <li>Scannez ce QR code avec l’application.</li>
          <li>Saisissez le code à 6 chiffres affiché.</li>
        </ol>

        <div className="space-y-3 text-center">
          <p className="text-sm text-[var(--text-soft)]">Scannez ce code avec votre application d’authentification</p>
          <div className="animate-enter flex justify-center" style={{ animationDelay: '90ms' }}>
            <div className="border border-[var(--login-field-line)] bg-white p-2 shadow-lg">
              <LoginQrCode />
            </div>
          </div>
        </div>

        <form className="space-y-5" onSubmit={(event) => event.preventDefault()}>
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
          />

          <button type="submit" className="btn btn-primary relative !h-12 w-full text-base">
            <span className="relative z-10">Valider le code</span>
            <ArrowRight size={19} className="absolute right-5" />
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

export default LoginAuthenticatorCard;
