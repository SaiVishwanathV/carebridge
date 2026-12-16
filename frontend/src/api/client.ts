import axios, {
  type AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from 'axios';
import type { AuthTokenResponse, FieldError, ProblemDetails } from '@carebridge/shared-types';
import { useAuthStore } from '../stores/authStore';

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState().accessToken;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error: unknown) => Promise.reject(error)
);

let refreshPromise: Promise<string> | null = null;

async function refreshAccessToken(): Promise<string> {
  if (!refreshPromise) {
    refreshPromise = axios
      .post<AuthTokenResponse>(
        `${API_BASE_URL}/auth/refresh`,
        {},
        { withCredentials: true }
      )
      .then((response) => {
        const { user, accessToken } = response.data;
        useAuthStore.getState().setAuth(user, accessToken);
        return accessToken;
      })
      .catch((error: unknown) => {
        useAuthStore.getState().clearAuth();
        throw error;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

function shouldSkipRefresh(config?: RetryableRequestConfig): boolean {
  if (!config || config._retry) return true;
  const url = config.url ?? '';
  return (
    url.includes('/auth/refresh') ||
    url.includes('/auth/login') ||
    url.includes('/auth/register')
  );
}

/** Single resources arrive as `{ data: ... }`; lists with paging info keep their `meta`. */
function unwrapEnvelope(body: unknown): unknown {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return body;
  const keys = Object.keys(body);
  return keys.length === 1 && keys[0] === 'data' ? (body as { data: unknown }).data : body;
}

apiClient.interceptors.response.use(
  (response) => {
    response.data = unwrapEnvelope(response.data);
    return response;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;

    if (error.response?.status === 401 && !shouldSkipRefresh(originalRequest) && originalRequest) {
      originalRequest._retry = true;
      try {
        const newToken = await refreshAccessToken();
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return apiClient(originalRequest);
      } catch (refreshError) {
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseFieldErrors(raw: unknown): FieldError[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const parsed: FieldError[] = [];
  for (const item of raw) {
    if (isRecord(item) && typeof item.field === 'string' && typeof item.message === 'string') {
      const location =
        item.location === 'query' || item.location === 'path' || item.location === 'header'
          ? item.location
          : 'body';
      parsed.push({
        field: item.field,
        location,
        code: typeof item.code === 'string' ? item.code : 'INVALID_VALUE',
        message: item.message,
      });
    }
  }
  return parsed.length > 0 ? parsed : undefined;
}

/**
 * Normalizes any thrown error (especially Axios RFC 9457 Problem Details responses)
 * into a predictable ProblemDetails object for UI error banners and form validation.
 */
export function parseProblemDetails(err: unknown): ProblemDetails {
  const now = new Date().toISOString();

  if (axios.isAxiosError(err)) {
    const status = err.response?.status ?? 0;
    const data = err.response?.data;

    if (isRecord(data)) {
      const title =
        typeof data.title === 'string' && data.title.trim().length > 0
          ? data.title
          : status >= 500
            ? 'Server Error'
            : 'Request Failed';

      const detail =
        typeof data.detail === 'string' && data.detail.trim().length > 0
          ? data.detail
          : typeof data.message === 'string' && data.message.trim().length > 0
            ? data.message
            : err.message || 'An unexpected error occurred while processing your request.';

      return {
        type: typeof data.type === 'string' ? data.type : 'about:blank',
        title,
        status: typeof data.status === 'number' ? data.status : status,
        detail,
        instance: typeof data.instance === 'string' ? data.instance : err.config?.url ?? '',
        code: typeof data.code === 'string' ? data.code : `HTTP_${status || 'NETWORK'}`,
        requestId:
          typeof data.requestId === 'string'
            ? data.requestId
            : typeof data.correlationId === 'string'
              ? data.correlationId
              : 'unavailable',
        traceId: typeof data.traceId === 'string' ? data.traceId : undefined,
        timestamp: typeof data.timestamp === 'string' ? data.timestamp : now,
        errors: parseFieldErrors(data.errors),
      };
    }

    const isNetworkError = !err.response;
    return {
      type: 'about:blank',
      title: isNetworkError ? 'Network Error' : `Request Failed (${status})`,
      status,
      detail: isNetworkError
        ? 'Unable to reach CareBridge servers. Please check your connection and try again.'
        : err.message || 'An unexpected error occurred.',
      instance: err.config?.url ?? '',
      code: isNetworkError ? 'NETWORK_ERROR' : `HTTP_${status}`,
      requestId: 'unavailable',
      timestamp: now,
    };
  }

  if (err instanceof Error) {
    return {
      type: 'about:blank',
      title: 'Unexpected Error',
      status: 500,
      detail: err.message || 'An unexpected error occurred.',
      instance: '',
      code: 'CLIENT_ERROR',
      requestId: 'unavailable',
      timestamp: now,
    };
  }

  return {
    type: 'about:blank',
    title: 'Unexpected Error',
    status: 500,
    detail: 'An unexpected error occurred. Please try again.',
    instance: '',
    code: 'UNKNOWN_ERROR',
    requestId: 'unavailable',
    timestamp: now,
  };
}

/** Ends the session on the server (revoking the refresh cookie), then clears local state. */
export async function signOut(): Promise<void> {
  try {
    await apiClient.post('/auth/logout');
  } catch {
    // Already signed out or server unreachable: still clear the local session.
  }
  useAuthStore.getState().clearAuth();
}

export default apiClient;
