import { useCallback, useEffect, useState } from 'react';
import { Bell, Save, ChevronRight, ShieldCheck, RefreshCw } from 'lucide-react';
import AlertRuleCard from '../../components/alerts/AlertRuleCard';
import { ALERT_RULES } from '../../constants/alerts';
import { AdminTableSkeleton } from '../../components/ui/LoadingSkeleton';
import alertsApi from '../../api/alerts.api';

const Pulse = () => (
  <svg width="90" height="22" viewBox="0 0 90 22" fill="none" aria-hidden="true" className="text-[var(--accent)]">
    <path d="M0 11h28l4-9 6 18 5-9h47" stroke="currentColor" strokeWidth="1.2" opacity=".7" />
  </svg>
);

const AlertThresholds = () => {
  const [config, setConfig] = useState(null);
  const [saved, setSaved] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const dirty = config !== null && JSON.stringify(config) !== saved;

  const load = useCallback(async () => {
    try {
      const current = await alertsApi.getConfig();
      setConfig(current);
      setSaved(JSON.stringify(current));
      setError('');
    } catch (requestError) {
      setError(requestError.message || 'Impossible de charger la configuration des alertes.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    alertsApi.getConfig()
      .then((current) => {
        if (!active) return;
        setConfig(current);
        setSaved(JSON.stringify(current));
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Impossible de charger la configuration des alertes.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const updateRule = (id, patch) =>
    setConfig((current) => ({ ...current, rules: { ...current.rules, [id]: { ...current.rules[id], ...patch } } }));

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      const result = await alertsApi.saveConfig(config);
      setConfig(result);
      setSaved(JSON.stringify(result));
    } catch (requestError) {
      setError(requestError.message || 'Impossible d’enregistrer la configuration des alertes.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <AdminTableSkeleton label="Chargement des paramètres d’alerte" />;

  if (!config) {
    return (
      <div className="cut-open space-y-4 p-5 [--frame-bg:var(--surface)]">
        <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>
        <button type="button" onClick={() => { setLoading(true); load(); }} className="inline-flex items-center gap-2 text-sm text-[var(--accent)] hover:underline">
          <RefreshCw size={16} /> Réessayer
        </button>
      </div>
    );
  }

  return (
    <div className="page-content-enter space-y-5">
      <header className="cut-frame [--frame-bg:var(--surface)]">
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div className="flex items-center gap-4">
            <Bell size={36} className="shrink-0 text-[var(--accent)]" />
            <div>
              <h1 className="font-display text-3xl font-semibold text-[var(--text)]">Seuils d'alerte</h1>
              <p className="mt-1 text-sm text-[var(--text-muted)]">
                Activez chaque alerte et choisissez les notifications sur le portail, par e-mail ou les deux.
              </p>
            </div>
          </div>
          <div className="hidden items-center gap-3 text-[11px] font-medium tracking-[0.2em] text-[var(--accent)] lg:flex">
            <Pulse /><span>SURVEILLER</span><span className="opacity-50">/</span>
            <span>DÉTECTER</span><span className="opacity-50">/</span><span>AGIR</span><Pulse />
          </div>
        </div>
      </header>

      <div className="grid gap-5 2xl:grid-cols-2">
        {ALERT_RULES.map((rule) => (
          <AlertRuleCard
            key={rule.id}
            rule={rule}
            value={config.rules[rule.id]}
            onChange={(patch) => updateRule(rule.id, patch)}
          />
        ))}
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-4 pt-1">
        <div>
          <p className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <ShieldCheck size={18} className="text-[var(--accent)]" />
            <span>Le rapport exécutif quotidien reste géré séparément.</span>
          </p>
          {error && <p role="alert" className="mt-2 text-xs text-[var(--danger)]">{error}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <p className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <span className={`h-1.5 w-1.5 rounded-full ${dirty ? 'bg-[var(--role-admin)]' : 'bg-[var(--accent)]'}`} />
            {dirty ? 'Modifications non enregistrées' : 'Configuration enregistrée'}
          </p>
          <button
            type="button"
            onClick={save}
            disabled={!dirty || saving}
            className="cut-frame cut-sm inline-flex h-12 items-center gap-3 px-6 text-sm font-semibold text-[var(--on-accent)] enabled:hover:text-[var(--on-accent-hover)] [--frame-border:var(--accent)] [--frame-bg:var(--accent)] enabled:hover:[--frame-bg:var(--accent-strong)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Save size={18} /> {saving ? 'Enregistrement…' : 'Enregistrer les paramètres'} <ChevronRight size={16} />
          </button>
        </div>
      </footer>
    </div>
  );
};

export default AlertThresholds;
