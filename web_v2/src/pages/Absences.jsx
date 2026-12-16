import { useCallback, useEffect, useMemo, useState } from 'react';
import AbsenceCalendar from '../components/absences/AbsenceCalendar';
import AbsenceRequests from '../components/absences/AbsenceRequests';
import AbsencesHeader from '../components/absences/AbsencesHeader';
import AbsenceStats from '../components/absences/AbsenceStats';
import AbsenceToast from '../components/absences/AbsenceToast';
import NextAbsenceCard from '../components/absences/NextAbsenceCard';
import AbsenceDetail from '../components/absences/panel/AbsenceDetail';
import AbsenceForm from '../components/absences/panel/AbsenceForm';
import AbsencePanel from '../components/absences/panel/AbsencePanel';
import DayAbsences from '../components/absences/panel/DayAbsences';
import { DEFAULT_REQUEST_FILTERS } from '../constants/absences';
import useAbsences from '../hooks/useAbsences';
import { useAuth } from '../hooks/useAuth';
import {
  absencesToCsv, computeStats, downloadCsv, filterRequests, nextAbsence, overlaps, visibleOnCalendar,
} from '../utils/absences';
import { endOfMonth, formatDayLong, startOfMonth, todayISO, weekDays } from '../utils/calendar';
import { AbsencesSkeleton } from '../components/ui/LoadingSkeleton';
import useInitialSkeleton from '../hooks/useInitialSkeleton';
import usePermissions from '../hooks/usePermissions';

const DEFAULT_CALENDAR = { view: 'month', cursor: todayISO(), employee: 'all', type: 'all' };

