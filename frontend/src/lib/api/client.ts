/**
 * Typed API client: the one place that talks to the backend. Parses the error envelope into
 * a typed ApiError, applies timeouts, and holds no provider key or SDK.
 */
import { API_BASE_URL, API_PREFIX, REQUEST_TIMEOUT_MS } from '@/lib/config';
import type {
  ConsentNotice,
  InterviewCreate,
  InterviewCreated,
  InterviewOut,
  LevelSuggestion,
  ProfileIn,
  ProfileOut,
  PublicConfig,
  Role,
  SessionCreated,
  SessionOut,
} from './types';

/** Server codes plus two client-only codes for failures that never reached the server. */
export type ErrorCode =
  | 'VALIDATION_FAILED'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONSENT_REQUIRED'
  | 'SESSION_EXPIRED'
  | 'INTERNAL_ERROR'
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'UNKNOWN';

export class ApiError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly recoverable: boolean;
  readonly retryAfterS: number | null;
  readonly field: string | null;

  constructor(init: {
    code: ErrorCode;
    message: string;
    status: number;
    recoverable: boolean;
    retryAfterS?: number | null;
    field?: string | null;
  }) {
    super(init.message);
    this.name = 'ApiError';
    this.code = init.code;
    this.status = init.status;
    this.recoverable = init.recoverable;
    this.retryAfterS = init.retryAfterS ?? null;
    this.field = init.field ?? null;
  }

  /** The session no longer exists or has ended. */
  get isSessionGone(): boolean {
    return this.status === 404 || this.status === 410 || this.status === 401;
  }
}

interface RequestOptions {
  token?: string;
  body?: unknown;
  query?: Record<string, string>;
  timeoutMs?: number;
}

const NETWORK_MESSAGE =
  "We couldn't reach the server. Check your connection and that the backend is running, then try again.";

function parseEnvelope(status: number, data: unknown): ApiError {
  const env = (data as { error?: Record<string, unknown> } | null)?.error;
  if (env && typeof env.code === 'string' && typeof env.message === 'string') {
    return new ApiError({
      code: env.code as ErrorCode,
      message: env.message,
      status,
      recoverable: env.recoverable !== false,
      retryAfterS: typeof env.retry_after_s === 'number' ? env.retry_after_s : null,
      field: typeof env.field === 'string' ? env.field : null,
    });
  }
  return new ApiError({
    code: 'UNKNOWN',
    message: 'Something unexpected happened. Please try again.',
    status,
    recoverable: true,
  });
}

export async function request<T>(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  opts: RequestOptions = {},
): Promise<T> {
  const url = new URL(`${API_BASE_URL}${API_PREFIX}${path}`);
  for (const [k, v] of Object.entries(opts.query ?? {})) url.searchParams.set(k, v);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? REQUEST_TIMEOUT_MS);
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(url.toString(), {
      method,
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      signal: controller.signal,
      cache: 'no-store',
    });
  } catch (err) {
    const aborted = err instanceof DOMException && err.name === 'AbortError';
    throw new ApiError({
      code: aborted ? 'TIMEOUT' : 'NETWORK_ERROR',
      message: aborted
        ? 'The server took too long to respond. Please try again.'
        : NETWORK_MESSAGE,
      status: 0,
      recoverable: true,
    });
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 204) return undefined as T;
  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    /* non-JSON body handled below */
  }
  if (!response.ok) throw parseEnvelope(response.status, data);
  return data as T;
}

export const api = {
  getPublicConfig: () => request<PublicConfig>('GET', '/config/public'),
  getConsentNotice: () => request<ConsentNotice>('GET', '/consent-notice'),
  getRoles: () => request<{ roles: Role[]; custom_role_id: string }>('GET', '/roles'),
  createSession: () => request<SessionCreated>('POST', '/sessions'),
  getSession: (sid: string, token: string) =>
    request<SessionOut>('GET', `/sessions/${sid}`, { token }),
  putProfile: (sid: string, token: string, body: ProfileIn) =>
    request<ProfileOut>('PUT', `/sessions/${sid}/profile`, { token, body }),
  getLevelSuggestion: (sid: string, token: string, years: string) =>
    request<LevelSuggestion>('GET', `/sessions/${sid}/level-suggestion`, {
      token,
      query: { years },
    }),
  postConsent: (sid: string, token: string, accepted: boolean, noticeVersion: string) =>
    request<{ accepted: boolean; interview_allowed: boolean }>('POST', `/sessions/${sid}/consent`, {
      token,
      body: { accepted, notice_version: noticeVersion },
    }),
  postAudioCheck: (
    sid: string,
    token: string,
    body: { permission_granted: boolean; input_level_detected: boolean; speaker_test_played: boolean },
  ) => request<{ passed: boolean }>('POST', `/sessions/${sid}/audio-check`, { token, body }),
  createInterview: (sid: string, token: string, body: InterviewCreate) =>
    request<InterviewCreated>('POST', `/sessions/${sid}/interviews`, { token, body }),
  getInterview: (iid: string, token: string) =>
    request<InterviewOut>('GET', `/interviews/${iid}`, { token }),
  deleteData: (sid: string, token: string) =>
    request<void>('DELETE', `/sessions/${sid}/data`, { token }),
};
