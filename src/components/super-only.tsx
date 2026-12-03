import type { ReactNode } from 'react';
import { useCan } from '@/lib/auth';
import { Alert } from './ui';

export function SuperAdminOnly({ children }: { children: ReactNode }) {
  const can = useCan();
  if (!can.superAdmin) return <Alert tone="warning">Only super admins can view this page.</Alert>;
  return <>{children}</>;
}
