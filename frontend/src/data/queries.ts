import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import type {
  CreateTaskRequest,
  PagedResponse,
  TagQueryParams,
  TaskQueryParams,
  TaskResponse,
  UpdateTaskRequest,
} from '../api/types';

export const taskKeys = {
  all: ['tasks'] as const,
  list: (params: TaskQueryParams) => ['tasks', 'list', params] as const,
};

export const tagKeys = {
  all: ['tags'] as const,
  list: (params: TagQueryParams) => ['tags', 'list', params] as const,
};

export function useTasks(params: TaskQueryParams) {
  return useQuery({
    queryKey: taskKeys.list(params),
    queryFn: () => api.listTasks(params),
    placeholderData: keepPreviousData,
  });
}

export function useTags(params: TagQueryParams = {}) {
  return useQuery({
    queryKey: tagKeys.list(params),
    queryFn: () => api.listTags(params),
  });
}

export function useCreateTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (req: CreateTaskRequest) => api.createTask(req),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: taskKeys.all });
      qc.invalidateQueries({ queryKey: tagKeys.all });
    },
  });
}

export function useUpdateTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, req }: { id: number; req: UpdateTaskRequest }) =>
      api.updateTask(id, req),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: taskKeys.all });
      qc.invalidateQueries({ queryKey: tagKeys.all });
    },
  });
}

export function useToggleComplete() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isComplete }: { id: number; isComplete: boolean }) =>
      api.toggleComplete(id, isComplete),
    onSuccess: (updated) => {
      qc.setQueriesData<PagedResponse<TaskResponse>>(
        { queryKey: taskKeys.all },
        (old) =>
          old
            ? {
                ...old,
                items: old.items.map((t) => (t.id === updated.id ? updated : t)),
              }
            : old
      );
    },
  });
}

export function useDeleteTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.deleteTask(id),
    onSuccess: (_data, id) => {
      qc.setQueriesData<PagedResponse<TaskResponse>>(
        { queryKey: taskKeys.all },
        (old) => {
          if (!old) return old;
          const items = old.items.filter((t) => t.id !== id);
          if (items.length === old.items.length) return old;
          const totalItems = Math.max(0, old.totalItems - 1);
          const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / old.pageSize);
          return { ...old, items, totalItems, totalPages };
        }
      );
    },
  });
}
