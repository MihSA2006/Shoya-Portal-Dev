import { useMemo, useState, type FormEvent } from 'react';
import { download, post } from '../lib/api';
import { useAuth } from '../lib/auth';
import { fmtDay, useApi } from '../lib/hooks';
import { Empty, Modal, Spinner, useAction } from '../components/ui';

const TYPES = [
  { v: 'CONGE', l: 'Congé' },
  { v: 'MALADIE', l: 'Maladie' },
  { v: 'PERMISSION', l: 'Permission' },
  { v: 'AUTRE', l: 'Autre' },
];
const iso = (d: Date) => d.toISOString().slice(0, 10);

export default function Absences() {
  const { me, can } = useAuth();
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(Date.UTC(d.getFullYear(), d.getMonth(), 1)); });
  const end = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0));
  const team = useApi<any[]>(`/absences?from=${iso(month)}&to=${iso(end)}`);
  const mine = useApi<any[]>('/absences?mine=1');
  const pending = useApi<any[]>(can('ADMIN', 'LEAD') ? '/absences?status=PENDING' : null);
  const users = useApi<any[]>('/users');
  const [form, setForm] = useState(false);
  const { run } = useAction();
  const reloadAll = () => { team.reload(); mine.reload(); pending.reload(); };

  const review = async (id: number, decision: 'APPROVED' | 'REJECTED') => {
    const note = decision === 'REJECTED' ? prompt('Motif du refus (visible par la personne)') ?? undefined : undefined;
    if (await run(() => post(`/absences/${id}/review`, { decision, note }), decision === 'APPROVED' ? 'Absence validée' : 'Absence refusée')) reloadAll();
  };

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Absences</h1>
          <p className="muted">Une absence validée suspend les alertes d’inactivité de la personne et apparaît au tableau de bord.</p>
        </div>
        <div className="row gap">
          <button className="primary" onClick={() => setForm(true)}>Déclarer une absence</button>
          {can('ADMIN') && <button className="ghost" onClick={() => run(() => download(`/absences/export?year=${month.getUTCFullYear()}`, `absences-${month.getUTCFullYear()}.csv`))}>Exporter {month.getUTCFullYear()} (Excel)</button>}
        </div>
      </div>

      {can('ADMIN', 'LEAD') && (pending.data?.length ?? 0) > 0 && (
        <section className="panel">
          <h2>À valider ({pending.data!.length})</h2>
          <ul className="plain-list">
            {pending.data!.map((a) => (
              <li key={a.id} className="row between wrap">
                <span><strong>{a.user.name}</strong> : {a.typeLabel}, {a.startDate === a.endDate ? fmtDay(a.startDate) : `${fmtDay(a.startDate)} → ${fmtDay(a.endDate)}`} ({a.days} j ouvré{a.days > 1 ? 's' : ''}){a.reason ? `. Motif : ${a.reason}` : ''}</span>
                {a.userId !== me!.id || me!.role === 'ADMIN' ? (
                  <span className="row gap"><button className="primary sm" onClick={() => review(a.id, 'APPROVED')}>Valider</button><button className="ghost sm danger" onClick={() => review(a.id, 'REJECTED')}>Refuser</button></span>
                ) : <span className="muted small">Validation par un autre responsable</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="panel">
        <div className="row between">
          <h2>Calendrier de l’équipe</h2>
          <span className="row gap">
            <button className="icon-btn" aria-label="Mois précédent" onClick={() => setMonth(new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() - 1, 1)))}>‹</button>
            <strong className="month">{month.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</strong>
            <button className="icon-btn" aria-label="Mois suivant" onClick={() => setMonth(new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 1)))}>›</button>
          </span>
        </div>
        {!team.data || !users.data ? <Spinner /> : <TeamCalendar month={month} end={end} absences={team.data} users={users.data.filter((u) => u.active && u.role !== 'READER')} />}
      </section>

      <section className="panel">
        <h2>Mes demandes</h2>
        {!mine.data ? <Spinner /> : mine.data.length === 0 ? <Empty title="Aucune absence déclarée" /> : (
          <div className="table-wrap"><table className="params">
            <thead><tr><th>Période</th><th>Type</th><th className="num">Jours ouvrés</th><th>Statut</th><th /></tr></thead>
            <tbody>{[...mine.data].reverse().map((a) => (
              <tr key={a.id}>
                <td>{a.startDate === a.endDate ? fmtDay(a.startDate) : `${fmtDay(a.startDate)} → ${fmtDay(a.endDate)}`}{a.halfDay ? ' (demi-journée)' : ''}</td>
                <td>{a.typeLabel}</td>
                <td className="num">{a.days}</td>
                <td><span className={`abs-status as-${a.status.toLowerCase()}`}>{a.statusLabel}</span>{a.reviewNote && <div className="small muted">{a.reviewNote}</div>}</td>
                <td>{['PENDING', 'APPROVED'].includes(a.status) && (a.status === 'PENDING' || a.startDate > iso(new Date())) && <button className="ghost sm" onClick={async () => { if (confirm('Annuler cette absence ?') && (await run(() => post(`/absences/${a.id}/cancel`), 'Absence annulée'))) reloadAll(); }}>Annuler</button>}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </section>

      {form && <AbsenceForm users={users.data ?? []} onClose={() => setForm(false)} onDone={() => { setForm(false); reloadAll(); }} />}
    </main>
  );
}

function TeamCalendar({ month, end, absences, users }: { month: Date; end: Date; absences: any[]; users: any[] }) {
  const days = useMemo(() => {
    const out: Date[] = [];
    for (let d = new Date(month); d <= end; d = new Date(d.getTime() + 86400000)) out.push(d);
    return out;
  }, [month, end]);
  const today = iso(new Date());
  const cell = (uid: number, d: Date) => {
    const k = iso(d);
    return absences.find((a) => a.userId === uid && a.startDate <= k && a.endDate >= k);
  };
  return (
    <div className="calendar-wrap">
      <table className="calendar">
        <thead>
          <tr>
            <th className="who">Personne</th>
            {days.map((d) => <th key={iso(d)} className={`${d.getUTCDay() % 6 === 0 ? 'we' : ''}${iso(d) === today ? ' is-today' : ''}`}><span>{['D', 'L', 'M', 'M', 'J', 'V', 'S'][d.getUTCDay()]}</span>{d.getUTCDate()}</th>)}
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <th className="who">{u.name}</th>
              {days.map((d) => {
                const a = cell(u.id, d);
                const we = d.getUTCDay() % 6 === 0;
                return <td key={iso(d)} className={`${we ? 'we' : ''}${a && !we ? ` abs ab-${a.type.toLowerCase()}${a.status === 'PENDING' ? ' pending' : ''}` : ''}`} title={a && !we ? `${u.name} : ${a.typeLabel}${a.status === 'PENDING' ? ' (en attente)' : ''}` : undefined} />;
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="legend">
        <li><i className="ab-conge" />Congé</li><li><i className="ab-maladie" />Maladie</li><li><i className="ab-permission" />Permission</li><li><i className="ab-autre" />Autre ou absent</li><li><i className="ab-conge pending" />En attente de validation</li>
      </ul>
    </div>
  );
}

function AbsenceForm({ users, onClose, onDone }: { users: any[]; onClose: () => void; onDone: () => void }) {
  const { me } = useAuth();
  const today = iso(new Date());
  const [f, setF] = useState({ type: 'CONGE', startDate: today, endDate: today, halfDay: false, reason: '', userId: me!.id });
  const { busy, run } = useAction();
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (await run(() => post('/absences', f), me!.role === 'ADMIN' ? 'Absence enregistrée' : 'Demande envoyée pour validation')) onDone();
  };
  return (
    <Modal title="Déclarer une absence" onClose={onClose}>
      <form className="form" onSubmit={submit}>
        {me!.role === 'ADMIN' && (
          <label>Pour<select value={f.userId} onChange={(e) => setF({ ...f, userId: Number(e.target.value) })}>{users.filter((u) => u.active).map((u) => <option key={u.id} value={u.id}>{u.id === me!.id ? 'Moi' : u.name}</option>)}</select></label>
        )}
        <label>Type<select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{TYPES.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}</select></label>
        <div className="grid2">
          <label>Du<input type="date" required value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value, endDate: e.target.value > f.endDate ? e.target.value : f.endDate })} /></label>
          <label>Au (inclus)<input type="date" required min={f.startDate} value={f.endDate} onChange={(e) => setF({ ...f, endDate: e.target.value, halfDay: false })} /></label>
        </div>
        {f.startDate === f.endDate && <label className="chk"><input type="checkbox" checked={f.halfDay} onChange={(e) => setF({ ...f, halfDay: e.target.checked })} /> Demi-journée seulement</label>}
        <label>Motif (facultatif, visible par vous et les responsables)<input value={f.reason} maxLength={500} onChange={(e) => setF({ ...f, reason: e.target.value })} /></label>
        <p className="muted small">{me!.role === 'ADMIN' ? 'Enregistrée et validée directement.' : 'Votre lead ou la direction recevra la demande.'}</p>
        <button className="primary" disabled={busy}>{me!.role === 'ADMIN' ? 'Enregistrer l’absence' : 'Envoyer la demande'}</button>
      </form>
    </Modal>
  );
}
