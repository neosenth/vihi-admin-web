const API_BASE = (import.meta.env.VITE_ADMIN_API_BASE_URL || '').replace(/\/$/, '');

export type Staff = {
  id: string;
  userId?: string;
  linkedUserId?: string;
  email: string;
  displayName: string;
  role: string;
  status: string;
  passwordResetRequired?: boolean;
  lockedUntil?: number;
  lastAdminLoginAt?: number;
};

export type AdminSession = {
  id: string;
  staffMemberId: string;
  userId?: string;
  expiresAt: number;
};

export type UserRow = {
  id: string;
  username: string;
  email?: string;
  phone?: string;
  avatarUrl?: string;
  role: string;
  isBanned: boolean;
  banReason?: string;
  deletionPending: boolean;
  createdAt: number;
};

export type ContentRow = {
  contentId: string;
  creatorId: string;
  contentType: string;
  state: string;
  visibility: string;
  moderationState: string;
  thumbnailUrl?: string;
  bodyText?: string;
  createdAt: number;
  updatedAt: number;
};

export type GigRow = {
  gigId: string;
  contentId: string;
  clientId: string;
  title: string;
  status: string;
  currency: string;
  estimatedPrice: number;
  acceptedPrice: number;
  createdAt: number;
  updatedAt: number;
};

export type VerificationAttempt = {
  id: string;
  userId: string;
  verificationType: string;
  status: string;
  provider?: string;
  createdAt: number;
  updatedAt: number;
};

export type Overview = {
  totalUsers: number;
  newUsers24h: number;
  bannedUsers: number;
  contentPosts24h: number;
  gigPosts24h: number;
  pendingVerificationAttempts: number;
};

export type Page<T> = {
  items: T[];
  totalItems: number;
  page: number;
  pageSize: number;
};

type RpcOptions = {
  token?: string | null;
};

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

export async function rpc<TRequest extends object, TResponse>(
  procedure: string,
  body: TRequest,
  options: RpcOptions = {},
): Promise<TResponse> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  const response = await fetch(`${API_BASE}${procedure}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : {};
  if (!response.ok) {
    const message = typeof data?.message === 'string' ? data.message : 'Request failed';
    throw new ApiError(message, response.status, data?.code);
  }
  return data as TResponse;
}

export function pagination(page = 1, pageSize = 25) {
  return { page, pageSize };
}

export function pageFromResponse<T>(items: T[], paginationResponse?: { totalItems?: number; page?: number; pageSize?: number }): Page<T> {
  return {
    items,
    totalItems: Number(paginationResponse?.totalItems || items.length),
    page: Number(paginationResponse?.page || 1),
    pageSize: Number(paginationResponse?.pageSize || items.length || 25),
  };
}
