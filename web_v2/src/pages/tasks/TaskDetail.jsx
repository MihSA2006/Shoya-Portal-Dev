import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useRealtimeEvent } from '../../hooks/useRealtime';
import GithubSyncCard from '../../components/tasks/detail/GithubSyncCard';
import GithubActivityCard from '../../components/tasks/detail/GithubActivityCard';
import QuickActionsCard from '../../components/tasks/detail/QuickActionsCard';
import TaskDetailHeader from '../../components/tasks/detail/TaskDetailHeader';
import TaskDocsCard from '../../components/tasks/detail/TaskDocsCard';
import TaskInfoCard from '../../components/tasks/detail/TaskInfoCard';
import TaskTimeline from '../../components/tasks/detail/TaskTimeline';
import ConfirmModal from '../../components/ui/ConfirmModal';
import {
  STATUSES_BY_ID,
  TASKS_ROUTE,
} from '../../constants/tasks';
import { useTasksContext } from '../../context/TasksContext';
import { useToast } from '../../context/toastContext';
import { tasksApi } from '../../api';
import { normalizeTask } from '../../hooks/useTasks';

const BackLink = () => (
  <Link to={TASKS_ROUTE} className="inline-flex items-center gap-2 text-sm text-[var(--accent)] hover:underline">
    <ArrowLeft size={17} />
    Retour aux tâches
  </Link>
);

const toDraft = (task) => ({
  title: task.title,
  description: task.description,
  status: task.status,
  assigneeId: task.assigneeId,
  cycleId: task.cycleId,
  acceptanceCriteria: (task.acceptanceCriteria || []).map((c) => ({ ...c })),
});

