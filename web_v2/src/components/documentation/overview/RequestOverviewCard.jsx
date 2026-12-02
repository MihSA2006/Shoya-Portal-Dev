import OverviewCard from './OverviewCard';

const Stat = ({ label, value }) => (
  <div className="px-3 first:pl-0 last:pr-0 [&:not(:first-child)]:border-l [&:not(:first-child)]:border-[var(--border)]">
    <p className="text-[11px] text-[var(--text-muted)]">{label}</p>
    <p className="my-1 font-display text-base font-semibold sm:text-lg">{value}</p>
  </div>
);

const RequestOverviewCard = ({ requests }) => (
  <OverviewCard title="Aperçu des requêtes" titleClassName="text-base">
    {!requests ? (
      <p className="py-10 text-center text-sm text-[var(--text-muted)]">Aucune donnée de trafic pour ce projet.</p>
    ) : (
      <div className="flex">
        <Stat
          label="Requêtes totales"
          value={requests.total == null ? '—' : Number(requests.total).toLocaleString('fr-FR')}
        />
        <Stat label="Taux de succès" value={requests.successRate == null ? '—' : `${requests.successRate}%`} />
        <Stat label="Temps de réponse moyen" value={requests.avgMs == null ? '—' : `${requests.avgMs} ms`} />
      </div>
    )}
  </OverviewCard>
);

export default RequestOverviewCard;
