import type { AdminAuthResponse } from '@/shared';
import { ApiError } from './errors';

/**
 * Admin API client. Calls same-origin /api/v1 (relayed to Render by api/proxy.ts on Vercel,
 * or by the Vite proxy in development). The admin refresh token is an httpOnly cookie scoped
 * to /api/v1/admin/auth; the short-lived access token is kept in memory only.
 */

const BASE = '/api/v1';
let accessToken: string | null = null;
let refreshInFlight: Promise<AdminAuthResponse | null> | null = null;
let onExpired: (() => void) | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function onSessionExpired(handler: () => void) {
  onExpired = handler;
}

/** Single-flight refresh: the API rotates refresh tokens and treats replays as theft. */
export function refreshSession(): Promise<AdminAuthResponse | null> {
  refreshInFlight ??= (async () => {
    try {
      const res = await fetch(`${BASE}/admin/auth/refresh`, { method: 'POST', credentials: 'same-origin' });
      if (!res.ok) {
        accessToken = null;
        return null;
      }
      const data = (await res.json()) as AdminAuthResponse;
      accessToken = data.accessToken;
      return data;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

export type Query = Record<string, string | number | boolean | undefined | null>;

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Query;
  signal?: AbortSignal;
}

function url(path: string, query?: Query) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v !== undefined && v !== null && v !== '') params.set(k, String(v));
  }
  const qs = params.toString();
  return `${BASE}${path}${qs ? `?${qs}` : ''}`;
}

export async function api<T>(path: string, opts: RequestOptions = {}, retry = true): Promise<T> {
  const headers = new Headers();
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  if (opts.body !== undefined) headers.set('Content-Type', 'application/json');

  let res: Response;
  try {
    res = await fetch(url(path, opts.query), {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      credentials: 'same-origin',
      signal: opts.signal,
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new ApiError(0, null, 'Network error. Check your connection and try again.');
  }

  if (res.status === 401 && retry && accessToken) {
    if (await refreshSession()) return api<T>(path, opts, false);
    onExpired?.();
  }

  const text = res.status === 204 ? '' : await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) throw new ApiError(res.status, data as never);
  return data as T;
}
