import { useState } from 'react';
import { TrendingUp } from 'lucide-react';
import DashCard from './DashCard';
import useMounted from '../../hooks/useMounted';

const SERIES = [
  { key: 'prod', label: 'Mis en production', color: 'var(--accent)' },
  { key: 'documented', label: 'Documentés', color: 'var(--role-lead)' },
];

const formatWeek = (week) => new Date(`${week}T00:00:00Z`).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', timeZone: 'UTC' });

export default function CycleProgressChart({ weeks, scope }) {
  const mounted = useMounted();
  const [hidden, setHidden] = useState({ prod: false, documented: false });
  const [active, setActive] = useState(null);
  const max = Math.max(1, ...weeks.flatMap((week) => [week.prod, week.documented]));
  const selected = active == null ? null : weeks[active];

  const toggle = (key) => setHidden((current) => {
    const next = { ...current, [key]: !current[key] };
    return next.prod && next.documented ? current : next;
  });

  return (
    <DashCard title="Évolution hebdomadaire des endpoints" icon={TrendingUp} scope={scope}>
      <div className="mb-3 flex min-h-8 flex-wrap items-center justify-between gap-3 text-xs">
        <p aria-live="polite" className="text-[var(--text-muted)]">
          {selected
            ? `${formatWeek(selected.week)} · ${selected.prod} mis en production · ${selected.documented} documenté(s)`
            : 'Nombre de changements enregistrés par semaine.'}
        </p>
        <div className="flex items-center gap-4">
          {SERIES.map((series) => (
            <button
              key={series.key}
              type="button"
              aria-pressed={!hidden[series.key]}
              onClick={() => toggle(series.key)}
              className={`flex items-center gap-2 ${hidden[series.key] ? 'text-[var(--text-muted)] line-through opacity-50' : 'text-[var(--text-soft)]'}`}
            >
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: series.color }} />
              {series.label}
            </button>
          ))}
        </div>
      </div>

      {weeks.length === 0 ? (
        <p className="py-12 text-center text-sm text-[var(--text-muted)]">Aucune donnée hebdomadaire disponible.</p>
      ) : (
        <div className="flex gap-3">
          <div className="flex h-56 w-8 shrink-0 flex-col justify-between pb-6 text-right text-xs text-[var(--text-muted)]" aria-hidden="true">
            {[max, Math.round(max * 0.75), Math.round(max * 0.5), Math.round(max * 0.25), 0].map((tick, index) => (
              <span key={`${tick}-${index}`}>{tick}</span>
            ))}
          </div>
          <div className="relative flex h-56 min-w-0 flex-1 items-stretch">
            <div className="absolute inset-0 flex flex-col justify-between pb-6" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((tick) => <span key={tick} className="border-t border-[var(--border)]" />)}
            </div>
            {weeks.map((week, index) => (
              <button
                key={week.week}
                type="button"
                aria-label={`${formatWeek(week.week)} : ${week.prod} mis en production, ${week.documented} documenté(s)`}
                aria-pressed={active === index}
                onMouseEnter={() => setActive(index)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(index)}
                onBlur={() => setActive(null)}
                className={`relative z-10 flex min-w-0 flex-1 items-end justify-center gap-1 pb-6 outline-none focus-visible:bg-[var(--accent-tint)] ${active === index ? 'bg-[var(--accent-tint)]' : ''}`}
              >
                {SERIES.map((series) => {
                  const value = week[series.key] ?? 0;
                  return (
                    <span
                      key={series.key}
                      className="w-3 max-w-[35%] transition-[height,opacity] duration-700 ease-out motion-reduce:transition-none sm:w-5"
                      style={{
                        height: mounted && !hidden[series.key] ? `${(value / max) * 82}%` : 0,
                        background: series.color,
                        opacity: active != null && active !== index ? 0.5 : 1,
                      }}
                    />
                  );
                })}
                <span className="absolute bottom-0 text-[10px] text-[var(--text-muted)] sm:text-xs">{formatWeek(week.week)}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </DashCard>
  );
}
