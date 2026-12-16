import { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { createPortal } from 'react-dom';
import { groupByStatus } from '../../utils/tasks';
import ConfirmModal from '../ui/ConfirmModal';
import TaskColumn from './TaskColumn';

// Drag & drop natif HTML5 : réservé à l'admin avec corbeille de suppression.
const TaskBoard = ({ tasks, statuses, canMove = false, canDelete = false, onMove, onDelete, onRead }) => {
  const canDrag = canMove || canDelete;
  const [dragId, setDragId] = useState(null);
  const [overStatus, setOverStatus] = useState(null);
  const [isOverTrash, setIsOverTrash] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);

  const grouped = useMemo(() => groupByStatus(tasks, statuses), [tasks, statuses]);

  const reset = () => {
    setDragId(null);
    setOverStatus(null);
    setIsOverTrash(false);
  };

  const handleDrop = (statusId, beforeId) => {
    if (!canMove) {
      reset();
      return;
    }
    if (dragId) onMove(dragId, statusId, beforeId);
    reset();
  };

  const handleTrashDrop = (e) => {
    e.preventDefault();
    if (!canDelete || !dragId) return;
    const taskToDelete = tasks.find((t) => t.code === dragId || t.key === dragId || t.id === dragId);
    const code = taskToDelete ? (taskToDelete.code || taskToDelete.key) : dragId;

    setPendingDelete(code);
    reset();
  };

  return (
    <>
      <div className="space-y-4">
        <div className="flex items-start gap-4 overflow-x-auto pb-2">
          {statuses.map((status) => (
            <TaskColumn
              key={status.id}
              status={status}
              tasks={grouped[status.id] || []}
              dragId={dragId}
              canDrag={canDrag}
              canMove={canMove}
              isOver={dragId !== null && overStatus === status.id}
              onDragOver={setOverStatus}
              onDragLeave={() => setOverStatus(null)}
              onDrop={handleDrop}
              onDragStart={setDragId}
              onDragEnd={reset}
              onRead={onRead}
            />
          ))}
        </div>
      </div>

      {canDelete && dragId && createPortal(
        <div className="task-trash-dropzone">
          <button
            type="button"
            aria-label="Glisser ici pour supprimer la tâche"
            title="Relâchez pour supprimer"
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              setIsOverTrash(true);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) setIsOverTrash(false);
            }}
            onDrop={handleTrashDrop}
            className={`task-trash-button ${isOverTrash ? 'is-over' : ''}`}
          >
            <Trash2 size={24} strokeWidth={2.2} />
          </button>
        </div>,
        document.body
      )}

      {pendingDelete && (
        <ConfirmModal
          title={`Supprimer la tâche ${pendingDelete} ?`}
          description="Cette action est irréversible."
          confirmLabel="Supprimer"
          danger
          onConfirm={() => {
            const code = pendingDelete;
            setPendingDelete(null);
            onDelete?.(code);
          }}
          onClose={() => setPendingDelete(null)}
        />
      )}
    </>
  );
};

export default TaskBoard;
