import { useCallback, useEffect, useState, type MouseEvent } from 'react';
import { Controller, useForm, type FieldError } from 'react-hook-form';
import type { TaskResponse } from '../../api/types';
import { useCreateTask, useUpdateTask } from '../../data/queries';
import { TagInput } from './TagInput';
import { emptyErrors, parseSaveError, type FieldKey, type ParsedErrors } from './utils/validation';

interface Props {
  task: TaskResponse | null;
  onClose: () => void;
}

interface TaskFormValues {
  title: string;
  description: string;
  dueDate: string;
  tags: string[];
}

function toLocalInputValue(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const off = d.getTimezoneOffset();
  const local = new Date(d.getTime() - off * 60_000);
  return local.toISOString().slice(0, 16);
}

function defaultValues(task: TaskResponse | null): TaskFormValues {
  return {
    title: task?.title ?? '',
    description: task?.description ?? '',
    dueDate: toLocalInputValue(task?.dueDate ?? null),
    tags: task?.tags ?? [],
  };
}

function FieldErrorMessages({ messages, id }: { messages: string[]; id: string }) {
  if (messages.length === 0) return null;
  return (
    <ul id={id} className="error field-error-list">
      {messages.map((m, i) => (
        <li key={i}>{m}</li>
      ))}
    </ul>
  );
}

const FORM_KEYS: Exclude<FieldKey, 'other'>[] = ['title', 'description', 'dueDate', 'tags'];

export function TaskFormModal({ task, onClose }: Props) {
  const create = useCreateTask();
  const update = useUpdateTask();
  const submitting = create.isPending || update.isPending;

  const [serverErrors, setServerErrors] = useState<ParsedErrors>(() => emptyErrors());

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors: clientErrors },
  } = useForm<TaskFormValues>({
    defaultValues: defaultValues(task),
  });

  useEffect(() => {
    reset(defaultValues(task));
    setServerErrors(emptyErrors());
  }, [task, reset]);

  const onSubmit = useCallback(
    async (values: TaskFormValues) => {
      setServerErrors(emptyErrors());
      const payload = {
        title: values.title.trim(),
        description: values.description.trim() || null,
        dueDate: values.dueDate ? new Date(values.dueDate).toISOString() : null,
        tags: values.tags,
      };
      try {
        if (task) await update.mutateAsync({ id: task.id, req: payload });
        else await create.mutateAsync(payload);
        onClose();
      } catch (err) {
        setServerErrors(parseSaveError(err));
      }
    },
    [task, create, update, onClose]
  );

  const tryClose = useCallback(() => {
    if (!submitting) onClose();
  }, [submitting, onClose]);

  const onBackdropClick = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
      if (e.target === e.currentTarget) tryClose();
    },
    [tryClose]
  );

  useEffect(() => {
    function onKey(e: globalThis.KeyboardEvent) {
      if (e.key === 'Escape' && !submitting) onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [submitting, onClose]);

  function messagesFor(key: Exclude<FieldKey, 'other'>, clientError?: FieldError): string[] {
    const server = serverErrors.byField[key];
    const client = clientError?.message ? [clientError.message] : [];
    return [...client, ...server];
  }

  const fieldMessages = Object.fromEntries(
    FORM_KEYS.map((key) => [
      key,
      messagesFor(
        key,
        key === 'tags' ? undefined : (clientErrors[key as keyof TaskFormValues] as FieldError | undefined)
      ),
    ])
  ) as Record<Exclude<FieldKey, 'other'>, string[]>;

  const titleErrId = 'title-errors';
  const descErrId = 'desc-errors';
  const dueErrId = 'due-errors';
  const tagsErrId = 'tags-errors';

  return (
    <div
      className="modal-bg"
      role="dialog"
      aria-modal="true"
      aria-label={task ? 'Edit task' : 'Create task'}
      aria-busy={submitting}
      onClick={onBackdropClick}
    >
      <div className="modal">
        <h2>{task ? 'Edit task' : 'New task'}</h2>
        {serverErrors.banner && (
          <div role="alert" className="form-banner">
            {serverErrors.banner}
            {serverErrors.byField.other.length > 0 && (
              <ul className="form-banner-list">
                {serverErrors.byField.other.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            )}
          </div>
        )}
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="field">
            <label htmlFor="t-title">Title</label>
            <input
              id="t-title"
              maxLength={200}
              aria-invalid={fieldMessages.title.length > 0}
              aria-describedby={fieldMessages.title.length ? titleErrId : undefined}
              {...register('title', {
                required: 'Title is required.',
                maxLength: { value: 200, message: 'Title must be 200 characters or fewer.' },
              })}
            />
            <FieldErrorMessages id={titleErrId} messages={fieldMessages.title} />
          </div>
          <div className="field">
            <label htmlFor="t-desc">Description</label>
            <textarea
              id="t-desc"
              rows={4}
              maxLength={2000}
              aria-invalid={fieldMessages.description.length > 0}
              aria-describedby={fieldMessages.description.length ? descErrId : undefined}
              {...register('description', {
                maxLength: {
                  value: 2000,
                  message: 'Description must be 2000 characters or fewer.',
                },
              })}
            />
            <FieldErrorMessages id={descErrId} messages={fieldMessages.description} />
          </div>
          <div className="field">
            <label htmlFor="t-due">Due date</label>
            <input
              id="t-due"
              type="datetime-local"
              aria-invalid={fieldMessages.dueDate.length > 0}
              aria-describedby={fieldMessages.dueDate.length ? dueErrId : undefined}
              {...register('dueDate')}
            />
            <FieldErrorMessages id={dueErrId} messages={fieldMessages.dueDate} />
          </div>
          <div className="field">
            <label>Tags</label>
            <Controller
              control={control}
              name="tags"
              render={({ field }) => (
                <TagInput value={field.value} onChange={field.onChange} />
              )}
            />
            <FieldErrorMessages id={tagsErrId} messages={fieldMessages.tags} />
          </div>
          <div className="row modal-actions">
            <button type="button" onClick={tryClose} disabled={submitting}>Cancel</button>
            <button type="submit" className="primary" disabled={submitting}>
              {submitting ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
