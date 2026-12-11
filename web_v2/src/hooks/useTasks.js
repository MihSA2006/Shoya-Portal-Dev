import { useCallback, useEffect, useState } from 'react';
import { tasksApi, projectsApi, usersApi } from '../api';
import { normalizeTaskStatus } from '../constants/tasks';
import { moveTask } from '../utils/tasks';
import { useRealtimeEvent } from './useRealtime';

const STORAGE_KEY_STARRED = 'shoya_starred_tasks';
const STORAGE_KEY_READ = 'shoya_read_tasks';

const getStoredSet = (key) => {
  try {
    const raw = localStorage.getItem(key);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
};

const saveStoredSet = (key, set) => {
  try {
    localStorage.setItem(key, JSON.stringify(Array.from(set)));
  } catch {
    /* ignore */
  }
};

const getStoredSubtasks = (code) => {
  try {
    const raw = localStorage.getItem(`shoya_subtasks_${code}`);
    if (raw) {
      const items = JSON.parse(raw);
      return Array.isArray(items) ? items : [];
    }
  } catch {
    /* ignore */
  }
  return [];
};

export const normalizeTask = (task, projectsList = [], usersList = [], cyclesList = []) => {
  const code = task.code || task.key || `TASK-${task.id}`;
  const status = normalizeTaskStatus(task.status);
  const starredSet = getStoredSet(STORAGE_KEY_STARRED);
  const readSet = getStoredSet(STORAGE_KEY_READ);

  const hasPr = Boolean(
    task.prNumber ||
    task.prUrl ||
    task.events?.some((e) => e.type?.startsWith('pull_request.'))
  );

  const subtasks = Array.isArray(task.acceptanceCriteria)
    ? task.acceptanceCriteria
    : getStoredSubtasks(code);

  const listedProject = projectsList.find((p) => String(p.id) === String(task.projectId)) || null;
  const projectObj = task.project || listedProject;
  const project = projectObj
    ? {
        id: projectObj.id,
        label: projectObj.name || projectObj.label,
        key: projectObj.key,
        name: projectObj.name || projectObj.label,
        githubRepo: projectObj.githubRepo || listedProject?.githubRepo,
      }
    : null;

  const assigneeObj = task.assignee || usersList.find((u) => String(u.id) === String(task.assigneeId)) || null;
  const assignee = assigneeObj
    ? { id: assigneeObj.id, label: assigneeObj.name || assigneeObj.label, name: assigneeObj.name, role: assigneeObj.role }
    : null;

  const cycleObj = task.cycle || cyclesList.find((c) => String(c.id) === String(task.cycleId)) || null;
  const cycle = cycleObj
    ? {
        id: cycleObj.id,
        number: cycleObj.number,
        label: cycleObj.label || (cycleObj.number != null ? `Cycle ${cycleObj.number}` : ''),
        startsAt: cycleObj.startDate || cycleObj.startsAt,
        endsAt: cycleObj.endDate || cycleObj.endsAt,
        duration: cycleObj.duration ?? null,
        goal: cycleObj.goal,
      }
    : null;

  const endpoints = (task.endpoints || []).map((e) => {
    const ep = e.endpoint || e;
    return {
      id: ep.id,
      method: ep.method,
      path: ep.path,
      title: ep.title,
      status: ep.status,
      docProgress: ep.completeness ?? null,
      completeness: ep.completeness ?? null,
    };
  });

  const createdAt = task.createdAt ? new Date(task.createdAt).getTime() : null;
  const updatedAt = task.updatedAt ? new Date(task.updatedAt).getTime() : createdAt;
  const lastActivityAt = task.lastActivity ? new Date(task.lastActivity).getTime() : updatedAt;

  const repo = project?.githubRepo;
  const prEvent = task.events?.find((event) => event.type?.startsWith('pull_request.'));
  const prNumber = task.prNumber || prEvent?.prNumber;

  const github = (repo && (task.branch || task.prNumber || task.prUrl || (task.events && task.events.length > 0)))
    ? {
        repo,
        branch: task.branch ?? null,
        pr: prNumber
          ? {
              number: prNumber,
              url: task.prUrl,
              state: status === 'DONE' ? 'closed' : status === 'MERGED' ? 'merged' : 'open',
            }
          : null,
        commits: task.events?.filter((e) => e.type === 'push')?.length ?? 0,
        lastActivityAt,
        syncedAt: lastActivityAt,
      }
    : null;

  const timeline = [
    ...(createdAt != null ? [{
      id: `${code}-created`,
      type: 'created',
      title: 'Tâche créée',
      detail: `${code} — ${task.title}`,
      by: task.creator?.name || task.createdBy || null,
      at: createdAt,
    }] : []),
    ...(task.events || []).map((e) => ({
      id: String(e.id || `${e.type}-${e.createdAt}`),
      type: e.type?.includes('push') ? 'commit' : e.type?.includes('pr') || e.type?.includes('pull_request') ? 'pr' : e.type?.includes('branch') ? 'branch' : 'updated',
      title: e.type?.includes('pr') ? `Pull request #${e.prNumber || ''}` : e.type?.includes('push') ? 'Commit push' : e.type,
      detail: e.branch ? `Branche ${e.branch}` : (e.repo || 'Activité GitHub'),
      by: e.actor || 'GitHub',
      at: new Date(e.createdAt).getTime(),
    })),
  ];

  return {
    ...task,
    id: task.id,
    code,
    key: code,
    title: task.title,
    description: task.description || '',
    status,
    projectId: task.projectId,
    assigneeId: task.assigneeId,
    cycleId: task.cycleId,
    project,
    assignee,
    cycle,
    endpoints,
    endpointIds: endpoints.map((e) => e.id),
    branch: task.branch,
    prNumber: task.prNumber,
    prUrl: task.prUrl,
    hasPr,
    acceptanceCriteria: subtasks.map((item, index) => ({
      ...item,
      id: item.id ?? `subtask-${index}`,
      text: item.text || '',
      description: item.description ?? null,
      done: Boolean(item.done),
      autoChecked: Boolean(item.autoChecked),
    })),
    createdAt,
    updatedAt,
    lastActivity: task.lastActivity,
    github,
    timeline,
    starred: starredSet.has(code),
    unread: !readSet.has(code),
  };
};

const useTasks = () => {
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [cycles, setCycles] = useState([]);
  const [currentCycle, setCurrentCycle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadAll = useCallback(async () => {
    try {
      const results = await Promise.allSettled([
          projectsApi.list(),
          usersApi.list(),
          tasksApi.cycles(),
          tasksApi.currentCycle(),
          tasksApi.list(),
        ]);
      const [fetchedProjects, fetchedUsers, fetchedCycles, fetchedCurrentCycle, fetchedTasks] = results;
      const failures = results.filter((result) => result.status === 'rejected');
      setError(failures.length ? new Error('Certaines données des tâches n’ont pas pu être chargées.') : null);

      const prjList = fetchedProjects.status === 'fulfilled' && Array.isArray(fetchedProjects.value) ? fetchedProjects.value : [];
      const usrList = fetchedUsers.status === 'fulfilled' && Array.isArray(fetchedUsers.value) ? fetchedUsers.value : [];
      const cycList = fetchedCycles.status === 'fulfilled' && Array.isArray(fetchedCycles.value) ? fetchedCycles.value : [];
      const curCycle = fetchedCurrentCycle.status === 'fulfilled' ? fetchedCurrentCycle.value : null;
      const tskList = fetchedTasks.status === 'fulfilled' && Array.isArray(fetchedTasks.value) ? fetchedTasks.value : [];

      setProjects(prjList);
      setUsers(usrList);
      setCycles(cycList);
      setCurrentCycle(curCycle);

      const normalized = await Promise.all(tskList.map(async (task) => {
        const normalizedTask = normalizeTask(task, prjList, usrList, cycList);
        if (task.acceptanceCriteria != null || normalizedTask.acceptanceCriteria.length === 0) return normalizedTask;

        try {
          const migrated = await tasksApi.updateSubtasks(normalizedTask.code, normalizedTask.acceptanceCriteria);
          return normalizeTask({ ...task, ...migrated }, prjList, usrList, cycList);
        } catch (migrationError) {
          console.warn(`Impossible de migrer les sous-tâches locales de ${normalizedTask.code}`, migrationError);
          return normalizedTask;
        }
      }));
      setTasks(normalized);
    } catch (err) {
      console.error('Erreur chargement des données de tâches', err);
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadAll().then(() => {
      if (!active) return;
    });
    return () => {
      active = false;
    };
  }, [loadAll]);

  useRealtimeEvent(
    ['task:created', 'task:updated', 'task:deleted', 'task:commented', 'cycle:created', 'github:event'],
    loadAll,
    250,
  );

  // Ajouter une tâche
  const addTask = useCallback(async (data) => {
    const payload = {
      projectId: Number(data.projectId),
      title: data.title.trim(),
      description: data.description?.trim() || null,
      cycleId: data.cycleId && data.cycleId !== 'nocycle' && data.cycleId !== 'all' ? Number(data.cycleId) : null,
      assigneeId: data.assigneeId && data.assigneeId !== 'unassigned' && data.assigneeId !== 'all' ? Number(data.assigneeId) : null,
    };

    const created = await tasksApi.create(payload);
    const normalized = normalizeTask(created, projects, users, cycles);
    setTasks((prev) => [normalized, ...prev]);
    return normalized;
  }, [projects, users, cycles]);

  const addCycle = useCallback(async (data) => {
    const created = await tasksApi.createCycle({
      startDate: data.startDate,
      endDate: data.endDate,
      goal: data.goal?.trim() || undefined,
    });
    setCycles((prev) => [created, ...prev].sort((a, b) => b.number - a.number));

    const now = Date.now();
    const startsAt = new Date(created.startDate).getTime();
    const endsAt = new Date(created.endDate).getTime();
    if (startsAt <= now && endsAt >= now) setCurrentCycle(created);

    return created;
  }, []);

  // Mettre à jour une tâche
  const updateTask = useCallback(async (idOrCode, patch) => {
    const task = tasks.find((t) => t.id === idOrCode || t.code === idOrCode || t.key === idOrCode);
    const code = task ? task.code : idOrCode;

    const payload = {};
    if (patch.title !== undefined) payload.title = patch.title;
    if (patch.description !== undefined) payload.description = patch.description;
    if (patch.status !== undefined) payload.status = normalizeTaskStatus(patch.status);
    if (patch.cycleId !== undefined) {
      payload.cycleId = patch.cycleId && patch.cycleId !== 'nocycle' && patch.cycleId !== 'all' ? Number(patch.cycleId) : null;
    }
    if (patch.assigneeId !== undefined) {
      payload.assigneeId = patch.assigneeId && patch.assigneeId !== 'unassigned' && patch.assigneeId !== 'all' ? Number(patch.assigneeId) : null;
    }
    const hasAcceptanceCriteria = patch.acceptanceCriteria !== undefined;

    let updatedFromApi = null;
    if (hasAcceptanceCriteria && Object.keys(payload).length === 0) {
      updatedFromApi = await tasksApi.updateSubtasks(code, patch.acceptanceCriteria);
    } else {
      if (hasAcceptanceCriteria) payload.acceptanceCriteria = patch.acceptanceCriteria;
      if (Object.keys(payload).length > 0) {
        updatedFromApi = await tasksApi.update(code, payload);
      }
    }

    const updatedTask = normalizeTask(
      { ...(task || {}), ...patch, ...(updatedFromApi || {}) },
      projects,
      users,
      cycles
    );
    setTasks((prev) => prev.map((t) => (
      t.code === code || t.id === idOrCode ? updatedTask : t
    )));
    return updatedTask;
  }, [tasks, projects, users, cycles]);

  // Déplacement / Drag & Drop
  const move = useCallback(async (idOrCode, status, beforeId = null) => {
    const task = tasks.find((t) => t.id === idOrCode || t.code === idOrCode || t.key === idOrCode);
    if (!task) return;
    const code = task.code;
    const targetStatus = normalizeTaskStatus(status);

    // Mise à jour optimiste
    setTasks((prev) => moveTask(prev, task.id, targetStatus, beforeId));

    try {
      await tasksApi.update(code, { status: targetStatus });
    } catch (err) {
      console.error(`Erreur mise à jour statut de ${code}`, err);
      // Recharger pour restaurer l'état
      loadAll();
      throw err;
    }
  }, [tasks, loadAll]);

  // Suppression d'une tâche
  const deleteTask = useCallback(async (idOrCode) => {
    const task = tasks.find((t) => t.id === idOrCode || t.code === idOrCode || t.key === idOrCode);
    const code = task ? task.code : idOrCode;

    await tasksApi.delete(code);
    localStorage.removeItem(`shoya_subtasks_${code}`);
    setTasks((prev) => prev.filter((t) => t.code !== code && t.id !== idOrCode));
  }, [tasks]);

  const markRead = useCallback((idOrCode) => {
    const task = tasks.find((t) => t.id === idOrCode || t.code === idOrCode || t.key === idOrCode);
    const code = task ? task.code : idOrCode;
    const readSet = getStoredSet(STORAGE_KEY_READ);
    readSet.add(code);
    saveStoredSet(STORAGE_KEY_READ, readSet);
    setTasks((prev) => prev.map((t) => (t.code === code ? { ...t, unread: false } : t)));
  }, [tasks]);

  const toggleStar = useCallback((idOrCode) => {
    const task = tasks.find((t) => t.id === idOrCode || t.code === idOrCode || t.key === idOrCode);
    const code = task ? task.code : idOrCode;
    const starredSet = getStoredSet(STORAGE_KEY_STARRED);
    const willStar = !starredSet.has(code);
    if (willStar) starredSet.add(code);
    else starredSet.delete(code);
    saveStoredSet(STORAGE_KEY_STARRED, starredSet);
    setTasks((prev) => prev.map((t) => (t.code === code ? { ...t, starred: willStar } : t)));
  }, [tasks]);

  const setSubtasks = useCallback((code, items) => updateTask(code, { acceptanceCriteria: items }), [updateTask]);

  const linkEndpoint = useCallback((taskId, endpoint) => {
    setTasks((prev) =>
      prev.map((task) => {
        const linkedEndpoints = task.linkedEndpoints ?? [];
        if (task.id !== taskId || linkedEndpoints.some((item) => item.id === endpoint.id && item.path === endpoint.path)) return task;
        return {
          ...task,
          endpointIds: task.endpointIds.includes(endpoint.id) ? task.endpointIds : [...task.endpointIds, endpoint.id],
          linkedEndpoints: [...linkedEndpoints, endpoint],
        };
      })
    );
  }, []);

  return {
    tasks,
    projects,
    users,
    cycles,
    currentCycle,
    loading,
    error,
    refreshTasks: loadAll,
    addTask,
    addCycle,
    updateTask,
    move,
    deleteTask,
    markRead,
    toggleStar,
    setSubtasks,
    linkEndpoint,
  };
};

export default useTasks;
