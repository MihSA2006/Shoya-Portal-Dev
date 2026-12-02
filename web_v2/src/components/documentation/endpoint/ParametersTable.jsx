import OverviewCard from '../overview/OverviewCard';

const ParametersTable = ({ parameters }) => (
  <OverviewCard title="Paramètres">
    <div className="overflow-x-auto border border-[var(--border)]">
      <table className="w-full min-w-[520px] text-left text-sm">
        <thead>
          <tr className="bg-[var(--surface-2)] text-xs text-[var(--text-soft)]">
            <th className="px-4 py-2.5 font-medium">Nom</th>
            <th className="px-4 py-2.5 font-medium">Emplacement</th>
            <th className="px-4 py-2.5 font-medium">Type</th>
            <th className="px-4 py-2.5 text-right font-medium">Requis</th>
          </tr>
        </thead>
        <tbody>
          {parameters.map((parameter) => (
            <tr key={`${parameter.location}:${parameter.name}`} className="border-t border-[var(--border)]">
              <td className="px-4 py-3 text-[var(--text)]">
                <span>{parameter.name}</span>
                {parameter.description && <span className="mt-1 block text-xs text-[var(--text-muted)]">{parameter.description}</span>}
              </td>
              <td className="px-4 py-3 capitalize text-[var(--text-soft)]">{parameter.location}</td>
              <td className="px-4 py-3 text-[var(--text-soft)]">{parameter.type}</td>
              <td className="px-4 py-3 text-right text-[var(--text-soft)]">{parameter.required ? 'Requis' : 'Optionnel'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </OverviewCard>
);

export default ParametersTable;
