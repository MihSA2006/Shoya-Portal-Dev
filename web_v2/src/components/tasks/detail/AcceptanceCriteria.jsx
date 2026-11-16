import { useState } from 'react';
import { CheckSquare, GitPullRequest, Plus, Square, Trash2 } from 'lucide-react';

const AcceptanceCriteria = ({ items = [], editing, onChange, hasPr = false }) => {
  const [newText, setNewText] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const done = items.filter((i) => i.done).length;

  const update = (id, patch) => {
    onChange(items.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  };

  const remove = (id) => {
    onChange(items.filter((i) => i.id !== id));
  };

  const add = (textToAdd) => {
    const text = (textToAdd || newText).trim();
    if (!text) return;
    onChange([...items, {
      id: crypto.randomUUID(),
      text,
      description: newDescription.trim() || null,
      done: false,
      autoChecked: false,
    }]);
    setNewText('');
    setNewDescription('');
  };

  const toggle = (id) => {
    onChange(
      items.map((i) => (i.id === id ? { ...i, done: !i.done, autoChecked: false } : i))
    );
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-base font-semibold">
          Sous-tâches & Critères d'acceptation
          {items.length > 0 && (
            <span className="ml-2 text-sm font-normal text-[var(--text-muted)]">
              {done}/{items.length}
            </span>
          )}
        </h3>

        {hasPr && (
          <span className="flex items-center gap-1.5 text-xs text-[var(--accent)] font-medium bg-[var(--accent-tint)] px-2 py-0.5 border border-[var(--border)]" title="Les sous-tâches existantes sont cochées automatiquement à l'ouverture d'une Pull Request">
            <GitPullRequest size={13} />
            PR liée
          </span>
        )}
      </div>

      {items.length === 0 && !editing && (
        <p className="mt-3 text-sm text-[var(--text-muted)]">
          Aucune sous-tâche définie. Ajoutez des critères d'acceptation pour décomposer cette tâche.
        </p>
      )}

      <ul className="mt-3 space-y-2.5">
        {items.map((item) =>
          editing ? (
            <li key={item.id} className="space-y-2.5 rounded p-2 hover:bg-[var(--surface-sunken)]">
              <div className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  className="h-4 w-4 shrink-0 accent-[var(--accent)] cursor-pointer"
                  checked={item.done}
                  onChange={(e) => update(item.id, { done: e.target.checked, autoChecked: false })}
                  aria-label={`Sous-tâche terminée : ${item.text}`}
                />
                <span className="field !h-9 flex-1">
                  <input
                    value={item.text}
                    maxLength={255}
                    placeholder="Titre de la sous-tâche"
                    aria-label="Titre de la sous-tâche"
                    onChange={(e) => update(item.id, { text: e.target.value })}
                  />
                </span>
                <button
                  className="icon-btn !h-9 !w-9 text-[var(--danger)] hover:bg-[var(--danger)]/10"
                  type="button"
                  onClick={() => remove(item.id)}
                  aria-label="Supprimer la sous-tâche"
                  title="Supprimer la sous-tâche"
                >
                  <Trash2 size={16} />
                </button>
              </div>
              <label className="field !h-auto items-start py-2">
                <span className="sr-only">Description facultative de la sous-tâche</span>
                <textarea
                  rows={2}
                  maxLength={5000}
                  className="resize-y"
                  value={item.description ?? ''}
                  placeholder="Description (facultative)"
                  onChange={(e) => update(item.id, { description: e.target.value || null })}
                />
              </label>
            </li>
          ) : (
            <li
              key={item.id}
              className="group rounded p-1 text-sm transition-colors hover:bg-[var(--surface-sunken)]"
            >
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  className="mt-0.5 shrink-0 focus:outline-none"
                  onClick={() => toggle(item.id)}
                  aria-label={item.done ? `Marquer non terminée : ${item.text}` : `Marquer terminée : ${item.text}`}
                  aria-pressed={item.done}
                >
                  {item.done ? (
                    <CheckSquare className="text-[var(--accent)]" size={18} />
                  ) : (
                    <Square className="text-[var(--text-muted)] group-hover:text-[var(--text-soft)]" size={18} />
                  )}
                </button>
                <span className={`flex-1 ${item.done ? 'text-[var(--text-muted)] line-through' : 'text-[var(--text)]'}`}>
                  {item.text}
                </span>
                {item.autoChecked && item.done && (
                  <span className="shrink-0 border border-[var(--border)] bg-[var(--accent-tint)] px-1.5 text-[10px] text-[var(--accent)]">
                    via PR
                  </span>
                )}
              </div>
              {item.description && (
                <p className={`ml-8 mt-1 whitespace-pre-line text-xs ${item.done ? 'text-[var(--text-muted)]' : 'text-[var(--text-soft)]'}`}>
                  {item.description}
                </p>
              )}
            </li>
          )
        )}
      </ul>

      <div className="mt-4 grid items-end gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
        <label className="field !h-9">
          <span className="sr-only">Titre de la nouvelle sous-tâche</span>
          <input
            value={newText}
            maxLength={255}
            placeholder="Nouvelle sous-tâche"
            onChange={(e) => setNewText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                add();
              }
            }}
          />
        </label>
        <label className="field !h-9">
          <span className="sr-only">Description facultative</span>
          <input
            value={newDescription}
            maxLength={5000}
            placeholder="Description (facultative)"
            onChange={(e) => setNewDescription(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                add();
              }
            }}
          />
        </label>
        <button
          className="btn btn-outline !h-9 text-sm shrink-0"
          type="button"
          onClick={() => add()}
          disabled={!newText.trim()}
        >
          <Plus size={16} />
          Ajouter
        </button>
      </div>
    </div>
  );
};

export default AcceptanceCriteria;
