import { useState } from 'react';
import Modal from '../ui/Modal';

const formatDate = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const addCycleDuration = (startDate) => {
  const date = new Date(`${startDate}T00:00:00`);
  date.setDate(date.getDate() + 41);
  return formatDate(date);
};

const NewCycleModal = ({ onClose, onCreate }) => {
  const today = formatDate(new Date());
  const [form, setForm] = useState({
    startDate: today,
    endDate: addCycleDuration(today),
    goal: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const updateStartDate = (startDate) => {
    setForm((prev) => ({
      ...prev,
      startDate,
      endDate: addCycleDuration(startDate),
    }));
    setError('');
  };

  const submit = async (event) => {
    event.preventDefault();
    if (form.endDate <= form.startDate) {
      setError('La date de fin doit être après la date de début.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await onCreate(form);
      onClose();
    } catch (err) {
      setError(err?.message || 'Impossible de créer le cycle.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title="Créer un cycle"
      description="Le numéro du cycle sera attribué automatiquement. La durée proposée est de six semaines."
      onClose={onClose}
    >
      <form className="space-y-5 p-6" onSubmit={submit}>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-sm text-[var(--text-soft)]">Date de début</span>
            <span className="field">
              <input
                type="date"
                required
                value={form.startDate}
                onChange={(event) => updateStartDate(event.target.value)}
              />
            </span>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm text-[var(--text-soft)]">Date de fin</span>
            <span className="field">
              <input
                type="date"
                required
                min={form.startDate}
                value={form.endDate}
                onChange={(event) => {
                  setForm((prev) => ({ ...prev, endDate: event.target.value }));
                  setError('');
                }}
              />
            </span>
          </label>
        </div>

        <label className="block">
          <span className="mb-1.5 block text-sm text-[var(--text-soft)]">Objectif du cycle (facultatif)</span>
          <span className="field !h-auto items-start py-2">
            <textarea
              rows={3}
              maxLength={1000}
              className="resize-none"
              placeholder="Ex. : livrer le parcours de paiement"
              value={form.goal}
              onChange={(event) => setForm((prev) => ({ ...prev, goal: event.target.value }))}
            />
          </span>
        </label>

        {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}

        <div className="flex justify-end gap-3">
          <button className="btn btn-outline" type="button" onClick={onClose} disabled={submitting}>
            Annuler
          </button>
          <button className="btn btn-primary" type="submit" disabled={submitting || form.endDate <= form.startDate}>
            {submitting ? 'Création...' : 'Créer le cycle'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default NewCycleModal;
