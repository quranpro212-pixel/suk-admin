import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import type { Paginated, PaymentDto } from '@/shared';
import { Badge, filterInput, PageHeader, Pager, StatusIcons, TableCard, TableState, td, th, useUrlState } from '@/components/admin-ui';
import { api } from '@/lib/api';
import { dateTime, naira } from '@/lib/format';

type AdminPayment = PaymentDto & { seller: { id: string; email: string; businessName: string | null } };

function StatusBadge({ s }: { s: PaymentDto['status'] }) {
  switch (s) {
    case 'success':
      return (
        <Badge tone="good" icon={StatusIcons.CheckCircle2}>
          Paid
        </Badge>
      );
    case 'pending':
      return (
        <Badge tone="warning" icon={StatusIcons.Clock}>
          Pending
        </Badge>
      );
    case 'failed':
      return (
        <Badge tone="critical" icon={StatusIcons.XCircle}>
          Failed
        </Badge>
      );
    default:
      return (
        <Badge tone="neutral" icon={StatusIcons.CircleDashed}>
          Abandoned
        </Badge>
      );
  }
}

export function PaymentsPage() {
  const { values, page, set } = useUrlState(['status'] as const);
  const { data, isLoading, error } = useQuery({
    queryKey: ['payments', values, page],
    queryFn: () => api<Paginated<AdminPayment>>('/admin/payments', { query: { ...values, page, pageSize: 25 } }),
    placeholderData: (prev) => prev,
  });

  return (
    <>
      <PageHeader
        title="Payments"
        description="Seller subscription payments via Paystack. Every payment is verified with Paystack server-to-server before a plan is activated; pending payments are re-checked automatically every 30 minutes."
      />
      <TableCard
        toolbar={
          <select aria-label="Payment status" value={values.status} onChange={(e) => set({ status: e.target.value })} className={filterInput}>
            <option value="">All payments</option>
            <option value="success">Paid</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
            <option value="abandoned">Abandoned</option>
          </select>
        }
        footer={data && <Pager page={data.page} totalPages={data.totalPages} total={data.total} onPage={(p) => set({ page: String(p) })} />}
      >
        <thead className="bg-slate-50/70 border-b border-slate-200">
          <tr>
            <th className={th}>Date</th>
            <th className={th}>Seller</th>
            <th className={th}>Plan</th>
            <th className={`${th} text-right`}>Amount</th>
            <th className={th}>Channel</th>
            <th className={th}>Status</th>
            <th className={th}>Paystack reference</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          <TableState loading={isLoading} error={error} empty={data?.items.length === 0} emptyText="No payments yet." colSpan={7} />
          {data?.items.map((p) => (
            <tr key={p.id}>
              <td className={`${td} text-xs text-slate-600 whitespace-nowrap`}>{dateTime(p.paidAt ?? p.createdAt)}</td>
              <td className={td}>
                <Link to={`/users/${p.seller.id}`} className="font-semibold text-slate-900 hover:text-emerald-700">
                  {p.seller.businessName ?? p.seller.email}
                </Link>
                <p className="text-xs text-slate-500">{p.seller.email}</p>
              </td>
              <td className={`${td} capitalize`}>{p.plan}</td>
              <td className={`${td} text-right tabular-nums whitespace-nowrap`}>{naira(p.amountNaira)}</td>
              <td className={`${td} text-xs capitalize text-slate-600`}>{p.channel ?? '—'}</td>
              <td className={td}>
                <StatusBadge s={p.status} />
              </td>
              <td className={`${td} font-mono text-xs text-slate-500`}>{p.reference}</td>
            </tr>
          ))}
        </tbody>
      </TableCard>
    </>
  );
}
