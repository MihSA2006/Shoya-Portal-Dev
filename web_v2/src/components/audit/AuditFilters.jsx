import Dropdown from '../ui/Dropdown';
import { ACTION_FILTER, RANGE_FILTER, RESULT_FILTER } from '../../constants/audit';
import { User, Layers } from 'lucide-react';

const withIcon = (options, icon) => options.map((o) => ({ ...o, icon }));

/**
 * Filtres du journal d'audit.
 *
 * Props :
 *  - filters       : { user, action, project, range, result }
 *  - onChange      : (patch) => void
 *  - userOptions   : [{ value, label }] issus de l'API (optionnel, fallback statique vide)
 *  - projectOptions: [{ value, label }] issus de l'API (optionnel)
 */
export default function AuditFilters({ filters, onChange, userOptions = [], projectOptions = [] }) {
  const userFilter = withIcon(
    [{ value: '', label: 'Tous les utilisateurs' }, ...userOptions],
    User,
  );

  const projectFilter = withIcon(
    [{ value: '', label: 'Tous les projets' }, ...projectOptions],
    Layers,
  );

  const FIELDS = [
    { key: 'user',    label: 'Utilisateur', options: userFilter    },
    { key: 'action',  label: 'Action',      options: ACTION_FILTER  },
    { key: 'project', label: 'Projet',      options: projectFilter  },
    { key: 'range',   label: 'Période',     options: RANGE_FILTER   },
    { key: 'result',  label: 'Résultat',    options: RESULT_FILTER  },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      {FIELDS.map((f) => (
        <div key={f.key}>
          <p className="mb-2 text-sm text-[var(--text-soft)]">{f.label}</p>
          <Dropdown
            value={filters[f.key]}
            onChange={(value) => onChange({ [f.key]: value })}
            options={f.options}
            ariaLabel={f.label}
          />
        </div>
      ))}
    </div>
  );
}

