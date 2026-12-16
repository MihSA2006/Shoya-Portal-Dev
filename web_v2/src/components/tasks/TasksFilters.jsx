import { Box, Calendar, CalendarPlus, CirclePlus, CircleDot, RotateCcw, User } from 'lucide-react';
import {
  TASK_STATUSES as DEFAULT_STATUSES,
} from '../../constants/tasks';
import Dropdown from '../ui/Dropdown';

const FilterSelect = ({ label, icon: Icon, value, onChange, options, allLabel }) => (
  <div className="block min-w-[10rem] flex-1">
    <span className="mb-1.5 block text-sm text-[var(--text-soft)]">{label}</span>
    <Dropdown
      value={String(value)}
      onChange={onChange}
      options={[
        { value: 'all', label: allLabel },
        ...options.map((opt) => ({
          value: String(opt.id),
          label: opt.name || opt.label || (opt.number ? `Cycle ${opt.number}` : String(opt.id)),
        })),
      ]}
      ariaLabel={label}
      icon={Icon}
    />
  </div>
);

const TasksFilters = ({
  filters,
  onChange,
  onReset,
  onCreate,
  onCreateCycle,
  projects = [],
  users = [],
  cycles = [],
  statuses = [],
}) => {
  const projectOptions = projects;
  const userOptions = users.map((u) => ({ id: u.id, label: u.name || u.label }));
  const cycleOptions = cycles.map((c) => ({ id: c.id, label: c.label || (c.number != null ? `Cycle ${c.number}` : String(c.id)) }));
  const statusOptions = statuses.length > 0 ? statuses : DEFAULT_STATUSES;

  return (
    <div className="cut-frame flex flex-wrap items-end gap-4 p-4 [--frame-bg:var(--bg-elevated)]">
      <FilterSelect
        label="Projet"
        icon={Box}
        value={filters.project}
        options={projectOptions}
        allLabel="Tous les projets"
        onChange={(v) => onChange('project', v)}
      />
      <FilterSelect
        label="Assigné"
        icon={User}
        value={filters.assignee}
        options={userOptions}
        allLabel="Tous les assignés"
        onChange={(v) => onChange('assignee', v)}
      />
      <FilterSelect
        label="Statut"
        icon={CircleDot}
        value={filters.status}
        options={statusOptions}
        allLabel="Tous les statuts"
        onChange={(v) => onChange('status', v)}
      />
      <FilterSelect
        label="Cycle"
        icon={Calendar}
        value={filters.cycle}
        options={cycleOptions}
        allLabel="Tous les cycles"
        onChange={(v) => onChange('cycle', v)}
      />

      <div className="flex items-center gap-2">
        {onCreate && (
          <button className="btn btn-outline" type="button" onClick={onCreate}>
            <CirclePlus size={18} />
            Créer une tâche
          </button>
        )}
        {onCreateCycle && (
          <button className="btn btn-outline" type="button" onClick={onCreateCycle}>
            <CalendarPlus size={18} />
            Créer un cycle
          </button>
        )}
        <button
          className="icon-btn border border-[var(--border)]"
          type="button"
          onClick={onReset}
          aria-label="Réinitialiser les filtres"
          title="Réinitialiser les filtres"
        >
          <RotateCcw size={17} />
        </button>
      </div>
    </div>
  );
};

export default TasksFilters;
