import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import type { AuditLogDto, Paginated } from '@/shared';
import { filterInput, PageHeader, Pager, TableCard, TableState, td, th, useUrlState } from '@/components/admin-ui';
import { SuperAdminOnly } from '@/components/super-only';
import { api } from '@/lib/api';
import { dateTime, storefrontUrl } from '@/lib/format';

function entityLink(log: AuditLogDto) {
  if (!log.entityId) return <span className="text-slate-500">{log.entityType}</span>;
  if (log.entityType === 'user')
    return (
      <Link to={`/users/${log.entityId}`} className="text-emerald-700 hover:underline">
        user
      </Link>
    );
  if (log.entityType === 'product')
    return (
      <a href={storefrontUrl(`/product/${log.entityId}`)} target="_blank" rel="noopener noreferrer" className="text-emerald-700 hover:underline">
        listing
      </a>
    );
  return <span title={log.entityId}>{log.entityType}</span>;
}

function summarize(meta: Record<string, unknown> | null): string {
  if (!meta) return '';
  return Object.entries(meta)
    .filter(([, v]) => v !== null && v !== undefined && v !== '')
    .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`)
    .join(' · ');
}

function AuditLog() {
  const { values, page, set } = useUrlState(['entityType'] as const);
  const { data, isLoading, error } = useQuery({
    queryKey: ['audit', values, page],
    queryFn: () => api<Paginated<AuditLogDto>>('/admin/audit-logs', { query: { ...values, page, pageSize: 50 } }),
    placeholderData: (prev) => prev,
  });

  return (
    <>
      <PageHeader title="Audit log" description="Every administrative action, sign-in and document access — append-only." />
      <TableCard
        toolbar={
          <select aria-label="Entity type" value={values.entityType} onChange={(e) => set({ entityType: e.target.value })} className={filterInput}>
            <option value="">All activity</option>
            <option value="user">Users & sellers</option>
            <option value="product">Listings</option>
            <option value="report">Reports</option>
            <option value="category">Categories</option>
            <option value="admin">Admin accounts & sign-ins</option>
          </select>
        }
        footer={data && <Pager page={data.page} totalPages={data.totalPages} total={data.total} onPage={(p) => set({ page: String(p) })} />}
      >
        <thead className="bg-slate-50/70 border-b border-slate-200">
          <tr>
            <th className={th}>When</th>
            <th className={th}>Administrator</th>
            <th className={th}>Action</th>
            <th className={th}>Target</th>
            <th className={th}>Details</th>
            <th className={th}>IP</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          <TableState loading={isLoading} error={error} empty={data?.items.length === 0} emptyText="No activity recorded yet." colSpan={6} />
          {data?.items.map((l) => (
            <tr key={l.id} className="align-top">
              <td className={`${td} text-xs text-slate-600 whitespace-nowrap`}>{dateTime(l.createdAt)}</td>
              <td className={td}>
                <p className="text-sm text-slate-900">{l.admin?.fullName ?? 'System'}</p>
                {l.admin && <p className="text-xs text-slate-500">{l.admin.email}</p>}
              </td>
              <td className={`${td} font-mono text-xs`}>{l.action}</td>
              <td className={`${td} text-xs`}>{entityLink(l)}</td>
              <td className={`${td} text-xs text-slate-600 max-w-md break-words`}>{summarize(l.metadata)}</td>
              <td className={`${td} font-mono text-xs text-slate-500`}>{l.ipAddress ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </TableCard>
    </>
  );
}

export function AuditLogPage() {
  return (
    <SuperAdminOnly>
      <AuditLog />
    </SuperAdminOnly>
  );
}