const Absences = () => {
  const { can } = usePermissions();
  const canRequest = can('absences.request');
  const canCancel = can('absences.cancel');
  const canReview = can('absences.review');
  const canExport = can('absences.export');
  const loading = useInitialSkeleton();
  const { user: currentUser } = useAuth();
  const { absences, employees, addAbsence, updateAbsence, decide, removeAbsence } = useAbsences();
  const [calendar, setCalendar] = useState(DEFAULT_CALENDAR);
  const [filters, setFilters] = useState(DEFAULT_REQUEST_FILTERS);
  const [panel, setPanel] = useState(null); // { mode: 'create' | 'edit' | 'detail' | 'day', … }
  const [notice, setNotice] = useState(null);

  const today = todayISO();
  const stats = useMemo(() => computeStats(absences, employees.length, today), [absences, employees, today]);
  const upcoming = useMemo(() => nextAbsence(absences, today), [absences, today]);
  const requests = useMemo(() => filterRequests(absences, filters, today), [absences, filters, today]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(null), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  const notify = (message, tone = 'ok') => setNotice({ message, tone });
  const closePanel = useCallback(() => setPanel(null), []);
  const openCreate = (prefill) => {
    if (canRequest) setPanel({ mode: 'create', prefill: { employeeId: currentUser?.id, ...prefill } });
  };
  const openDetail = (id, extra) => setPanel({ mode: 'detail', id, ...extra });
  const selectRange = useCallback((startDate, endDate) => {
    if (canRequest) setPanel({ mode: 'create', prefill: { employeeId: currentUser?.id, startDate, endDate } });
  }, [canRequest, currentUser?.id]);

  if (loading) return <AbsencesSkeleton />;

  // ── Actions ──
  const handleCreate = async (values) => {
    if (!canRequest) return;
    try {
      const created = await addAbsence(values);
      setCalendar((c) => ({ ...c, cursor: values.startDate }));
      notify(`Demande #${created.id} soumise.`);
      openDetail(created.id);
    } catch (err) {
      notify(err.message || 'Erreur lors de la création', 'danger');
    }
  };

  const handleEdit = async (id, values) => {
    if (!canRequest) return;
    try {
      await updateAbsence(id, values);
      notify(`Demande #${id} modifiée.`);
      openDetail(id);
    } catch (err) {
      notify(err.message || 'Erreur lors de la modification', 'danger');
    }
  };

  const handleApprove = async (id) => {
    if (!canReview) return;
    try {
      await decide(id, 'approved');
      notify(`Demande #${id} approuvée.`);
    } catch (err) {
      notify(err.message || "Erreur lors de l'approbation", 'danger');
    }
  };

  const handleReject = async (id, note = '') => {
    if (!canReview) return;
    try {
      await decide(id, 'rejected', note);
      notify(`Demande #${id} refusée.`);
    } catch (err) {
      notify(err.message || 'Erreur lors du refus', 'danger');
    }
  };

  const handleDelete = async (id) => {
    if (!canCancel) return;
    try {
      await removeAbsence(id);
      closePanel();
      notify(`Demande #${id} supprimée.`);
    } catch (err) {
      notify(err.message || 'Erreur lors de la suppression', 'danger');
    }
  };

  const showInCalendar = (date) => {
    setCalendar((c) => ({ ...c, cursor: date }));
    closePanel();
  };

  // ── Export CSV ──
  const handleExport = (kind, range) => {
    if (!canExport) return;
    let rows = absences;
    if (kind === 'filtered') rows = requests;
    if (kind === 'range') rows = absences.filter((a) => overlaps(a, range.from, range.to));
    if (kind === 'calendar') {
      const [start, end] = calendar.view === 'week'
        ? [weekDays(calendar.cursor)[0], weekDays(calendar.cursor)[6]]
        : [startOfMonth(calendar.cursor), endOfMonth(calendar.cursor)];
      rows = visibleOnCalendar(absences, calendar).filter((a) => overlaps(a, start, end));
    }
    if (rows.length === 0) {
      notify('Aucune absence à exporter.', 'danger');
      return;
    }
    downloadCsv(`absences-${today}.csv`, absencesToCsv(rows));
    notify(`${rows.length} absence${rows.length > 1 ? 's' : ''} exportée${rows.length > 1 ? 's' : ''}.`);
  };

  // ── Contenu du panneau ──
  const target = panel?.id ? absences.find((a) => String(a.id) === String(panel.id)) : null;
  let panelTitle = '';
  let panelBody = null;

  if (panel?.mode === 'create') {
    panelTitle = 'Déclarer une absence';
    panelBody = (
      <AbsenceForm key={`create-${panel.prefill?.startDate}-${panel.prefill?.endDate}`} prefill={panel.prefill}
        absences={absences} employees={employees} submitLabel="Soumettre la demande" onSubmit={handleCreate} onCancel={closePanel} />
    );
  } else if (panel?.mode === 'edit' && target) {
    panelTitle = `Modifier #${target.id}`;
    panelBody = (
      <AbsenceForm key={`edit-${target.id}`} initial={target} absences={absences} employees={employees} submitLabel="Enregistrer"
        onSubmit={(values) => handleEdit(target.id, values)} onCancel={() => openDetail(target.id)} />
    );
  } else if (panel?.mode === 'detail' && target) {
    panelTitle = "Détail de l'absence";
    panelBody = (
      <AbsenceDetail key={`${target.id}-${target.status}-${panel.rejecting ? 'r' : ''}`} absence={target}
        startRejecting={Boolean(panel.rejecting)}
        onApprove={canReview ? handleApprove : undefined}
        onReject={canReview ? handleReject : undefined}
        onEdit={canRequest ? (id) => setPanel({ mode: 'edit', id }) : undefined}
        onDelete={canCancel ? handleDelete : undefined}
        onShowInCalendar={showInCalendar} />
    );
  } else if (panel?.mode === 'day') {
    panelTitle = formatDayLong(panel.date);
    const dayAbsences = visibleOnCalendar(absences, calendar).filter((a) => overlaps(a, panel.date, panel.date));
    panelBody = (
      <DayAbsences absences={dayAbsences} onOpen={(id) => openDetail(id)}
        onCreate={canRequest ? () => openCreate({ startDate: panel.date, endDate: panel.date }) : undefined} />
    );
  }

  return (
    <div className="page-content-enter space-y-5">
      <div className={`grid items-start gap-5 ${panelBody ? 'lg:grid-cols-[minmax(0,1fr)_22rem]' : ''}`}>
        <div className="min-w-0 space-y-5">
          <AbsencesHeader
            onCreate={canRequest ? () => openCreate() : undefined}
            onExport={canExport ? handleExport : undefined}
          />
          <AbsenceStats stats={stats} />

          <div className={`grid items-start gap-5 ${panelBody ? '' : 'lg:grid-cols-[minmax(0,1fr)_15rem]'}`}>
            <AbsenceCalendar
              absences={absences}
              employees={employees}
              state={calendar}
              onState={(patch) => setCalendar((c) => ({ ...c, ...patch }))}
              onSelectRange={selectRange}
              onOpenAbsence={(id) => openDetail(id)}
              onOpenDay={(date) => setPanel({ mode: 'day', date })}
            />
            {!panelBody && <NextAbsenceCard absence={upcoming} onOpen={(id) => openDetail(id)} />}
          </div>

          <div>
            <AbsenceRequests
              rows={requests}
              filters={filters}
              employees={employees}
              onFilter={(key, value) => setFilters((f) => ({ ...f, [key]: value }))}
              onReset={() => setFilters(DEFAULT_REQUEST_FILTERS)}
              onExport={canExport ? handleExport : undefined}
              onOpen={(id) => openDetail(id)}
              onApprove={canReview ? handleApprove : undefined}
              onReject={canReview ? (id) => openDetail(id, { rejecting: true }) : undefined}
            />
          </div>
        </div>

        {panelBody && <AbsencePanel title={panelTitle} onClose={closePanel}>{panelBody}</AbsencePanel>}
      </div>

      <AbsenceToast notice={notice} />
    </div>
  );
};

export default Absences;
