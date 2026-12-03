import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import type { AdminReportDto, Paginated } from '@/shared';
import { Badge, ConfirmDialog, filterInput, PageHeader, Pager, StatusIcons, TableCard, TableState, td, th, useUrlState } from '@/components/admin-ui';
import { api } from '@/lib/api';
import { useCan } from '@/lib/auth';
import { dateTime, storefrontUrl } from '@/lib/format';

const TARGET_LABEL: Record<AdminReportDto['targetType'], string> = {
  product: 'Listing',
  seller: 'Seller',
  user: 'User',
  complaint: 'Complaint',
};

function Target({ r }: { r: AdminReportDto }) {
  if (r.targetType === 'product' && r.targetId) {
    return (
      <a href={storefrontUrl(`/product/${r.targetId}`)} target="_blank" rel="noopener noreferrer" className="font-semibold text-slate-900 hover:text-emerald-700 inline-flex items-center gap-1">
        {r.targetLabel}
        <ExternalLink className="w-3 h-3" aria-hidden="true" />
      </a>
    );
  }
  if ((r.targetType === 'seller' || r.targetType === 'user') && r.targetId) {
    return (
      <Link to={`/users/${r.targetId}`} className="font-semibold text-slate-900 hover:text-emerald-700">
        {r.targetLabel}
      </Link>
    );
  }
  return <span className="font-semibold text-slate-900">{r.targetLabel}</span>;
}

function StatusBadge({ r }: { r: AdminReportDto }) {
  if (r.status === 'open')
    return (
      <Badge tone="warning" icon={StatusIcons.Clock}>
        Open
      </Badge>
    );
  if (r.status === 'resolved')
    return (
      <Badge tone="good" icon={StatusIcons.CheckCircle2}>
        Resolved
      </Badge>
    );
  return (
    <Badge tone="neutral" icon={StatusIcons.XCircle}>
      Dismissed
    </Badge>
  );
}

export function ReportsPage() {
  const can = useCan();
  const qc = useQueryClient();
  const { values, page, set } = useUrlState(['status'] as const);
  const status = values.status || 'open';
  const { data, isLoading, error } = useQuery({
    queryKey: ['reports', status, page],
    queryFn: () => api<Paginated<AdminReportDto>>('/admin/reports', { query: { status: status === 'all' ? undefined : status, page, pageSize: 25 } }),
    placeholderData: (prev) => prev,
  });
  const [acting, setActing] = useState<{ report: AdminReportDto; outcome: 'resolved' | 'dismissed' } | null>(null);

  return (
    <>
      <PageHeader title="Reports & complaints" description="Investigate what buyers and sellers flag. Suspend the listing or account from its page when action is needed, then resolve the report." />
      <TableCard
        toolbar={
          <select aria-label="Report status" value={status} onChange={(e) => set({ status: e.target.value === 'open' ? '' : e.target.value })} className={filterInput}>
            <option value="open">Open</option>
            <option value="resolved">Resolved</option>
            <option value="dismissed">Dismissed</option>
            <option value="all">All reports</option>
          </select>
        }
        footer={data && <Pager page={data.page} totalPages={data.totalPages} total={data.total} onPage={(p) => set({ page: String(p) })} />}
      >
        <thead className="bg-slate-50/70 border-b border-slate-200">
          <tr>
            <th className={th}>Reported</th>
            <th className={th}>Reason & details</th>
            <th className={th}>Reporter</th>
            <th className={th}>Status</th>
            <th className={`${th} text-right`}>Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          <TableState loading={isLoading} error={error} empty={data?.items.length === 0} emptyText={status === 'open' ? 'No open reports. 🎉' : 'No reports here.'} colSpan={5} />
          {data?.items.map((r) => (
            <tr key={r.id} className="align-top">
              <td className={td}>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{TARGET_LABEL[r.targetType]}</p>
                <Target r={r} />
                <p className="text-xs text-slate-500 mt-0.5">{dateTime(r.createdAt)}</p>
              </td>
              <td className={`${td} max-w-md`}>
                <p className="font-semibold text-slate-900">{r.reason}</p>
                <p className="text-xs text-slate-700 mt-0.5 whitespace-pre-line">{r.details}</p>
                {r.resolutionNote && (
                  <p className="text-xs text-slate-500 mt-2 border-l-2 border-slate-200 pl-2">
                    {r.resolvedBy}: {r.resolutionNote}
                  </p>
                )}
              </td>
              <td className={td}>
                {r.reporter ? (
                  <>
                    <Link to={`/users/${r.reporter.id}`} className="text-sm text-slate-800 hover:text-emerald-700">
                      {r.reporter.fullName}
                    </Link>
                    <p className="text-xs text-slate-500">{r.reporter.email}</p>
                  </>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-violet-50 border border-violet-200 text-xs font-semibold text-violet-800">
                    Automatic check
                  </span>
                )}
              </td>
              <td className={td}>
                <StatusBadge r={r} />
              </td>
              <td className={`${td} text-right whitespace-nowrap`}>
                {r.status === 'open' && can.resolveReports && (
                  <div className="inline-flex gap-2">
                    <button
                      type="button"
                      onClick={() => setActing({ report: r, outcome: 'resolved' })}
                      className="h-8 px-2.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg cursor-pointer"
                    >
                      Resolve
                    </button>
                    <button
                      type="button"
                      onClick={() => setActing({ report: r, outcome: 'dismissed' })}
                      className="h-8 px-2.5 text-xs font-semibold border border-slate-200 bg-white rounded-lg cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </TableCard>

      {acting && (
        <ConfirmDialog
          title={acting.outcome === 'resolved' ? 'Resolve report' : 'Dismiss report'}
          message={
            acting.outcome === 'resolved'
              ? 'Record what was done (e.g. listing suspended, seller warned). The note is kept with the report and the audit log.'
              : 'Dismiss this report as not actionable? Add a short note for the record.'
          }
          confirmLabel={acting.outcome === 'resolved' ? 'Mark resolved' : 'Dismiss'}
          reasonLabel="Resolution note"
          reasonRequired
          onConfirm={async (note) => {
            await api(`/admin/reports/${acting.report.id}/resolution`, { method: 'POST', body: { status: acting.outcome, resolutionNote: note } });
            toast.success(acting.outcome === 'resolved' ? 'Report resolved' : 'Report dismissed');
            qc.invalidateQueries({ queryKey: ['reports'] });
            qc.invalidateQueries({ queryKey: ['overview'] });
          }}
          onClose={() => setActing(null)}
        />
      )}
    </>
  );
}
