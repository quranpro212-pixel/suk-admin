import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { AdminAuthResponse, AdminDto, AdminLoginInput, AdminRole } from '@/shared';
import { api, onSessionExpired, refreshSession, setAccessToken } from './api';

type Status = 'loading' | 'authenticated' | 'anonymous';

interface AdminAuthValue {
  status: Status;
  admin: AdminDto | null;
  login: (input: AdminLoginInput) => Promise<void>;
  logout: () => Promise<void>;
  /** Re-reads the signed-in admin (e.g. after turning on 2FA). */
  reloadAdmin: () => Promise<void>;
}

const Ctx = createContext<AdminAuthValue | null>(null);

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [status, setStatus] = useState<Status>('loading');
  const [admin, setAdmin] = useState<AdminDto | null>(null);

  const apply = useCallback((s: AdminAuthResponse) => {
    setAccessToken(s.accessToken);
    setAdmin(s.admin);
    setStatus('authenticated');
  }, []);

  const clear = useCallback(() => {
    setAccessToken(null);
    setAdmin(null);
    setStatus('anonymous');
    qc.clear();
  }, [qc]);

  useEffect(() => {
    let cancelled = false;
    refreshSession().then((s) => {
      if (cancelled) return;
      if (s) apply(s);
      else setStatus('anonymous');
    });
    onSessionExpired(clear);
    return () => {
      cancelled = true;
    };
  }, [apply, clear]);

  const login = useCallback(
    async (input: AdminLoginInput) => apply(await api<AdminAuthResponse>('/admin/auth/login', { method: 'POST', body: input })),
    [apply],
  );

  const logout = useCallback(async () => {
    try {
      await api('/admin/auth/logout', { method: 'POST' });
    } finally {
      clear();
    }
  }, [clear]);

  const reloadAdmin = useCallback(async () => setAdmin(await api<AdminDto>('/admin/auth/me')), []);

  const value = useMemo(() => ({ status, admin, login, logout, reloadAdmin }), [status, admin, login, logout, reloadAdmin]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAdminAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAdminAuth must be used within AdminAuthProvider');
  return v;
}

/**
 * UI permissions mirroring the API's role matrix. They only decide what to show;
 * the API enforces every rule independently.
 *   support      read everything, resolve reports
 *   moderator    + suspend users, verify sellers, moderate listings, categories
 *   super_admin  + admin accounts, audit log
 */
export const permissions = {
  moderate: (r?: AdminRole) => r === 'moderator' || r === 'super_admin',
  resolveReports: (r?: AdminRole) => Boolean(r),
  superAdmin: (r?: AdminRole) => r === 'super_admin',
};

export function useCan() {
  const role = useAdminAuth().admin?.role;
  return {
    moderate: permissions.moderate(role),
    resolveReports: permissions.resolveReports(role),
    superAdmin: permissions.superAdmin(role),
  };
}

export const ROLE_LABEL: Record<AdminRole, string> = {
  super_admin: 'Super admin',
  moderator: 'Moderator',
  support: 'Support',
};
