import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  FileText,
  Mail,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  Users,
} from 'lucide-react';
import reportsApi from '../api/reports.api';
import { useAuth } from '../context/authContext';
import { useRealtimeEvent } from '../hooks/useRealtime';

const formatDateTime = (value) =>
  value ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—';

const TYPE_LABEL = {
  weekly: 'Hebdomadaire',
  cycle_end: 'Fin de cycle',
};

const TASK_STATUS_LABELS = [
  { key: 'DONE', label: 'Terminées', color: 'bg-emerald-500' },
  { key: 'IN_PROD', label: 'En prod', color: 'bg-sky-500' },
  { key: 'IN_TEST', label: 'En test', color: 'bg-amber-500' },
  { key: 'IN_DEV', label: 'En dev', color: 'bg-[var(--accent)]' },
  { key: 'BACKLOG', label: 'Backlog', color: 'bg-[var(--border-strong)]' },
];

const ENDPOINT_STATUS_LABELS = [
  { key: 'DOCUMENTED', label: 'Documentés' },
  { key: 'IN_PROD', label: 'En prod' },
  { key: 'IN_TEST', label: 'En test' },
  { key: 'IN_DEV', label: 'En dev' },
  { key: 'PLANNED', label: 'Planifiés' },
];

export default function Reports() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const [items, setItems] = useState([]);
  const [filterOptions, setFilterOptions] = useState({ weeks: [], cycles: [], years: [] });
  const [selectedId, setSelectedId] = useState(null);

  const [week, setWeek] = useState('');
  const [type, setType] = useState('');
  const [cycleNumber, setCycleNumber] = useState('');
  const [year, setYear] = useState('');
  const [search, setSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [triggering, setTriggering] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [sendEmailOnTrigger, setSendEmailOnTrigger] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await reportsApi.list({ week, type, cycleNumber, year, search });
      const list = res?.items ?? [];
      setItems(list);
      setFilterOptions(res?.filters ?? { weeks: [], cycles: [], years: [] });
      setSelectedId((prev) => (prev && list.some((r) => r.id === prev) ? prev : list[0]?.id ?? null));
    } catch (err) {
      setError(err?.message || 'Impossible de charger les rapports.');
    } finally {
      setLoading(false);
    }
  }, [week, type, cycleNumber, year, search]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  useRealtimeEvent('report:created', fetchReports);

  const selectedReport = useMemo(
    () => items.find((r) => r.id === selectedId) ?? items[0] ?? null,
    [items, selectedId],
  );

  const stats = selectedReport?.stats ?? {};
  const tasks = stats.tasks ?? {};
  const endpoints = stats.endpoints ?? {};
  const alerts = stats.alerts ?? {};
  const absences = stats.absences ?? {};
  const projects = Array.isArray(stats.projects) ? stats.projects : [];

  const handleTrigger = async () => {
    if (!isAdmin || triggering) return;
    setTriggering(true);
    setError('');
    setNotice('');
    try {
      const res = await reportsApi.trigger({ type: 'weekly', sendEmail: sendEmailOnTrigger });
      const emailInfo = res?.emailResult;
      if (sendEmailOnTrigger) {
        if (emailInfo?.skippedSmtp) {
          setNotice(`Rapport de la semaine ${res?.report?.week ?? ''} généré. SMTP non configuré : e-mails journalisés côté serveur (${emailInfo.totalRecipients} destinataire(s)).`);
        } else {
          setNotice(`Rapport de la semaine ${res?.report?.week ?? ''} généré et envoyé à ${emailInfo?.sentCount ?? 0}/${emailInfo?.totalRecipients ?? 0} utilisateur(s).`);
        }
      } else {
        setNotice(`Rapport de la semaine ${res?.report?.week ?? ''} généré sans envoi d'e-mail.`);
      }
      await fetchReports();
      if (res?.report?.id) setSelectedId(res.report.id);
    } catch (err) {
      setError(err?.message || 'Échec du déclenchement du rapport.');
    } finally {
      setTriggering(false);
    }
  };

  const handleResendEmail = async () => {
    if (!isAdmin || !selectedReport || sendingEmail) return;
    setSendingEmail(true);
    setError('');
    setNotice('');
    try {
      const res = await reportsApi.sendEmail(selectedReport.id);
      if (res?.skippedSmtp) {
        setNotice(`SMTP non configuré : e-mail journalisé côté serveur pour ${res.totalRecipients} utilisateur(s).`);
      } else {
        setNotice(`Rapport envoyé par e-mail à ${res?.sentCount ?? 0}/${res?.totalRecipients ?? 0} utilisateur(s).`);
      }
    } catch (err) {
      setError(err?.message || "Impossible d'envoyer le rapport par e-mail.");
    } finally {
      setSendingEmail(false);
    }
  };

  const resetFilters = () => {
    setWeek('');
    setType('');
    setCycleNumber('');
    setYear('');
    setSearch('');
  };

  return (
    <div className="page-content-enter space-y-5">
      <header className="cut-frame flex flex-wrap items-center justify-between gap-4 px-5 py-4 [--frame-bg:var(--surface)]">
        <div className="flex items-center gap-4">
          <BarChart3 size={34} className="shrink-0 text-[var(--accent)]" />
          <div>
            <h1 className="font-display text-3xl font-semibold text-[var(--text)]">Rapports hebdomadaires</h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Statistiques détaillées par semaine, cycle et projet, avec diffusion par e-mail à toute l’équipe.
            </p>
          </div>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--text-soft)]">
              <input
                type="checkbox"
                checked={sendEmailOnTrigger}
                onChange={(e) => setSendEmailOnTrigger(e.target.checked)}
                className="accent-[var(--accent)]"
              />
              Envoyer par e-mail à tous
            </label>
            <button
              type="button"
              onClick={handleTrigger}
              disabled={triggering}
              className="inline-flex items-center gap-2 bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Play size={16} />
              {triggering ? 'Génération…' : 'Déclencher le rapport'}
            </button>
          </div>
        )}
      </header>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 border border-[var(--danger)] px-4 py-3 text-sm text-[var(--danger)]" role="alert">
          <span>{error}</span>
          <button type="button" onClick={fetchReports} className="inline-flex items-center gap-2 hover:underline">
            <RefreshCw size={15} /> Réessayer
          </button>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 border border-emerald-500/50 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 size={16} className="shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Barre de filtres */}
      <section className="cut-frame px-5 py-4 [--frame-bg:var(--surface)]">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">Semaine</label>
            <select
              value={week}
              onChange={(e) => setWeek(e.target.value)}
              className="w-full border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            >
              <option value="">Toutes les semaines</option>
              {filterOptions.weeks.map((w) => (
                <option key={w} value={w}>Semaine {w}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">Type</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            >
              <option value="">Tous les types</option>
              <option value="weekly">Hebdomadaire</option>
              <option value="cycle_end">Fin de cycle</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">Cycle</label>
            <select
              value={cycleNumber}
              onChange={(e) => setCycleNumber(e.target.value)}
              className="w-full border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            >
              <option value="">Tous les cycles</option>
              {filterOptions.cycles.map((c) => (
                <option key={c} value={c}>Cycle {c}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">Année</label>
            <select
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-full border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            >
              <option value="">Toutes les années</option>
              {filterOptions.years.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">Recherche</label>
            <div className="relative">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Mot-clé…"
                className="w-full border border-[var(--border-strong)] bg-[var(--bg)] py-2 pl-9 pr-3 text-sm text-[var(--text)]"
              />
            </div>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex w-full items-center justify-center gap-2 border border-[var(--border-strong)] px-3 py-2 text-sm text-[var(--text-soft)] hover:text-[var(--accent)]"
            >
              <RotateCcw size={15} /> Réinitialiser
            </button>
          </div>
        </div>
      </section>

      {loading ? (
        <section className="cut-open p-8 text-center text-sm text-[var(--text-muted)] [--frame-bg:var(--surface)]">
          Chargement des rapports…
        </section>
      ) : !items.length ? (
        <section className="cut-open p-10 text-center [--frame-bg:var(--surface)]">
          <p className="font-display text-lg font-medium text-[var(--text)]">Aucun rapport trouvé</p>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            {isAdmin
              ? 'Cliquez sur « Déclencher le rapport » pour générer le premier rapport hebdomadaire.'
              : 'Aucun rapport ne correspond aux filtres sélectionnés.'}
          </p>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Liste des rapports */}
          <aside className="cut-open lg:col-span-4 [--frame-bg:var(--surface)]">
            <div className="border-b border-[var(--border)] px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Historique ({items.length})
            </div>
            <ul className="max-h-[700px] divide-y divide-[var(--border)] overflow-y-auto">
              {items.map((item) => {
                const active = selectedReport?.id === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={`w-full px-4 py-3 text-left transition-colors ${
                        active ? 'bg-[var(--accent-tint)]/30 border-l-2 border-[var(--accent)]' : 'hover:bg-[var(--bg)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-sm text-[var(--text)]">
                          Semaine {item.week ?? '—'} {item.cycleNumber ? `· Cycle ${item.cycleNumber}` : ''}
                        </span>
                        <span className="border border-[var(--border-strong)] px-2 py-0.5 text-[11px] text-[var(--text-soft)]">
                          {TYPE_LABEL[item.type] ?? item.type}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-xs text-[var(--text-muted)]">
                        <span>{formatDateTime(item.generatedAt)}</span>
                        <span>{item.source}</span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>

          {/* Détails du rapport sélectionné */}
          {selectedReport && (
            <div className="space-y-5 lg:col-span-8">
              <section className="cut-frame px-5 py-4 [--frame-bg:var(--surface)]">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="bg-[var(--accent-tint)]/40 px-2 py-0.5 text-xs font-semibold text-[var(--accent)]">
                        {TYPE_LABEL[selectedReport.type] ?? selectedReport.type}
                      </span>
                      {selectedReport.week != null && (
                        <span className="text-xs text-[var(--text-muted)]">Semaine {selectedReport.week}</span>
                      )}
                      {selectedReport.cycleNumber != null && (
                        <span className="text-xs text-[var(--text-muted)]">· Cycle {selectedReport.cycleNumber}</span>
                      )}
                    </div>
                    <h2 className="mt-1 font-display text-2xl font-semibold text-[var(--text)]">
                      Rapport #{selectedReport.id}
                    </h2>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      Généré le {formatDateTime(selectedReport.generatedAt)}
                      {stats.periodStart && stats.periodEnd ? ` · Période : ${stats.periodStart} → ${stats.periodEnd}` : ''}
                    </p>
                  </div>

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={handleResendEmail}
                      disabled={sendingEmail}
                      className="inline-flex items-center gap-2 border border-[var(--border-strong)] px-3 py-2 text-sm text-[var(--text-soft)] hover:text-[var(--accent)] disabled:opacity-50"
                    >
                      <Mail size={15} />
                      {sendingEmail ? 'Envoi…' : 'Envoyer par e-mail à tous'}
                    </button>
                  )}
                </div>

                {/* KPIs */}
                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="border border-[var(--border)] p-3">
                    <p className="text-xs text-[var(--text-muted)]">Tâches terminées</p>
                    <p className="mt-1 font-display text-2xl font-semibold text-[var(--text)]">
                      {tasks.DONE ?? 0} <span className="text-sm font-normal text-[var(--text-muted)]">/ {tasks.total ?? 0}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-emerald-600 dark:text-emerald-400">
                      +{tasks.completedThisWeek ?? 0} cette semaine
                    </p>
                  </div>

                  <div className="border border-[var(--border)] p-3">
                    <p className="text-xs text-[var(--text-muted)]">Documentation API</p>
                    <p className="mt-1 font-display text-2xl font-semibold text-[var(--text)]">
                      {endpoints.documentedPercent ?? 0} %
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      {endpoints.DOCUMENTED ?? 0} / {endpoints.total ?? 0} endpoints
                    </p>
                  </div>

                  <div className="border border-[var(--border)] p-3">
                    <p className="text-xs text-[var(--text-muted)]">Alertes ouvertes</p>
                    <p className="mt-1 font-display text-2xl font-semibold text-[var(--text)]">
                      {alerts.total ?? 0}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--danger)]">
                      {alerts.critical ?? 0} critique(s)
                    </p>
                  </div>

                  <div className="border border-[var(--border)] p-3">
                    <p className="text-xs text-[var(--text-muted)]">Absences semaine</p>
                    <p className="mt-1 font-display text-2xl font-semibold text-[var(--text)]">
                      {absences.count ?? 0}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      {stats.activeUsers ?? 0} membres actifs
                    </p>
                  </div>
                </div>
              </section>

              {/* Répartition Tâches & Documentation */}
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <section className="cut-open p-5 [--frame-bg:var(--surface)]">
                  <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-[var(--text)]">
                    <CheckCircle2 size={18} className="text-[var(--accent)]" /> Tâches par statut
                  </h3>
                  <div className="mt-4 space-y-3">
                    {TASK_STATUS_LABELS.map(({ key, label, color }) => {
                      const val = tasks[key] ?? 0;
                      const pct = tasks.total ? Math.round((val / tasks.total) * 100) : 0;
                      return (
                        <div key={key}>
                          <div className="mb-1 flex justify-between text-xs">
                            <span className="text-[var(--text-soft)]">{label}</span>
                            <span className="font-medium text-[var(--text)]">{val} ({pct} %)</span>
                          </div>
                          <div className="h-2 w-full bg-[var(--bg)]">
                            <div className={`h-2 ${color}`} style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section className="cut-open p-5 [--frame-bg:var(--surface)]">
                  <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-[var(--text)]">
                    <FileText size={18} className="text-[var(--accent)]" /> Endpoints & Documentation
                  </h3>
                  <div className="mt-4 space-y-2 text-sm">
                    {ENDPOINT_STATUS_LABELS.map(({ key, label }) => (
                      <div key={key} className="flex justify-between border-b border-[var(--border)] py-1.5">
                        <span className="text-[var(--text-soft)]">{label}</span>
                        <span className="font-medium text-[var(--text)]">{endpoints[key] ?? 0}</span>
                      </div>
                    ))}
                    <div className="flex justify-between py-1.5 text-xs text-[var(--text-muted)]">
                      <span>Publiés : {endpoints.published ?? 0}</span>
                      <span>Non planifiés : {endpoints.unplanned ?? 0}</span>
                      <span>Dérive OpenAPI : {endpoints.drift ?? 0}</span>
                    </div>
                  </div>
                </section>
              </div>

              {/* Détails par projet */}
              {projects.length > 0 && (
                <section className="cut-open p-5 [--frame-bg:var(--surface)]">
                  <h3 className="font-display text-lg font-semibold text-[var(--text)]">Détails par projet</h3>
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-[var(--border)] text-xs uppercase text-[var(--text-muted)]">
                        <tr>
                          <th className="py-2 pr-4">Projet</th>
                          <th className="py-2 pr-4">Tâches terminées</th>
                          <th className="py-2 pr-4">Endpoints documentés</th>
                          <th className="py-2">Couverture doc</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border)]">
                        {projects.map((p) => (
                          <tr key={p.id}>
                            <td className="py-2 pr-4 font-medium text-[var(--text)]">{p.name}</td>
                            <td className="py-2 pr-4 text-[var(--text-soft)]">{p.tasksDone} / {p.tasksTotal}</td>
                            <td className="py-2 pr-4 text-[var(--text-soft)]">{p.endpointsDocumented} / {p.endpointsTotal}</td>
                            <td className="py-2 font-medium text-[var(--accent)]">{p.documentedPercent} %</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {/* Alertes & Absences */}
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <section className="cut-open p-5 [--frame-bg:var(--surface)]">
                  <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-[var(--text)]">
                    <AlertTriangle size={18} className="text-amber-500" /> Alertes ({alerts.total ?? 0})
                  </h3>
                  {Array.isArray(alerts.top) && alerts.top.length > 0 ? (
                    <ul className="mt-3 space-y-2 text-xs">
                      {alerts.top.map((a, idx) => (
                        <li key={idx} className="border-l-2 border-[var(--border-strong)] pl-3 text-[var(--text-soft)]">
                          <span className="font-semibold uppercase text-[var(--text)]">{a.severity}</span> — {a.message}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-3 text-xs text-[var(--text-muted)]">Aucune alerte ouverte sur cette période.</p>
                  )}
                </section>

                <section className="cut-open p-5 [--frame-bg:var(--surface)]">
                  <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-[var(--text)]">
                    <CalendarDays size={18} className="text-[var(--accent)]" /> Absences ({absences.count ?? 0})
                  </h3>
                  {Array.isArray(absences.items) && absences.items.length > 0 ? (
                    <ul className="mt-3 space-y-2 text-xs">
                      {absences.items.map((ab, idx) => (
                        <li key={idx} className="flex justify-between border-b border-[var(--border)] py-1.5 text-[var(--text-soft)]">
                          <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text)]">
                            <Users size={13} /> {ab.user}
                          </span>
                          <span>{ab.startDate} → {ab.endDate}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-3 text-xs text-[var(--text-muted)]">Aucune absence approuvée cette semaine.</p>
                  )}
                </section>
              </div>

              {/* Résumé textuel */}
              <section className="cut-open p-5 [--frame-bg:var(--surface)]">
                <h3 className="font-display text-lg font-semibold text-[var(--text)]">Résumé textuel</h3>
                <pre className="mt-3 whitespace-pre-wrap font-sans text-sm leading-relaxed text-[var(--text-soft)]">
                  {selectedReport.text}
                </pre>
              </section>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