const TaskDetail = () => {
  const { taskKey } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const {
    tasks,
    projects,
    users,
    cycles,
    updateTask,
    deleteTask,
    toggleStar,
  } = useTasksContext();

  const [apiTask, setApiTask] = useState(null);
  const [loadingApi, setLoadingApi] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteConfirmationOpen, setDeleteConfirmationOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Charger les données complètes de la tâche depuis l'API (avec les events et endpoints récents)
  const fetchFresh = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoadingApi(true);
    try {
      const fresh = await tasksApi.get(taskKey);
      if (fresh) {
        const normalized = normalizeTask(fresh, projects, users, cycles);
        setApiTask(normalized);
      }
    } catch (err) {
      console.warn(`Impossible de recharger la tâche ${taskKey} depuis l’API`, err);
    } finally {
      if (!silent) setLoadingApi(false);
    }
  }, [taskKey, projects, users, cycles]);

  useEffect(() => {
    fetchFresh();
  }, [fetchFresh]);

  useRealtimeEvent(
    ['task:updated', 'task:commented', 'github:event', 'endpoint:lifecycle', 'endpoint:updated'],
    (payload) => {
      const matchesCode = payload?.code && String(payload.code).toUpperCase() === String(taskKey).toUpperCase();
      const matchesTaskCode = payload?.taskCode && String(payload.taskCode).toUpperCase() === String(taskKey).toUpperCase();
      if (matchesCode || matchesTaskCode || !payload?.code) {
        fetchFresh({ silent: true });
      }
    },
    150,
  );

  // Source de vérité : les données API fraîches si disponibles, sinon le cache du contexte
  const contextTask = tasks.find((t) => t.code === taskKey || t.key === taskKey);
  const task = apiTask || contextTask;

  if (!task) {
    return (
      <div className="space-y-5">
        <BackLink />
        <div className="cut-frame px-5 py-12 text-center [--frame-bg:var(--surface)]">
          <p className="font-medium text-lg">
            {loadingApi ? 'Chargement de la tâche...' : 'Tâche introuvable'}
          </p>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            {loadingApi
              ? 'Récupération des détails depuis le serveur...'
              : 'Elle a peut-être été supprimée ou le code est incorrect.'}
          </p>
        </div>
      </div>
    );
  }

  // En édition, l'interface reflète le brouillon ; sinon la tâche enregistrée.
  const view = editing && draft ? draft : task;
  const endpoints = task.endpoints || [];

  const change = (key, value) => {
    if (editing) {
      setDraft((prev) => ({ ...prev, [key]: value }));
      if (key === 'title') setError('');
    } else if (key === 'acceptanceCriteria') {
      updateTask(task.code, { acceptanceCriteria: value })
        .then((updated) => setApiTask(updated))
        .catch((err) => toast.error(err?.message || 'Impossible d’enregistrer les sous-tâches.'));
    }
  };

  const startEdit = () => {
    setDraft(toDraft(task));
    setError('');
    setEditing(true);
  };

  const cancel = () => {
    setEditing(false);
    setDraft(null);
    setError('');
  };

  const save = async () => {
    const title = draft.title?.trim();
    if (!title) {
      setError('Le titre est obligatoire.');
      return;
    }
    setSaving(true);
    try {
      const cleanedDraft = {
        ...draft,
        title,
        description: draft.description ? draft.description.trim() : '',
        acceptanceCriteria: (draft.acceptanceCriteria || [])
          .map((c) => ({ ...c, text: c.text.trim() }))
          .filter((c) => c.text),
      };

      const updated = await updateTask(task.code, cleanedDraft);
      setApiTask(updated);
      toast.success('Tâche modifiée avec succès.');
      setEditing(false);
      setDraft(null);
      setError('');
    } catch (err) {
      console.error('Erreur sauvegarde tâche', err);
      setError(err?.message || 'Erreur lors de la mise à jour.');
      toast.error('Erreur lors de la sauvegarde.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    setDeleteConfirmationOpen(true);
  };

  const confirmDelete = async () => {
    if (deleting) return;
    const code = task.code || task.key;
    setDeleting(true);
    try {
      await deleteTask(code);
      toast.success(`Tâche ${code} supprimée avec succès.`);
      navigate(TASKS_ROUTE);
    } catch (err) {
      toast.error(err?.message || `Impossible de supprimer la tâche ${code}.`);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <BackLink />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_23rem]">
        <TaskDetailHeader
          task={task}
          project={task.project}
          status={STATUSES_BY_ID[view.status] || { label: view.status, tone: 'muted' }}
          editing={editing}
          draft={draft}
          error={error}
          saving={saving}
          onChange={change}
          onEdit={startEdit}
          onCancel={cancel}
          onSave={save}
          onDelete={handleDelete}
          onToggleStar={() => toggleStar(task.code)}
        />

        <GithubSyncCard github={task.github} />

        <div className="min-w-0 space-y-5">
          <TaskInfoCard
            task={task}
            view={view}
            editing={editing}
            endpoints={endpoints}
            assignee={task.assignee}
            createdBy={task.createdBy ? { label: task.createdBy, name: task.createdBy } : null}
            cycle={task.cycle}
            users={users}
            cycles={cycles}
            onChange={change}
          />
          <TaskTimeline events={task.timeline || []} />
        </div>

        <div className="space-y-5">
          <GithubActivityCard github={task.github} />
          <TaskDocsCard endpoints={endpoints} />
          <QuickActionsCard
            github={task.github}
            task={task}
            hasEndpoints={endpoints.length > 0}
            onDelete={handleDelete}
          />
        </div>
      </div>

      {deleteConfirmationOpen && (
        <ConfirmModal
          title={`Supprimer définitivement ${task.code || task.key} ?`}
          description="Cette action est irréversible."
          confirmLabel={deleting ? 'Suppression…' : 'Supprimer'}
          confirmDisabled={deleting}
          danger
          onConfirm={confirmDelete}
          onClose={() => {
            if (!deleting) setDeleteConfirmationOpen(false);
          }}
        />
      )}
    </div>
  );
};

export default TaskDetail;
