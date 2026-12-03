import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import type { AdminUserDto, Paginated } from '@/shared';
import { PageHeader, Pager, TableCard, TableState, td, th, useUrlState } from '@/components/admin-ui';
import { VerificationDocsButton, VerifyButtons } from '@/components/seller-actions';
import { api } from '@/lib/api';
import { date } from '@/lib/format';

export function VerificationsPage() {
  const { page, set } = useUrlState([] as const);
  const { data, isLoading, error } = useQuery({
    queryKey: ['verifications', page],
    queryFn: () => api<Paginated<AdminUserDto>>('/admin/users', { query: { role: 'seller', verificationPending: true, page, pageSize: 25 } }),
  });

  return (
    <>
      <PageHeader title="Seller verifications" description="Review CAC certificates and IDs, then approve or reject. Sellers are notified by email either way." />
      <TableCard footer={data && data.totalPages > 1 && <Pager page={data.page} totalPages={data.totalPages} total={data.total} onPage={(p) => set({ page: String(p) })} />}>
        <thead className="bg-slate-50/70 border-b border-slate-200">
          <tr>
            <th className={th}>Shop</th>
            <th className={th}>Location</th>
            <th className={th}>Seller note</th>
            <th className={th}>Member since</th>
            <th className={`${th} text-right`}>Decision</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          <TableState loading={isLoading} error={error} empty={data?.items.length === 0} emptyText="No pending verification requests. 🎉" colSpan={5} />
          {data?.items.map((u) => (
            <tr key={u.id}>
              <td className={td}>
                <Link to={`/users/${u.id}`} className="font-semibold text-slate-900 hover:text-emerald-700">
                  {u.sellerProfile?.businessName}
                </Link>
                <p className="text-xs text-slate-500">{u.fullName}</p>
              </td>
              <td className={`${td} text-xs text-slate-600`}>
                {u.sellerProfile?.lga}, {u.sellerProfile?.state}
              </td>
              <td className={`${td} text-xs text-slate-700 max-w-sm`}>{u.sellerProfile?.verificationNote ?? '—'}</td>
              <td className={`${td} text-xs text-slate-600 whitespace-nowrap`}>{date(u.createdAt)}</td>
              <td className={`${td} text-right`}>
                <div className="inline-flex flex-wrap justify-end gap-2">
                  <VerificationDocsButton sellerId={u.id} />
                  <VerifyButtons user={u} />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </TableCard>
    </>
  );
}
