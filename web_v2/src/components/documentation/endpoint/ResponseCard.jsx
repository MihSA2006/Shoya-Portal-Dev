import { useState } from 'react';
import { Info } from 'lucide-react';
import CodeBlock from '../../ui/CodeBlock';
import OverviewCard from '../overview/OverviewCard';
import SchemaTree from './SchemaTree';

const ResponseCard = ({ response, notes }) => {
  const [view, setView] = useState(response.example != null ? 'json' : 'schema');
  const hasFields = response.fields?.length > 0;
  const hasExample = response.example != null;
  const example = typeof response.example === 'string'
    ? response.example
    : JSON.stringify(response.example, null, 2);

  return (
    <OverviewCard
      title="Réponse"
      action={
        <div className="flex items-center gap-2">
          <span className="border border-[var(--border-strong)] bg-[var(--surface-2)] px-2.5 py-1 text-xs text-[var(--text-soft)]">
            {response.status ? `${response.status} · application/json` : 'application/json'}
          </span>
          <div role="tablist" aria-label="Vue de la réponse" className="inline-flex gap-1 border border-[var(--border)] bg-[var(--bg-elevated)] p-1">
            {['json', 'schema'].map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={view === tab}
                onClick={() => setView(tab)}
                className={`h-7 px-2 text-xs font-medium transition-colors ${
                  view === tab
                    ? 'bg-[var(--accent-tint)] text-[var(--accent)]'
                    : 'text-[var(--text-soft)] hover:text-[var(--text)]'
                }`}
              >
                {tab === 'json' ? 'JSON' : 'Schéma'}
              </button>
            ))}
          </div>
        </div>
      }
    >
      {view === 'json' ? (
        hasExample ? (
          <CodeBlock code={example} />
        ) : (
          <p className="border border-dashed border-[var(--border-strong)] py-8 text-center text-sm text-[var(--text-muted)]">
            {response.status === 204 ? 'Aucun contenu retourné (204).' : 'Aucun exemple JSON documenté.'}
          </p>
        )
      ) : hasFields ? (
        <div>
          <p className="mb-2 text-sm font-medium text-[var(--text)]">Schéma de réponse</p>
          <SchemaTree fields={response.fields} />
        </div>
      ) : (
        <p className="border border-dashed border-[var(--border-strong)] py-8 text-center text-sm text-[var(--text-muted)]">
          Aucun schéma de réponse documenté.
        </p>
      )}

      {notes.length > 0 && (
        <div className="mt-4">
          <h3 className="mb-2 flex items-center gap-2 text-sm font-medium text-[var(--accent)]">
            <Info size={16} /> Notes
          </h3>
          <ul className="list-disc space-y-1 pl-9 text-xs text-[var(--text-soft)]">
            {notes.map((n) => <li key={n}>{n}</li>)}
          </ul>
        </div>
      )}
    </OverviewCard>
  );
};

export default ResponseCard;
