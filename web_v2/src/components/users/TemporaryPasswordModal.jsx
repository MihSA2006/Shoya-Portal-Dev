import { KeyRound } from 'lucide-react';
import Modal from '../ui/Modal';

export default function TemporaryPasswordModal({ result, onClose }) {
  return (
    <Modal
      title="Mot de passe temporaire"
      description={`Le compte de ${result.name} a été créé ou réinitialisé.`}
      onClose={onClose}
    >
      <div className="space-y-4 px-6 py-5">
        <p className="text-sm text-[var(--text-soft)]">
          Transmettez ce mot de passe à l’utilisateur par un canal sécurisé. Il ne sera plus affiché après fermeture.
        </p>
        <div className="flex items-center gap-3 border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-4">
          <KeyRound size={18} className="shrink-0 text-[var(--accent)]" />
          <code className="select-all break-all font-mono text-base text-[var(--text)]">{result.password}</code>
        </div>
      </div>
      <div className="flex justify-end border-t border-[var(--border)] px-6 py-4">
        <button type="button" onClick={onClose} className="btn btn-primary">Fermer</button>
      </div>
    </Modal>
  );
}
