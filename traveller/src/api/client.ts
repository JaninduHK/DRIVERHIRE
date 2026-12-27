import { getAuthToken, getRefreshToken, setAuthToken, setRefreshToken, triggerUnauthorized } from '../lib/session';
import { saveToken, saveRefreshToken } from '../lib/tokenStore';

const DEFAULT_API_URL = 'https://carwithdriver.lk/api';

export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_URL || DEFAULT_API_URL).replace(/\/+$/, '');

// Origin (without the /api suffix) for resolving relative asset paths returned by the backend.
export const API_ORIGIN = API_BASE_URL.replace(/\/api$/, '');

export class ApiError extends Error {
  status: number;
  /** Machine-readable reason some endpoints send (e.g. "invalid_credentials"). */
  code?: string;
  /** The full error body, for extra fields like remainingAttempts. */
  data?: Record<string, unknown>;
  constructor(message: string, status: number, code?: string, data?: Record<string, unknown>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

const parseError = async (response: Response): Promise<{ message: string; code?: string; data?: Record<string, unknown> }> => {
  try {
    const data = await response.json();
    const code = typeof data?.code === 'string' ? data.code : undefined;
    if (Array.isArray(data?.errors) && data.errors.length > 0) {
      return { message: data.errors.map((e: { msg?: string; message?: string }) => e.msg || e.message).join('\n'), code, data };
    }
    if (typeof data?.message === 'string') {
      return { message: data.message, code, data };
    }
    return { message: 'Unexpected server error', code, data };
  } catch {
    return { message: 'Unable to reach the server. Check your connection and try again.' };
  }
};

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: BodyInit | object | null;
  auth?: boolean;
}

// A still-valid refresh token can silently mint a new access token on a 401,
// instead of immediately logging the traveller out (see AuthContext for the
// startup-check side of this fix). Shared across concurrent 401s so only one
// refresh call is ever in flight at a time.
let refreshPromise: Promise<boolean> | null = null;

const performRefresh = async (): Promise<boolean> => {
  const storedRefreshToken = getRefreshToken();
  if (!storedRefreshToken) {
    return false;
  }
  try {
    const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ refreshToken: storedRefreshToken }),
    });
    if (!response.ok) {
      return false;
    }
    const data = await response.json();
    if (!data?.token || !data?.refreshToken) {
      return false;
    }
    setAuthToken(data.token);
    setRefreshToken(data.refreshToken);
    await saveToken(data.token);
    await saveRefreshToken(data.refreshToken);
    return true;
  } catch {
    return false;
  }
};

const refreshOnce = () => {
  if (!refreshPromise) {
    refreshPromise = performRefresh().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
};

export async function apiRequest<T = unknown>(
  path: string,
  options: RequestOptions = {},
  isRetry = false
): Promise<T> {
  const { body, auth = true, headers: customHeaders, ...rest } = options;

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const isJsonBody = body != null && !isFormData;

  const token = auth ? getAuthToken() : null;

  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(isJsonBody ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...((customHeaders as Record<string, string>) || {}),
  };

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    headers,
    body: isFormData ? (body as FormData) : isJsonBody ? JSON.stringify(body) : (body as BodyInit | null | undefined),
  });

  if (!response.ok) {
    if (response.status === 401 && auth && !isRetry) {
      const refreshed = await refreshOnce();
      if (refreshed) {
        return apiRequest<T>(path, options, true);
      }
    }
    const { message, code, data } = await parseError(response);
    // Only a signed-in request failing means the session is over (a wrong
    // password on the sign-in screen is a 401 too).
    if (response.status === 401 && auth) {
      triggerUnauthorized();
    }
    throw new ApiError(message, response.status, code, data);
  }

  if (response.status === 204) {
    return null as T;
  }

  const text = await response.text();
  return (text ? JSON.parse(text) : null) as T;
}

// Resolve possibly-relative asset paths (profile photos, vehicle images) to absolute URLs.
export const resolveAssetUrl = (value?: string | null): string | undefined => {
  if (!value) return undefined;
  if (/^https?:\/\//i.test(value)) return value;
  return `${API_ORIGIN}${value.startsWith('/') ? '' : '/'}${value}`;
};
