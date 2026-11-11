import { useEffect, useState } from 'react';
import { Eye, EyeOff, GitBranch, GitCommit, GitPullRequest, KeyRound, Link2, Loader2 } from 'lucide-react';
import { BRANCHES } from '../../../constants/projects.js';
import { Field, SelectField, TextField } from '../../ui/Field.jsx';
import CopyButton from '../../ui/CopyButton.jsx';
import GithubIcon from '../../ui/GithubIcon.jsx';
import projectsApi from '../../../api/projects.api';

const EVENT_ICONS = {
  commit: GitCommit,
  push: GitCommit,
  pr: GitPullRequest,
  merge: GitPullRequest,
  pull_request: GitPullRequest,
  branch: GitBranch,
  create: GitBranch,
};

function formatRelativeTime(dateInput) {
  if (!dateInput) return '';
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return String(dateInput);
  const now = new Date();
  const diffSec = Math.floor((now - date) / 1000);
  if (diffSec < 60) return 'À l\'instant';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Il y a ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `Il y a ${diffHours} h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Hier';
  if (diffDays < 30) return `Il y a ${diffDays} j`;
  return date.toLocaleDateString('fr-FR');
}

const GithubTab = ({ draft, onChange }) => {
  const [showToken, setShowToken] = useState(false);
  const [activities, setActivities] = useState([]);
  const [loadingActivities, setLoadingActivities] = useState(false);

  const gh = draft.github || {};
  const connected = Boolean(draft.repo);
  const webhook = `https://hooks.shoya.io/github/${(draft.prefix || draft.key || 'projet').toLowerCase()}`;

  useEffect(() => {
    let active = true;
    const fetchActivities = async () => {
      if (!draft.id || String(draft.id).startsWith('new-')) {
        setActivities(gh.recent || []);
        return;
      }
      setLoadingActivities(true);
      try {
        const data = await projectsApi.getGithubActivity(draft.id);
        if (active) {
          if (Array.isArray(data) && data.length > 0) {
            setActivities(
              data.slice(0, 9).map((a) => ({
                type: a.type || 'commit',
                text: a.text || 'Activité GitHub',
                author: a.author || 'GitHub',
                when: formatRelativeTime(a.createdAt || a.when),
              }))
            );
          } else {
            setActivities(gh.recent?.slice(0, 9) || []);
          }
        }
      } catch (err) {
        console.warn('Erreur chargement activité GitHub:', err);
        if (active) setActivities(gh.recent?.slice(0, 9) || []);
      } finally {
        if (active) setLoadingActivities(false);
      }
    };

    fetchActivities();
    return () => {
      active = false;
    };
  }, [draft.id, draft.repo]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center border border-[var(--border-strong)] bg-[var(--surface-2)] text-[var(--text)]">
            <GithubIcon size={22} />
          </span>
          <div>
            <p className="text-sm font-semibold">{connected ? 'Dépôt GitHub configuré' : 'Non connecté'}</p>
            <p className="text-xs text-[var(--text-muted)]">
              {connected ? draft.repo : 'Renseignez un dépôt GitHub valide.'}
            </p>
          </div>
        </div>
        <span data-tone={connected ? 'accent' : 'admin'} className="tone-badge px-2.5 py-1 text-xs font-medium">
          {connected ? 'Actif' : 'À configurer'}
        </span>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <Field label="Dépôt" htmlFor="g-repo">
          <TextField
            id="g-repo"
            icon={GithubIcon}
            value={draft.repo || ''}
            placeholder="organisation/depot"
            onChange={(e) => onChange({ repo: e.target.value.trim() })}
          />
        </Field>
        <Field label="Branche par défaut" htmlFor="g-branch" hint="Champ désactivé (non géré en base de données)">
          <SelectField
            id="g-branch"
            icon={GitBranch}
            options={BRANCHES}
            value={draft.branch || 'main'}
            disabled
            onChange={(branch) => onChange({ branch })}
          />
        </Field>
        <Field label="Jeton d'accès personnel" htmlFor="g-token" hint="Jeton d'accès du projet fourni par l'API.">
          <TextField
            id="g-token"
            icon={KeyRound}
            type={showToken ? 'text' : 'password'}
            autoComplete="off"
            value={draft.apiToken || ''}
            placeholder="ghp_..."
            readOnly
            right={
              <button
                type="button"
                className="icon-btn !h-8 !w-8 opacity-60"
                onClick={() => setShowToken((s) => !s)}
                aria-label={showToken ? 'Masquer le jeton' : 'Afficher le jeton'}
              >
                {showToken ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            }
          />
        </Field>
        <Field label="URL du webhook" htmlFor="g-hook" hint="À ajouter dans Settings > Webhooks du dépôt.">
          <TextField id="g-hook" icon={Link2} readOnly value={webhook} right={<CopyButton value={webhook} label="Copier l'URL du webhook" />} />
        </Field>
      </div>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-medium text-[var(--text-soft)]">
            Activités récentes (9 dernières)
          </h3>
          {loadingActivities && (
            <span className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
              <Loader2 size={13} className="animate-spin" /> Actualisation...
            </span>
          )}
        </div>

        {activities.length === 0 ? (
          <p className="border border-dashed border-[var(--border-strong)] py-8 text-center text-sm text-[var(--text-muted)]">
            Aucune activité GitHub récente enregistrée pour ce projet.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--border)] border border-[var(--border)] bg-[var(--bg-elevated)]">
            {activities.slice(0, 9).map((e, i) => {
              const Icon = EVENT_ICONS[e.type] || GitCommit;
              return (
                <li key={i} className="flex items-center gap-3 px-4 py-3">
                  <Icon size={17} className="shrink-0 text-[var(--accent)]" />
                  <span className="min-w-0 flex-1 truncate text-sm text-[var(--text)]">{e.text}</span>
                  <span className="hidden shrink-0 text-xs text-[var(--text-muted)] sm:block">
                    @{e.author} {e.when ? `· ${e.when}` : ''}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
};

export default GithubTab;
