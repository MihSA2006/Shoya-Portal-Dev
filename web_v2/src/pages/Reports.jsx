import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, RefreshCw } from 'lucide-react';
import reportsApi from '../api/reports.api';
import { useAuth } from '../context/authContext';
import { useRealtimeEvent } from '../hooks/useRealtime';
import ReportsHeader from '../components/reports/ReportsHeader';
import ReportsFilters from '../components/reports/ReportsFilters';
import ReportsHistoryList from '../components/reports/ReportsHistoryList';
import ReportDetails from '../components/reports/ReportDetails';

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
    <div className="page-content-enter flex flex-col gap-4 lg:h-[calc(100vh-6rem)] lg:overflow-hidden">
      <ReportsHeader
        isAdmin={isAdmin}
        sendEmailOnTrigger={sendEmailOnTrigger}
        onToggleSendEmail={setSendEmailOnTrigger}
        onTrigger={handleTrigger}
        triggering={triggering}
      />

      <ReportsFilters
        week={week}
        onWeekChange={setWeek}
        type={type}
        onTypeChange={setType}
        cycleNumber={cycleNumber}
        onCycleChange={setCycleNumber}
        year={year}
        onYearChange={setYear}
        search={search}
        onSearchChange={setSearch}
        filterOptions={filterOptions}
        onReset={resetFilters}
      />

      {error && (
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 border border-[var(--danger)] px-4 py-3 text-sm text-[var(--danger)]" role="alert">
          <span>{error}</span>
          <button type="button" onClick={fetchReports} className="inline-flex items-center gap-2 hover:underline">
            <RefreshCw size={15} /> Réessayer
          </button>
        </div>
      )}

      {notice && (
        <div className="shrink-0 flex items-center gap-2 border border-emerald-500/50 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 size={16} className="shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {loading ? (
        <section className="cut-open flex-1 p-8 text-center text-sm text-[var(--text-muted)] [--frame-bg:var(--surface)]">
          Chargement des rapports…
        </section>
      ) : !items.length ? (
        <section className="cut-open flex-1 p-10 text-center [--frame-bg:var(--surface)]">
          <p className="font-display text-lg font-medium text-[var(--text)]">Aucun rapport trouvé</p>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            {isAdmin
              ? 'Cliquez sur « Déclencher le rapport » pour générer le premier rapport hebdomadaire.'
              : 'Aucun rapport ne correspond aux filtres sélectionnés.'}
          </p>
        </section>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-5 lg:grid-cols-12">
          <ReportsHistoryList
            items={items}
            selectedId={selectedReport?.id}
            onSelect={setSelectedId}
          />
          <ReportDetails
            report={selectedReport}
            isAdmin={isAdmin}
            sendingEmail={sendingEmail}
            onResendEmail={handleResendEmail}
          />
        </div>
      )}
    </div>
  );
}
