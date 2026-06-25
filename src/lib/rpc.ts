/**
 * Thin typed client for the admin ConnectRPC backend (JSON over POST).
 * nginx proxies `/admin.v1.*` to the admin-service, so paths are same-origin by default.
 */
const API_BASE = (import.meta.env.VITE_ADMIN_API_BASE_URL || '').replace(/\/$/, '');

let authToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

/** Set the bearer token used for all subsequent RPCs (held in memory only). */
export function setAuthToken(token: string | null) {
  authToken = token;
}

/** Register a handler invoked whenever the backend returns 401 (session expired/revoked). */
export function setUnauthorizedHandler(fn: (() => void) | null) {
  unauthorizedHandler = fn;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export type RpcOptions = {
  /** Override the ambient token (used during the login handshake before it is set). */
  token?: string | null;
  signal?: AbortSignal;
};

/**
 * Invoke an admin RPC. `path` is the full procedure path, e.g.
 * `/admin.v1.AdminUserService/ListUsers`.
 */
export async function rpc<TResponse, TRequest extends object = object>(
  path: string,
  body: TRequest = {} as TRequest,
  options: RpcOptions = {},
): Promise<TResponse> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  const token = options.token !== undefined ? options.token : authToken;
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body ?? {}),
    signal: options.signal,
  });

  const text = await response.text();
  const data = text ? safeJson(text) : {};

  if (!response.ok) {
    if (response.status === 401) unauthorizedHandler?.();
    const message = typeof data?.message === 'string' ? data.message : `Request failed (${response.status})`;
    throw new ApiError(message, response.status, data?.code);
  }
  return data as TResponse;
}

/**
 * POST a multipart form to a same-origin admin endpoint (e.g. the catalog image
 * upload proxy). Reuses the ambient bearer token + 401 handling, but sends
 * `FormData` instead of JSON so the browser sets the multipart boundary. Used
 * for binary uploads that can't go through the JSON `rpc()` helper.
 */
export async function uploadMultipart<TResponse>(path: string, form: FormData): Promise<TResponse> {
  const headers: Record<string, string> = {};
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  const response = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers, // no Content-Type: the browser adds it with the multipart boundary
    body: form,
  });

  const text = await response.text();
  const data = text ? safeJson(text) : {};

  if (!response.ok) {
    if (response.status === 401) unauthorizedHandler?.();
    const message = typeof data?.message === 'string' ? data.message : `Upload failed (${response.status})`;
    throw new ApiError(message, response.status, data?.code);
  }
  return data as TResponse;
}

function safeJson(text: string): any {
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}

// ---- pagination helpers -----------------------------------------------------

export type PageInfo = { page?: number; pageSize?: number; totalItems?: number; totalPages?: number };

export function pagination(page = 1, pageSize = 25) {
  return { page, pageSize };
}

export function totalItems(p?: PageInfo, fallback = 0): number {
  return Number(p?.totalItems ?? fallback);
}

export function totalPages(p: PageInfo | undefined, pageSize: number): number {
  if (p?.totalPages) return Number(p.totalPages);
  const total = Number(p?.totalItems ?? 0);
  return Math.max(1, Math.ceil(total / Math.max(1, pageSize)));
}
