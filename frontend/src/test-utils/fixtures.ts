import type { PagedResponse } from '../api/types';

export function emptyPage<T>(pageSize = 50): PagedResponse<T> {
  return { items: [], page: 1, pageSize, totalItems: 0, totalPages: 0 };
}

export function pageOf<T>(items: T[], pageSize = items.length || 1): PagedResponse<T> {
  return {
    items,
    page: 1,
    pageSize,
    totalItems: items.length,
    totalPages: items.length === 0 ? 0 : Math.ceil(items.length / pageSize),
  };
}
