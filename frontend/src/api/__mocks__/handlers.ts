import { http, HttpResponse, type HttpHandler } from 'msw';
import { StatusCodes } from 'http-status-codes';
import { apiBaseUrl, endpoints, type Endpoint, type HttpMethod } from '../client';
import type { ApiError } from '../types';

type HttpVerb = 'get' | 'post' | 'put' | 'patch' | 'delete';

/** 2xx success codes the API actually emits. */
export type OkStatus =
  | StatusCodes.OK
  | StatusCodes.CREATED
  | StatusCodes.ACCEPTED
  | StatusCodes.NO_CONTENT;

/** 4xx / 5xx codes the API actually emits. */
export type ErrorStatus =
  | StatusCodes.BAD_REQUEST
  | StatusCodes.UNAUTHORIZED
  | StatusCodes.FORBIDDEN
  | StatusCodes.NOT_FOUND
  | StatusCodes.CONFLICT
  | StatusCodes.UNPROCESSABLE_ENTITY
  | StatusCodes.TOO_MANY_REQUESTS
  | StatusCodes.INTERNAL_SERVER_ERROR
  | StatusCodes.BAD_GATEWAY
  | StatusCodes.SERVICE_UNAVAILABLE
  | StatusCodes.GATEWAY_TIMEOUT;

function defaultStatus(method: HttpMethod): OkStatus {
  if (method === 'POST') return StatusCodes.CREATED;
  if (method === 'DELETE') return StatusCodes.NO_CONTENT;
  return StatusCodes.OK;
}

function buildHandler<TPath, TQuery, TBody, TResponse>(
  endpoint: Endpoint<TPath, TQuery, TBody, TResponse>,
  response: ApiError,
  status: ErrorStatus
): HttpHandler;
function buildHandler<TPath, TQuery, TBody, TResponse>(
  endpoint: Endpoint<TPath, TQuery, TBody, TResponse>,
  response: TResponse | undefined,
  status: OkStatus | undefined
): HttpHandler
function buildHandler<TPath, TQuery, TBody, TResponse>(
  endpoint: Endpoint<TPath, TQuery, TBody, TResponse>,
  response: TResponse | ApiError | undefined,
  status: OkStatus | ErrorStatus | undefined = defaultStatus(endpoint.method)
): HttpHandler {
  const verb = endpoint.method.toLowerCase() as HttpVerb;
  return http[verb](`${apiBaseUrl}${endpoint.path}`, () => {
    if (status === StatusCodes.NO_CONTENT || response === undefined || response === null) {
      return new HttpResponse(null, { status });
    }
    return HttpResponse.json(response as object, { status });
  });
}


/** Overloaded callable type for endpoints that return a body. */
type HandlerFn<TResponse> = {
  (response: TResponse, status?: OkStatus): HttpHandler;
  (error: ApiError, status: ErrorStatus): HttpHandler;
};

/** Overloaded callable type for endpoints whose response is `void`. */
type VoidHandlerFn = {
  (status?: OkStatus): HttpHandler;
  (error: ApiError, status: ErrorStatus): HttpHandler;
};

function makeHandlerFactory<TPath, TQuery, TBody>(
  endpoint: Endpoint<TPath, TQuery, TBody, void>
): VoidHandlerFn;
function makeHandlerFactory<TPath, TQuery, TBody, TResponse>(
  endpoint: Endpoint<TPath, TQuery, TBody, TResponse>
): HandlerFn<TResponse>;
function makeHandlerFactory<TPath, TQuery, TBody, TResponse>(
  endpoint: Endpoint<TPath, TQuery, TBody, TResponse>
) {  
    return (response: TResponse | undefined = undefined, status?: OkStatus) =>
        buildHandler(endpoint, response, status);
}



export const getRegisterHandler = makeHandlerFactory(endpoints.register);
export const getLoginHandler = makeHandlerFactory(endpoints.login);
export const getListTasksHandler = makeHandlerFactory(endpoints.listTasks);
export const getGetTaskHandler = makeHandlerFactory(endpoints.getTask);
export const getCreateTaskHandler = makeHandlerFactory(endpoints.createTask);
export const getUpdateTaskHandler = makeHandlerFactory(endpoints.updateTask);
export const getToggleCompleteHandler = makeHandlerFactory(endpoints.toggleComplete);
export const getDeleteTaskHandler = makeHandlerFactory(endpoints.deleteTask);
export const getListTagsHandler = makeHandlerFactory(endpoints.listTags);
