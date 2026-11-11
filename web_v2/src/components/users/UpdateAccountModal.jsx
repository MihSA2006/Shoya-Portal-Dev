import Modal from '../ui/Modal';
import AccountForm from './AccountForm';

export default function UpdateAccountModal({ user, onClose, onUpdate }) {
  const { name, githubUsername, email, role, status, projectIds } = user;

  return (
    <Modal title="Modifier le compte" description={`Mettez à jour les informations de ${user.name}.`} onClose={onClose}>
      <AccountForm
        showStatus
        showEmail={false}
        initial={{ name, githubUsername, email, role, status, projectIds }}
        submitLabel="Enregistrer les modifications"
        onCancel={onClose}
        onSubmit={async (values) => { await onUpdate(values); onClose(); }}
      />
    </Modal>
  );
}
