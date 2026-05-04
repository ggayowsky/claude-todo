import type { TaskResponse } from '../../api/types';
import { useDeleteTask, useToggleComplete } from '../../data/queries';
import { TagBar } from './TagBar';

interface Props {
  task: TaskResponse;
  onEdit: (task: TaskResponse) => void;
}

function formatDate(iso: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleString();
}

export function TaskItem({ task, onEdit }: Props) {
  const toggle = useToggleComplete();
  const del = useDeleteTask();
  const busy = toggle.isPending || del.isPending;

  const overdue =
    !task.isComplete && task.dueDate && new Date(task.dueDate) < new Date();

  return (
    <div
      className={`task ${task.isComplete ? 'complete' : ''} ${busy ? 'is-busy' : ''}`}
      role="button"
      aria-label={`Open ${task.title}`}
      aria-busy={busy}
    >
      <div className="row between task-row">
        <div className="row task-leading">
          <input
            className="task-checkbox"
            type="checkbox"
            checked={task.isComplete}
            disabled={busy}
            onChange={(e) =>
              toggle.mutate({ id: task.id, isComplete: e.target.checked })
            }
            aria-label={`Mark ${task.title} ${task.isComplete ? 'incomplete' : 'complete'}`}
          />
          <span className="task-title" title={task.title}>
            {task.title}
          </span>
        </div>
        <div className="row">
          <button
            className="icon-btn"
            onClick={() => onEdit(task)}
            disabled={busy}
            aria-label={`Edit ${task.title}`}
            title="Edit"
          >
            <span aria-hidden="true">✎</span>
          </button>
          <button
            className="icon-btn danger"
            onClick={() => {
              if (confirm(`Delete "${task.title}"?`)) del.mutate(task.id);
            }}
            disabled={busy}
            aria-label={`Delete ${task.title}`}
            title="Delete"
          >
            <span aria-hidden="true">🗑</span>
          </button>
        </div>
      </div>
      {task.dueDate && (
        <div className="meta">
          <span className={overdue ? 'task-due-overdue' : undefined}>
            Due: {formatDate(task.dueDate)}
          </span>
        </div>
      )}
      {task.tags.length > 0 && (
        <div className="meta task-meta-tags">
          <TagBar tags={task.tags} />
        </div>
      )}
      {busy && <div className="shimmer-overlay" aria-hidden="true" />}
    </div>
  );
}
