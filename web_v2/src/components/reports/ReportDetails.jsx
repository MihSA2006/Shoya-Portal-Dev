import { AlertTriangle, CalendarDays, CheckCircle2, FileText, Mail, Users } from 'lucide-react';
import MarkdownText from '../ui/MarkdownText';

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

const formatDateTime = (value) =>
  value ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—';

export default function ReportDetails({ report, isAdmin, sendingEmail, onResendEmail }) {
  if (!report) return null;

  const stats = report.stats ?? {};
  const tasks = stats.tasks ?? {};
  const endpoints = stats.endpoints ?? {};
  const alerts = stats.alerts ?? {};
  const absences = stats.absences ?? {};
  const projects = Array.isArray(stats.projects) ? stats.projects : [];

  return (
    <div className="space-y-5 lg:col-span-8 lg:h-full lg:overflow-y-auto lg:pr-1">
      <section className="cut-frame px-5 py-4 [--frame-bg:var(--surface)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="bg-[var(--accent-tint)]/40 px-2 py-0.5 text-xs font-semibold text-[var(--accent)]">
                {TYPE_LABEL[report.type] ?? report.type}
              </span>
              {report.week != null && (
                <span className="text-xs text-[var(--text-muted)]">Semaine {report.week}</span>
              )}
              {report.cycleNumber != null && (
                <span className="text-xs text-[var(--text-muted)]">· Cycle {report.cycleNumber}</span>
              )}
            </div>
            <h2 className="mt-1 font-display text-2xl font-semibold text-[var(--text)]">
              Rapport #{report.id}
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Généré le {formatDateTime(report.generatedAt)}
              {stats.periodStart && stats.periodEnd ? ` · Période : ${stats.periodStart} → ${stats.periodEnd}` : ''}
            </p>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={onResendEmail}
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

      {/* Résumé textuel en Markdown */}
      <section className="cut-open p-5 [--frame-bg:var(--surface)]">
        <h3 className="font-display text-lg font-semibold text-[var(--text)]">Résumé</h3>
        <div className="mt-3 text-sm leading-relaxed text-[var(--text-soft)]">
          <MarkdownText text={report.text || ''} />
        </div>
      </section>
    </div>
  );
}
