import { useMemo, useState } from 'react';
import NewTaskModal from '../components/tasks/NewTaskModal';
import NewCycleModal from '../components/tasks/NewCycleModal';
import TaskBoard from '../components/tasks/TaskBoard';
import TasksFilters from '../components/tasks/TasksFilters';
import TasksHeader from '../components/tasks/TasksHeader';
import { TASK_STATUSES } from '../constants/tasks';
import { useTasksContext } from '../context/TasksContext';
import { useToast } from '../context/toastContext';
import { filterTasks } from '../utils/tasks';
import { TasksSkeleton } from '../components/ui/LoadingSkeleton';
import usePermissions from '../hooks/usePermissions';

const Tasks = () => {
  const { can } = usePermissions();
  const toast = useToast();
  const canCreateTask = can('tasks.create');
  const canUpdateTask = can('tasks.update');
  const canDeleteTask = can('tasks.delete');
  const canCreateCycle = can('cycles.create');

  const {
    tasks,
    projects,
    users,
    cycles,
    currentCycle,
    loading,
    error,
    addTask,
    addCycle,
    move,
    deleteTask,
    markRead,
  } = useTasksContext();

  const [filters, setFilters] = useState({
    project: 'all',
    assignee: 'all',
    status: 'all',
    cycle: 'all',
  });

  const [creating, setCreating] = useState(false);
  const [creatingCycle, setCreatingCycle] = useState(false);

  // Le cycle courant sert de valeur active par défaut si aucun cycle spécifique n'a été sélectionné
  const effectiveCycleId = filters.cycle === 'all' && currentCycle ? String(currentCycle.id) : filters.cycle;

  const activeFilters = useMemo(
    () => ({
      ...filters,
      cycle: effectiveCycleId,
    }),
    [filters, effectiveCycleId]
  );

  const resetFilters = () => {
    setFilters({
      project: 'all',
      assignee: 'all',
      status: 'all',
      cycle: currentCycle ? String(currentCycle.id) : 'all',
    });
  };

  const visibleTasks = useMemo(() => filterTasks(tasks, activeFilters), [tasks, activeFilters]);

  const columns = useMemo(
    () => (filters.status === 'all' ? TASK_STATUSES : TASK_STATUSES.filter((s) => s.id === filters.status)),
    [filters.status]
  );

  const activeCycle = useMemo(() => {
    if (effectiveCycleId === 'all') return currentCycle;
    return cycles.find((c) => String(c.id) === String(effectiveCycleId)) || currentCycle || null;
  }, [cycles, effectiveCycleId, currentCycle]);

  const handleMove = async (dragId, targetStatus, beforeId) => {
    if (!canUpdateTask) {
      toast.error('Vous ne disposez pas de la permission de modifier les tâches.');
      return;
    }
    try {
      await move(dragId, targetStatus, beforeId);
      toast.success('Statut mis à jour.');
    } catch (err) {
      toast.error(err?.message || 'Erreur lors du déplacement de la tâche.');
    }
  };

  const handleDelete = async (code) => {
    if (!canDeleteTask) {
      toast.error('Vous ne disposez pas de la permission de supprimer les tâches.');
      return;
    }
    try {
      await deleteTask(code);
      toast.success(`Tâche ${code} supprimée avec succès.`);
    } catch (err) {
      toast.error(err?.message || `Impossible de supprimer la tâche ${code}.`);
    }
  };

  const handleCreate = async (data) => {
    try {
      const created = await addTask(data);
      toast.success(`Tâche ${created.code || created.key} créée avec succès.`);
    } catch (err) {
      toast.error(err?.message || 'Erreur lors de la création de la tâche.');
      throw err;
    }
  };

  const handleCreateCycle = async (data) => {
    try {
      const cycle = await addCycle(data);
      setFilters((prev) => ({ ...prev, cycle: String(cycle.id) }));
      toast.success(`Cycle ${cycle.number} créé avec succès.`);
    } catch (err) {
      toast.error(err?.message || 'Erreur lors de la création du cycle.');
      throw err;
    }
  };

  if (loading && tasks.length === 0) return <TasksSkeleton />;

  // La nouvelle tâche hérite des filtres actifs pour rester visible après création.
  const defaults = {
    projectId: filters.project !== 'all' ? filters.project : projects[0]?.id,
    assigneeId: filters.assignee !== 'all' ? filters.assignee : users[0]?.id,
    cycleId: filters.cycle !== 'all' ? filters.cycle : currentCycle?.id || cycles[0]?.id,
  };

  return (
    <div className="page-content-enter space-y-5">
      <TasksHeader cycle={activeCycle} />
      {error && (
        <p role="alert" className="border border-[var(--danger)] px-4 py-3 text-sm text-[var(--danger)]">
          {error.message}
        </p>
      )}

      <TasksFilters
        filters={filters}
        onChange={(key, value) => setFilters((prev) => ({ ...prev, [key]: value }))}
        onReset={resetFilters}
        onCreate={canCreateTask ? () => setCreating(true) : undefined}
        onCreateCycle={canCreateCycle ? () => setCreatingCycle(true) : undefined}
        projects={projects}
        users={users}
        cycles={cycles}
        statuses={TASK_STATUSES}
      />

      <TaskBoard
        tasks={visibleTasks}
        statuses={columns}
        canMove={canUpdateTask}
        canDelete={canDeleteTask}
        onMove={handleMove}
        onDelete={handleDelete}
        onRead={markRead}
      />

      {creating && canCreateTask && (
        <NewTaskModal
          defaults={defaults}
          onClose={() => setCreating(false)}
          onCreate={handleCreate}
          projects={projects}
          users={users}
          cycles={cycles}
        />
      )}
      {creatingCycle && (
        <NewCycleModal
          onClose={() => setCreatingCycle(false)}
          onCreate={handleCreateCycle}
        />
      )}
    </div>
  );
};

export default Tasks;
