import { Users } from 'lucide-react';
import DashCard from './DashCard';

const STATUS_LABELS = {
  IN_DEV: 'En développement',
  IN_TEST: 'En test',
  MERGED: 'Fusionnée',
};

export default function TeamOverviewCard({ people, scope }) {
  const active = people.filter((person) => person.tasks.length > 0);

  return (
    <DashCard title="Équipe et tâches actives" icon={Users} scope={scope}>
      {active.length === 0 ? (
        <p className="py-8 text-center text-sm text-[var(--text-muted)]">Aucune tâche active pour ce projet.</p>
      ) : (
        <ul className="-mx-2 divide-y divide-[var(--border)]">
          {active.map((person) => (
            <li key={person.id} className="px-2 py-3">
              <div className="flex items-center justify-between gap-3">
                <p className="truncate text-sm font-medium text-[var(--text)]">{person.name}</p>
                <span className="shrink-0 text-xs text-[var(--text-muted)]">
                  {person.tasks.length} tâche{person.tasks.length > 1 ? 's' : ''}
                </span>
              </div>
              <ul className="mt-2 space-y-1">
                {person.tasks.slice(0, 3).map((task) => (
                  <li key={task.code} className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate text-[var(--text-soft)]">{task.code} · {task.title}</span>
                    <span className="shrink-0 text-[var(--text-muted)]">{STATUS_LABELS[task.status] ?? task.status}</span>
                  </li>
                ))}
                {person.tasks.length > 3 && (
                  <li className="text-xs text-[var(--text-muted)]">+ {person.tasks.length - 3} autre(s)</li>
                )}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </DashCard>
  );
}
