import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

const SchemaFields = ({ fields }) => (
  <ul className="ml-2 mt-2 space-y-2.5 border-l border-[var(--border-strong)] pl-0">
    {fields.map((field) => (
      <li key={field.name} className="pl-0">
        <div className="flex items-center gap-3">
          <span aria-hidden="true" className="h-px w-3 shrink-0 bg-[var(--border-strong)]" />
          <span className="font-medium text-[var(--text)]">{field.name}</span>
          <span className="text-xs text-[var(--text-muted)]">{field.type}</span>
          {field.required && <span className="text-xs text-[var(--text-muted)]">(requis)</span>}
          {field.description && (
            <span className="min-w-0 truncate text-xs text-[var(--text-muted)]" title={field.description}>— {field.description}</span>
          )}
        </div>
        {field.children?.length > 0 && <SchemaFields fields={field.children} />}
      </li>
    ))}
  </ul>
);

/** Arbre du schéma de corps de requête. */
const SchemaTree = ({ fields }) => {
  const [open, setOpen] = useState(true);

  return (
    <div className="border border-[var(--border)] bg-[var(--bg-elevated)] p-4 text-sm">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex items-center gap-1.5 text-[var(--text)]">
        {open ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
        object <span className="text-[var(--text-muted)]">{`{${fields.length}}`}</span>
      </button>
      {open && <SchemaFields fields={fields} />}
    </div>
  );
};

export default SchemaTree;
