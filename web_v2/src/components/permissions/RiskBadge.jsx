import { RISK_META } from '../../constants/permissions';

export default function RiskBadge({ risk }) {
  const meta = RISK_META[risk];
  if (!meta) return null;
  return (
    <span data-tone={meta.tone} className="tone-badge whitespace-nowrap px-2.5 py-1 text-xs font-medium">
      Risque {meta.label.toLowerCase()}
    </span>
  );
}
