import { compile } from 'path-to-regexp';
import type {
  ApiError,
  AuthResponse,
  CreateTaskRequest,
  LoginRequest,
  PagedResponse,
  RegisterRequest,
  TagQueryParams,
  TagResponse,
  TaskQueryParams,
  TaskResponse,
  UpdateTaskRequest,
} from './types';

export const apiBaseUrl =
  (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:5080';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface Endpoint<TPath, TQuery, TBody, TResponse> {
  method: HttpMethod;
  path: string;
  /** Type marker — never read at runtime. */
  pathParams: TPath;
  /** Type marker — never read at runtime. */
  query: TQuery;
  /** Type marker — never read at runtime. */
  body: TBody;
  /** Type marker — never read at runtime. */
  response: TResponse;
}

function defineEndpoint<TPath = void, TQuery = void, TBody = void, TResponse = void>(spec: {
  method: HttpMethod;
  path: string;
}): Endpoint<TPath, TQuery, TBody, TResponse> {
  return {
    method: spec.method,
    path: spec.path,
    pathParams: undefined as unknown as TPath,
    query: undefined as unknown as TQuery,
    body: undefined as unknown as TBody,
    response: undefined as unknown as TResponse,
  };
}

export const endpoints = {
  register: defineEndpoint<void, void, RegisterRequest, AuthResponse>({
    method: 'POST',
    path: '/api/auth/register',
  }),
  login: defineEndpoint<void, void, LoginRequest, AuthResponse>({
    method: 'POST',
    path: '/api/auth/login',
  }),
  listTasks: defineEndpoint<void, TaskQueryParams, void, PagedResponse<TaskResponse>>({
    method: 'GET',
    path: '/api/tasks',
  }),
  getTask: defineEndpoint<{ id: number }, void, void, TaskResponse>({
    method: 'GET',
    path: '/api/tasks/:id',
  }),
  createTask: defineEndpoint<void, void, CreateTaskRequest, TaskResponse>({
    method: 'POST',
    path: '/api/tasks',
  }),
  updateTask: defineEndpoint<{ id: number }, void, UpdateTaskRequest, TaskResponse>({
    method: 'PUT',
    path: '/api/tasks/:id',
  }),
  toggleComplete: defineEndpoint<
    { id: number },
    void,
    { isComplete: boolean },
    TaskResponse
  >({
    method: 'PATCH',
    path: '/api/tasks/:id/complete',
  }),
  deleteTask: defineEndpoint<{ id: number }, void, void, void>({
    method: 'DELETE',
    path: '/api/tasks/:id',
  }),
  listTags: defineEndpoint<void, TagQueryParams, void, PagedResponse<TagResponse>>({
    method: 'GET',
    path: '/api/tags',
  }),
} as const;

export type EndpointName = keyof typeof endpoints;

let authToken: string | null = null;

export function getToken(): string | null {
  return authToken;
}

export function setToken(token: string | null) {
  authToken = token;
}

export class HttpError extends Error {
  status: number;
  details?: ApiError;
  constructor(message: string, status: number, details?: ApiError) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

function serializeQuery(obj: Record<string, unknown>): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(obj)) {
    if (value === undefined || value === null || value === '') continue;
    if (Array.isArray(value)) {
      if (value.length === 0) continue;
      for (const v of value) sp.append(key, String(v));
    } else {
      sp.set(key, String(value));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

interface CallArgs<TPath, TQuery, TBody> {
  pathParams?: TPath;
  query?: TQuery;
  body?: TBody;
}

async function call<TPath, TQuery, TBody, TResponse>(
  endpoint: Endpoint<TPath, TQuery, TBody, TResponse>,
  args: CallArgs<TPath, TQuery, TBody> = {}
): Promise<TResponse> {
  const path = compile(endpoint.path)(
    (args.pathParams ?? {}) as Record<string, string | number>
  );
  const url =
    args.query !== undefined
      ? `${path}${serializeQuery(args.query as Record<string, unknown>)}`
      : path;

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const init: RequestInit = { method: endpoint.method, headers };
  if (args.body !== undefined && args.body !== null) {
    init.body = JSON.stringify(args.body);
  }

  const res = await fetch(`${apiBaseUrl}${url}`, init);
  if (res.status === 204) return undefined as TResponse;

  const text = await res.text();
  const body = text ? (JSON.parse(text) as unknown) : null;

  if (!res.ok) {
    const err = body as ApiError | null;
    throw new HttpError(err?.message ?? `HTTP ${res.status}`, res.status, err ?? undefined);
  }
  return body as TResponse;
}

export const api = {
  register: (req: RegisterRequest) => call(endpoints.register, { body: req }),
  login: (req: LoginRequest) => call(endpoints.login, { body: req }),

  listTasks: (params: TaskQueryParams) =>
    call(endpoints.listTasks, {
      query: { ...params, status: params.status === 'All' ? undefined : params.status },
    }),
  getTask: (id: number) => call(endpoints.getTask, { pathParams: { id } }),
  createTask: (req: CreateTaskRequest) => call(endpoints.createTask, { body: req }),
  updateTask: (id: number, req: UpdateTaskRequest) =>
    call(endpoints.updateTask, { pathParams: { id }, body: req }),
  toggleComplete: (id: number, isComplete: boolean) =>
    call(endpoints.toggleComplete, { pathParams: { id }, body: { isComplete } }),
  deleteTask: (id: number) => call(endpoints.deleteTask, { pathParams: { id } }),

  listTags: (params: TagQueryParams = {}) =>
    call(endpoints.listTags, { query: params }),
};
