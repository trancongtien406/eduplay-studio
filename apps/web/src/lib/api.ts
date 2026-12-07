export class ApiError extends Error {
  constructor(
    message: string,
    readonly code?: string,
    readonly revision?: number,
  ) {
    super(message);
  }
}

let refreshInFlight: Promise<boolean> | null = null;

async function refreshSession(): Promise<boolean> {
  if (!refreshInFlight) {
    const csrf =
      typeof document !== 'undefined'
        ? document.cookie.match(/(?:^|; )ep_csrf=([^;]+)/)?.[1]
        : undefined;
    refreshInFlight = fetch('/v1/auth/refresh', {
      method: 'POST',
      credentials: 'include',
      headers: csrf ? { 'x-csrf-token': decodeURIComponent(csrf) } : {},
    })
      .then((response) => response.ok)
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

export async function api<T>(
  path: string,
  init: RequestInit & { token?: string; retry?: boolean } = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set('content-type', 'application/json');
  if (typeof document !== 'undefined') {
    const csrf = document.cookie.match(/(?:^|; )ep_csrf=([^;]+)/)?.[1];
    if (csrf) headers.set('x-csrf-token', decodeURIComponent(csrf));
  }
  if (init.token) headers.set('authorization', `Bearer ${init.token}`);
  const response = await fetch(path, { ...init, headers, credentials: 'include' });
  if (
    response.status === 401 &&
    !init.token &&
    !init.retry &&
    !path.endsWith('/auth/refresh') &&
    !path.endsWith('/auth/login')
  ) {
    if (await refreshSession()) return api<T>(path, { ...init, retry: true });
  }
  const data = (await response.json().catch(() => ({}))) as {
    message?: string;
    error?: string;
    revision?: number;
  };
  if (!response.ok) throw new ApiError(data.message || 'Có lỗi xảy ra', data.error, data.revision);
  return data as T;
}

export function newCommandId(): string {
  return crypto.randomUUID();
}
