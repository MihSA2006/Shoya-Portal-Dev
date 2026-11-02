import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { get, tokenStore } from '../lib/api';
import { fmtDay, timeAgo, useApi } from '../lib/hooks';
import type { EndpointStatus } from '../lib/types';
import { ROLE_LABEL, STATUS_LABEL, TASK_LABEL } from '../lib/types';
import { Spinner } from '../components/ui';

const SEG: EndpointStatus[] = ['PLANNED', 'IN_DEV', 'IN_TEST', 'IN_PROD', 'DOCUMENTED'];

export default function Dashboard() {
  const { data, reload } = useApi<any>('/dashboard');
  const [feed, setFeed] = useState<any[]>([]);
  const [live, setLive] = useState(false);

  useEffect(() => {
    get<any[]>('/activity').then(setFeed).catch(() => {});
    const es = new EventSource(`/api/activity/stream?access_token=${encodeURIComponent(tokenStore.get() ?? '')}`);
    es.onopen = () => setLive(true);
    es.onerror = () => setLive(false);
    let t: ReturnType<typeof setTimeout>;
    es.onmessage = (m) => {
      const ev = JSON.parse(m.data);
      setFeed((f) => [ev, ...f].slice(0, 80));
      clearTimeout(t);
      t = setTimeout(reload, 1500); // les compteurs suivent l'activité
    };
    return () => { es.close(); clearTimeout(t); };
  }, [reload]);

  if (!data) return <div className="center-page"><Spinner /></div>;
  const critical = data.alerts.filter((a: any) => a.severity === 'critical').length;
  const c = data.cycle;

  return (
    <main className="page dash">
      <div className="page-head">
        <div>
          <h1>Tableau de bord</h1>
          <p className="muted">Tout vient de GitHub et des fiches : aucun statut n’est saisi à la main.</p>
        </div>
        <span className={`live${live ? ' on' : ''}`}>{live ? 'En direct' : 'Connexion au direct…'}</span>
      </div>

      <section className="today" aria-label="Aujourd'hui">
        <div className={`today-item${critical ? ' bad' : ''}`}><strong>{data.alerts.length}</strong><span>alerte{data.alerts.length > 1 ? 's' : ''}{critical ? `, dont ${critical} en retard` : ''}</span></div>
        <div className="today-item"><strong>{c ? `${c.done} / ${c.tasks}` : '—'}</strong><span>tâches terminées{c ? ` dans le cycle ${c.number}` : ''}</span></div>
        <div className="today-item"><strong>{data.absentToday.length}</strong><span>{data.absentToday.length ? `absent${data.absentToday.length > 1 ? 's' : ''} : ${data.absentToday.map((a: any) => a.name).join(', ')}` : 'absent aujourd’hui'}</span></div>
      </section>

      <div className="dash-grid">
        <section className="panel alerts-panel">
          <h2>Ce qui bloque</h2>
          {data.alerts.length === 0 ? <p className="ok">Rien à signaler.</p> : (
            <ul className="alerts">
              {data.alerts.map((a: any, i: number) => (
                <li key={i} className={`alert a-${a.severity}`}>
                  <span className="alert-msg">
                    {a.endpointId ? <Link to={`/saisie/e/${a.endpointId}`}>{a.message}</Link> : a.taskCode ? <Link to="/taches">{a.message}</Link> : a.message}
                  </span>
                  <span className="alert-to small muted">Pour : {a.to}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <h2>Cycle {c ? c.number : ''}</h2>
          {!c ? <p className="muted">Aucun cycle. Ouvrez-en un depuis Tâches.</p> : (
            <>
              <p className="cycle-week">{c.week === 0 ? 'Commence bientôt' : `Semaine ${c.week} sur ${c.totalWeeks}`}<span className="muted small"> {fmtDay(c.startDate)} → {fmtDay(c.endDate)}</span></p>
              {c.goal && <p className="small">{c.goal}</p>}
              <div className="stacked" role="img" aria-label="Répartition des tâches du cycle">
                {c.byStatus.filter((s: any) => s.count).map((s: any) => <span key={s.status} className={`seg t-${s.status.toLowerCase()}`} style={{ flex: s.count }} title={`${TASK_LABEL[s.status as keyof typeof TASK_LABEL]} : ${s.count}`} />)}
              </div>
              <ul className="legend">{c.byStatus.map((s: any) => <li key={s.status}><i className={`t-${s.status.toLowerCase()}`} />{TASK_LABEL[s.status as keyof typeof TASK_LABEL]} <strong>{s.count}</strong></li>)}</ul>
            </>
          )}
        </section>

        <section className="panel wide">
          <h2>Projets</h2>
          <div className="table-wrap"><table className="params">
            <thead><tr><th>Projet</th><th>Endpoints par statut</th><th className="num">Documentés en prod.</th><th className="num">Planifiés avant le code</th></tr></thead>
            <tbody>{data.projects.map((p: any) => (
              <tr key={p.id}>
                <td><Link to={`/docs/p/${p.id}`}>{p.name}</Link><div className="muted small">{p.total} endpoints</div></td>
                <td style={{ minWidth: 220 }}>
                  <div className="stacked thin" role="img" aria-label={SEG.map((s) => `${STATUS_LABEL[s]} ${p.counts[s]}`).join(', ')}>
                    {SEG.filter((s) => p.counts[s]).map((s) => <span key={s} className={`seg s-${s.toLowerCase()}`} style={{ flex: p.counts[s] }} title={`${STATUS_LABEL[s]} : ${p.counts[s]}`} />)}
                  </div>
                </td>
                <td className="num">{p.documentedPct === null ? '—' : `${p.documentedPct} %`}</td>
                <td className="num">{p.designFirstPct === null ? '—' : `${p.designFirstPct} %`}</td>
              </tr>
            ))}</tbody>
          </table></div>
          <ul className="legend">{SEG.map((s) => <li key={s}><i className={`s-${s.toLowerCase()}`} />{STATUS_LABEL[s]}</li>)}</ul>
        </section>

        <section className="panel wide">
          <h2>Qui travaille sur quoi</h2>
          <div className="table-wrap"><table className="params">
            <thead><tr><th>Personne</th><th>Tâches en cours</th><th>PR ouvertes</th><th>Dernière activité</th></tr></thead>
            <tbody>{data.people.map((p: any) => (
              <tr key={p.id} className={p.absent ? 'is-absent' : ''}>
                <td>{p.name}<div className="muted small">{ROLE_LABEL[p.role as keyof typeof ROLE_LABEL]}{p.absent ? `, ${p.absent.label.toLowerCase()} jusqu’au ${fmtDay(p.absent.until)}` : ''}</div></td>
                <td>{p.tasks.length ? p.tasks.map((t: any) => <span key={t.code} className="chip" title={t.title}>{t.code}</span>) : <span className="muted small">Aucune</span>}</td>
                <td>{p.openPrs.length ? p.openPrs.map((pr: any) => <a key={pr.number} className="chip" href={pr.url} target="_blank" rel="noreferrer">#{pr.number}</a>) : <span className="muted small">—</span>}</td>
                <td className="nowrap">{timeAgo(p.lastActivity)}</td>
              </tr>
            ))}</tbody>
          </table></div>
        </section>

        <section className="panel">
          <h2>Avancement par semaine</h2>
          <WeeklyChart weeks={data.weekly} />
        </section>

        <section className="panel">
          <h2>Fil d’activité</h2>
          <ul className="feed">
            {feed.map((f) => (
              <li key={f.id}><span className="muted small">{timeAgo(f.createdAt)}</span><span>{f.message}</span></li>
            ))}
            {feed.length === 0 && <li className="muted">Aucune activité pour l’instant.</li>}
          </ul>
        </section>
      </div>
    </main>
  );
}

/** Barres groupées : endpoints passés en production et fiches documentées, par semaine. */
function WeeklyChart({ weeks }: { weeks: { week: string; prod: number; documented: number }[] }) {
  const max = Math.max(1, ...weeks.flatMap((w) => [w.prod, w.documented]));
  const W = 320, H = 150, pad = 22, bw = (W - pad) / weeks.length;
  const y = (v: number) => H - 20 - (v / max) * (H - 36);
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Endpoints en production et documentés par semaine">
        <line x1={pad} x2={W} y1={H - 20} y2={H - 20} className="axis" />
        <text x={pad - 6} y={y(max) + 4} textAnchor="end" className="tick">{max}</text>
        <text x={pad - 6} y={H - 16} textAnchor="end" className="tick">0</text>
        {weeks.map((w, i) => {
          const x = pad + i * bw + bw * 0.15;
          const b = (bw * 0.7) / 2;
          return (
            <g key={w.week}>
              <rect x={x} y={y(w.prod)} width={b - 1} height={H - 20 - y(w.prod)} className="bar-prod"><title>{`Semaine du ${w.week} : ${w.prod} en production`}</title></rect>
              <rect x={x + b} y={y(w.documented)} width={b - 1} height={H - 20 - y(w.documented)} className="bar-doc"><title>{`Semaine du ${w.week} : ${w.documented} documentés`}</title></rect>
              {(i % 2 === 1 || weeks.length < 6) && <text x={x + b} y={H - 6} textAnchor="middle" className="tick">{new Date(w.week).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</text>}
            </g>
          );
        })}
      </svg>
      <figcaption className="legend"><span><i className="bar-prod" />Passés en production</span><span><i className="bar-doc" />Documentés</span></figcaption>
    </figure>
  );
}
