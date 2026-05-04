export interface AuthResponse {
  token: string;
  email: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface TaskResponse {
  id: number;
  title: string;
  description: string | null;
  dueDate: string | null;
  isComplete: boolean;
  createdAt: string;
  updatedAt: string;
  tags: string[];
}

export interface CreateTaskRequest {
  title: string;
  description: string | null;
  dueDate: string | null;
  tags: string[];
}

export type UpdateTaskRequest = CreateTaskRequest;

export interface PagedResponse<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export type TaskStatusFilter =
  | 'All'
  | 'Uncomplete'
  | 'Complete'
  | 'Overdue'
  | 'Upcoming';

export type TaskSortBy = 'Title' | 'DueDate' | 'CreatedAt';
export type SortDirection = 'Asc' | 'Desc';

export interface TaskQueryParams {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: TaskStatusFilter;
  tags?: string[];
  sortBy?: TaskSortBy;
  sortDir?: SortDirection;
}

export interface TagResponse {
  id: number;
  name: string;
}

export interface TagQueryParams {
  page?: number;
  pageSize?: number;
  search?: string;
}

export interface ApiError {
  message: string;
  errors?: Record<string, string[]> | null;
}
