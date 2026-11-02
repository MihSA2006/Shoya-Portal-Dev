import { useEffect, useState } from 'react';
import Dropdown from '../ui/Dropdown';
import { ROLE_OPTIONS } from '../../constants/roles';
import { projectsApi } from '../../api';
import { useToast } from '../../context/toastContext';

const STATUS_OPTIONS = [
  { value: 'active', label: 'Actif' },
  { value: 'inactive', label: 'Inactif' },
];

const EMPTY = { name: '', githubUsername: '', email: '', role: 'developer', status: 'active', projectIds: [] };

const inputCls = (error) =>
  `h-11 w-full border bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] ${
    error ? 'border-[var(--danger)]' : 'border-[var(--border-strong)]'
  }`;

function Field({ label, htmlFor, error, children }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-[var(--text-soft)]">{label}</label>
      {children}
      {error && <p className="mt-1.5 text-xs text-[var(--danger)]">{error}</p>}
    </div>
  );
}

/** Formulaire partagé par NewAccountModal et UpdateAccountModal. */
export default function AccountForm({ initial, showStatus = false, showEmail = true, submitLabel, onSubmit, onCancel }) {
  const [values, setValues] = useState(() => ({
    ...EMPTY,
    ...initial,
    projectIds: Array.isArray(initial?.projectIds) ? initial.projectIds : [],
  }));
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [projects, setProjects] = useState([]);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [projectsError, setProjectsError] = useState('');
  const toast = useToast();

  useEffect(() => {
    let active = true;
    projectsApi.list()
      .then((result) => {
        if (active) setProjects(result);
      })
      .catch((error) => {
        if (active) {
          setProjectsError(error.message || 'Impossible de charger les projets.');
          toast.error(error.message || 'Impossible de charger les projets.');
        }
      })
      .finally(() => {
        if (active) setProjectsLoading(false);
      });

    return () => { active = false; };
  }, [toast]);

  const set = (key) => (value) => setValues((current) => ({
    ...current,
    [key]: typeof value === 'function' ? value(current[key]) : value,
  }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!values.name.trim()) next.name = 'Le nom complet est requis.';
    if (values.githubUsername.trim() && !/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(values.githubUsername.trim())) {
      next.githubUsername = 'Saisissez un nom d’utilisateur GitHub valide.';
    }
    if (showEmail && !/^\S+@\S+\.\S+$/.test(values.email.trim())) next.email = 'Saisissez une adresse e-mail valide.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setSubmitting(true);
    try {
      await onSubmit({
        ...values,
        name: values.name.trim(),
        githubUsername: values.githubUsername.trim(),
        email: values.email.trim().toLowerCase(),
        projectIds: values.projectIds.map(Number),
      });
    } catch (error) {
      toast.error(error.message || 'Impossible d’enregistrer cet utilisateur.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="space-y-4 px-6 py-5">
        <Field label="Nom complet" htmlFor="acc-name" error={errors.name}>
          <input id="acc-name" value={values.name} onChange={(e) => set('name')(e.target.value)} placeholder="Ex. Sarah Ralison" className={inputCls(errors.name)} />
        </Field>

        <Field label="Nom d’utilisateur GitHub" htmlFor="acc-github" error={errors.githubUsername}>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-[var(--text-muted)]">@</span>
            <input
              id="acc-github"
              value={values.githubUsername}
              onChange={(e) => set('githubUsername')(e.target.value)}
              placeholder="sarah"
              autoComplete="off"
              className={`${inputCls(errors.githubUsername)} pl-8`}
            />
          </div>
        </Field>

        {showEmail && (
          <Field label="Adresse e-mail" htmlFor="acc-email" error={errors.email}>
            <input id="acc-email" type="email" value={values.email} onChange={(e) => set('email')(e.target.value)} placeholder="prenom@shoyalabs.com" className={inputCls(errors.email)} />
          </Field>
        )}

        <div className={`grid gap-4 ${showStatus ? 'sm:grid-cols-2' : ''}`}>
          <Field label="Rôle">
            <Dropdown value={values.role} onChange={set('role')} options={ROLE_OPTIONS} ariaLabel="Rôle" />
          </Field>
          {showStatus && (
            <Field label="Statut">
              <Dropdown value={values.status} onChange={set('status')} options={STATUS_OPTIONS} ariaLabel="Statut" />
            </Field>
          )}
        </div>

        <fieldset className="border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
          <legend className="px-1 text-sm font-medium text-[var(--text-soft)]">Accès aux projets</legend>
          {projectsLoading ? (
            <p className="mt-1 text-sm text-[var(--text-muted)]">Chargement des projets...</p>
          ) : projectsError ? (
            <p role="alert" className="mt-1 text-sm text-[var(--danger)]">{projectsError}</p>
          ) : projects.length === 0 ? (
            <p className="mt-1 text-sm text-[var(--text-muted)]">Aucun projet disponible.</p>
          ) : (
            <div className="mt-1 grid gap-2 sm:grid-cols-2">
              {projects.map((project) => {
                const checked = values.projectIds.some((id) => Number(id) === Number(project.id));
                return (
                  <label key={project.id} className="flex cursor-pointer items-center gap-2 text-sm text-[var(--text-soft)]">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(event) => set('projectIds')((ids) => (
                        event.target.checked
                          ? [...ids, project.id]
                          : ids.filter((id) => Number(id) !== Number(project.id))
                      ))}
                      className="accent-[var(--accent)]"
                    />
                    {project.name}
                  </label>
                );
              })}
            </div>
          )}
        </fieldset>

      </div>

      <div className="flex justify-end gap-3 border-t border-[var(--border)] px-6 py-4">
        <button type="button" onClick={onCancel} disabled={submitting} className="h-10 border border-[var(--border-strong)] px-4 text-sm text-[var(--text-soft)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text)] disabled:opacity-50">
          Annuler
        </button>
        <button type="submit" disabled={submitting || projectsLoading || !!projectsError} className="cut-frame cut-sm inline-flex h-10 items-center px-5 text-sm font-semibold text-[var(--on-accent)] hover:text-[var(--on-accent-hover)] [--frame-border:var(--accent)] [--frame-bg:var(--accent)] hover:[--frame-bg:var(--accent-strong)] disabled:opacity-50">
          {submitting ? 'Enregistrement...' : projectsLoading ? 'Chargement des projets...' : submitLabel}
        </button>
      </div>
    </form>
  );
}
