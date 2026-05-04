import { useCallback, useEffect, useState } from 'react';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import { useAuthState, useLogout } from '../features/auth/AuthContext';
import { TaskFilters, FiltersFormValues } from '../features/tasks/TaskFilters';
import { TaskFormModal } from '../features/tasks/TaskFormModal';
import { TaskItem } from '../features/tasks/TaskItem';
import { TaskListSkeleton } from '../features/tasks/TaskListSkeleton';
import { useDebouncedValue } from '../features/tasks/utils/useDebouncedValue';
import { useTasks } from '../data/queries';
import type { TaskResponse } from '../api/types';

const PAGE_SIZE = 10;


const filtersDefaults: FiltersFormValues = {
  search: '',
  status: 'All',
  selectedTags: [],
  sortBy: 'CreatedAt',
  sortDir: 'Desc',
};

export function TasksPage() {
  const { email } = useAuthState();
  const logout = useLogout();

  const filtersForm = useForm<FiltersFormValues>({ defaultValues: filtersDefaults });
  const [search, status, selectedTags, sortBy, sortDir] = useWatch({
    control: filtersForm.control,
    name: ['search', 'status', 'selectedTags', 'sortBy', 'sortDir'],
  }) as [
    FiltersFormValues['search'],
    FiltersFormValues['status'],
    FiltersFormValues['selectedTags'],
    FiltersFormValues['sortBy'],
    FiltersFormValues['sortDir'],
  ];

  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<TaskResponse | null>(null);
  const [creating, setCreating] = useState(false);

  const debouncedSearch = useDebouncedValue(search, 300);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, status, selectedTags, sortBy, sortDir]);

  const { data: liveData, isLoading, isFetching, isError, error } = useTasks({
    page,
    pageSize: PAGE_SIZE,
    search: debouncedSearch || undefined,
    status,
    tags: selectedTags.length ? selectedTags : undefined,
    sortBy,
    sortDir,
  });

  const [data, setData] = useState(liveData);
  useEffect(() => {
    if (!isFetching && liveData) setData(liveData);
  }, [isFetching, liveData]);

  const openNew = useCallback(() => setCreating(true), []);
  const closeModal = useCallback(() => {
    setCreating(false);
    setEditing(null);
  }, []);
  const goPrev = useCallback(() => setPage((p) => Math.max(1, p - 1)), []);
  const goNext = useCallback(() => setPage((p) => p + 1), []);

  return (
    <div className="container">
      <div className="row between tasks-header">
        <h1>Tasks</h1>
        <div className="row">
          <span className="tasks-user-email">{email}</span>
          <button onClick={logout}>Sign out</button>
        </div>
      </div>

      <FormProvider {...filtersForm}>
        <TaskFilters />
      </FormProvider>

      <div className="row between tasks-toolbar">
        <button className="primary" onClick={openNew}>+ New task</button>
      </div>

      {(isLoading || (isFetching && data && data.items.length === 0)) && (
        <TaskListSkeleton />
      )}
      {isError && (
        <div className="card error" role="alert">
          Failed to load tasks: {error instanceof Error ? error.message : 'Unknown error'}
        </div>
      )}

      {data && data.items.length === 0 && !isFetching && (
        <div className="card empty">No tasks match your filters.</div>
      )}

      {data && data.items.length > 0 && (
        <>
          <div
            className={`task-list ${isFetching && !isLoading ? 'is-refetching' : ''}`}
            aria-busy={isFetching && !isLoading}
          >
            {data.items.map((t) => (
              <TaskItem key={t.id} task={t} onEdit={setEditing} />
            ))}
            {isFetching && !isLoading && (
              <div className="shimmer-overlay" aria-hidden="true" />
            )}
          </div>
          <div className="row between tasks-pagination">
            <span className="tasks-pagination-status">
              {data.totalItems} task{data.totalItems === 1 ? '' : 's'} · page {data.page} of {Math.max(1, data.totalPages)}
            </span>
            <div className="row">
              <button onClick={goPrev} disabled={page <= 1}>Previous</button>
              <button onClick={goNext} disabled={page >= data.totalPages}>Next</button>
            </div>
          </div>
        </>
      )}

      {(creating || editing) && (
        <TaskFormModal task={editing} onClose={closeModal} />
      )}
    </div>
  );
}
