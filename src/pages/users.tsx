import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import type { AdminUserDto, Paginated } from '@/shared';
import { Badge, filterInput, PageHeader, Pager, SearchInput, StatusIcons, TableCard, TableState, td, th, useUrlState } from '@/components/admin-ui';
import { api } from '@/lib/api';
import { date } from '@/lib/format';

export function UserStatusBadges({ user }: { user: AdminUserDto }) {
  const sp = user.sellerProfile;
  return (
    <span className="inline-flex flex-wrap gap-1">
      {user.suspended && (
        <Badge tone="critical" icon={StatusIcons.Ban}>
          Suspended
        </Badge>
      )}
      {sp?.verified && (
        <Badge tone="good" icon={StatusIcons.ShieldCheck}>
          Verified
        </Badge>
      )}
      {sp?.verificationPending && (
        <Badge tone="warning" icon={StatusIcons.Clock}>
          Verification pending
        </Badge>
      )}
      {sp && sp.subscriptionStatus !== 'active' && (
        <Badge tone="neutral" icon={StatusIcons.CircleDashed}>
          {sp.subscriptionStatus === 'expired' ? 'Plan expired' : 'No plan'}
        </Badge>
      )}
      {!user.emailVerified && (
        <Badge tone="neutral" icon={StatusIcons.AlertTriangle}>
          Email unverified
        </Badge>
      )}
    </span>
  );
}

export function UsersPage() {
  const { values, page, set } = useUrlState(['q', 'role', 'suspended'] as const);
  const { data, isLoading, error } = useQuery({
    queryKey: ['users', values, page],
    queryFn: () => api<Paginated<AdminUserDto>>('/admin/users', { query: { ...values, page, pageSize: 25 } }),
    placeholderData: (prev) => prev,
  });

  return (
    <>
      <PageHeader title="Users & sellers" description="Search accounts, review sellers and manage suspensions." />
      <TableCard
        toolbar={
          <>
            <SearchInput label="Search users" placeholder="Name, email, phone or business…" value={values.q} onChange={(q) => set({ q })} />
            <select aria-label="Role" value={values.role} onChange={(e) => set({ role: e.target.value })} className={filterInput}>
              <option value="">All roles</option>
              <option value="buyer">Buyers</option>
              <option value="seller">Sellers</option>
            </select>
            <select aria-label="Account status" value={values.suspended} onChange={(e) => set({ suspended: e.target.value })} className={filterInput}>
              <option value="">Any status</option>
              <option value="false">Active</option>
              <option value="true">Suspended</option>
            </select>
          </>
        }
        footer={data && <Pager page={data.page} totalPages={data.totalPages} total={data.total} onPage={(p) => set({ page: String(p) })} />}
      >
        <thead className="bg-slate-50/70 border-b border-slate-200">
          <tr>
            <th className={th}>Account</th>
            <th className={th}>Role</th>
            <th className={th}>Location</th>
            <th className={th}>Status</th>
            <th className={`${th} text-right`}>Live listings</th>
            <th className={th}>Joined</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          <TableState loading={isLoading} error={error} empty={data?.items.length === 0} emptyText="No accounts match these filters." colSpan={6} />
          {data?.items.map((u) => (
            <tr key={u.id} className="hover:bg-slate-50/60">
              <td className={td}>
                <Link to={`/users/${u.id}`} className="font-semibold text-slate-900 hover:text-emerald-700">
                  {u.sellerProfile?.businessName ?? u.fullName}
                </Link>
                <p className="text-xs text-slate-500">{u.sellerProfile ? `${u.fullName} · ${u.email}` : u.email}</p>
              </td>
              <td className={`${td} capitalize`}>{u.role}</td>
              <td className={`${td} text-xs text-slate-600`}>
                {u.lga}, {u.state}
              </td>
              <td className={td}>
                <UserStatusBadges user={u} />
              </td>
              <td className={`${td} text-right tabular-nums`}>{u.role === 'seller' ? u.activeListingsCount : '—'}</td>
              <td className={`${td} text-xs text-slate-600 whitespace-nowrap`}>{date(u.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </TableCard>
    </>
  );
}
