import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import type { AdminUserDto, AuditLogDto, Paginated } from '@/shared';
import { PageHeader } from '@/components/admin-ui';
import { SuspendButton, VerificationDocsButton, VerifyButtons } from '@/components/seller-actions';
import { Alert, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { useCan } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';
import { date, dateTime, storefrontUrl } from '@/lib/format';
import { UserStatusBadges } from './users';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="py-2.5 grid grid-cols-3 gap-3 text-sm">
      <dt className="text-slate-500">{label}</dt>
      <dd className="col-span-2 text-slate-900 break-words">{children}</dd>
    </div>
  );
}

const phone = (n: string) => `+${n}`;

export function UserDetailPage() {
  const { id = '' } = useParams();
  const can = useCan();
  const { data: u, isLoading, error } = useQuery({ queryKey: ['user', id], queryFn: () => api<AdminUserDto>(`/admin/users/${id}`) });
  const history = useQuery({
    queryKey: ['user', id, 'audit'],
    queryFn: () => api<Paginated<AuditLogDto>>('/admin/audit-logs', { query: { entityType: 'user', entityId: id, pageSize: 20 } }),
    enabled: can.superAdmin,
  });

  if (isLoading) return <Spinner className="w-6 h-6" />;
  if (error || !u) return <Alert>{errorMessage(error)}</Alert>;
  const sp = u.sellerProfile;

  return (
    <>
      <Link to="/users" className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 mb-3">
        <ArrowLeft className="w-4 h-4" /> Users & sellers
      </Link>
      <PageHeader
        title={sp?.businessName ?? u.fullName}
        description={`${u.role === 'seller' ? 'Seller' : 'Buyer'} · joined ${date(u.createdAt)}`}
        actions={
          <>
            {sp && <VerificationDocsButton sellerId={u.id} />}
            <VerifyButtons user={u} />
            <SuspendButton user={u} />
          </>
        }
      />
      <div className="mb-4">
        <UserStatusBadges user={u} />
      </div>
      {u.suspended && u.suspendedReason && <div className="mb-4"><Alert>Suspension reason: {u.suspendedReason}</Alert></div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-2">Account</h2>
          <dl className="divide-y divide-slate-100">
            <Row label="Full name">{u.fullName}</Row>
            <Row label="Email">
              {u.email} {u.emailVerified ? '(verified)' : '(unverified)'}
            </Row>
            <Row label="Phone">{phone(u.phoneNumber)}</Row>
            <Row label="WhatsApp">{phone(u.whatsappNumber)}</Row>
            <Row label="Location">
              {u.lga}, {u.state}
            </Row>
            <Row label="Confirmed purchases">{u.confirmedPurchasesCount}</Row>
          </dl>
        </section>

        {sp && (
          <section className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-bold text-slate-900">Shop</h2>
              <a href={storefrontUrl(`/shop/${sp.shopSlug}`)} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-1">
                View shop <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            <dl className="divide-y divide-slate-100">
              <Row label="Shop link">suk.com.ng/shop/{sp.shopSlug}</Row>
              <Row label="Address">
                {sp.shopAddress}, {sp.lga}, {sp.state}
              </Row>
              <Row label="Subscription">
                {sp.subscriptionPlan === 'none' ? 'None' : `${sp.subscriptionPlan} · ${sp.subscriptionStatus}`}
                {sp.subscriptionExpiresAt && ` · until ${date(sp.subscriptionExpiresAt)}`}
              </Row>
              <Row label="Sales">
                <span className="tabular-nums">
                  {sp.verifiedSalesCount} verified · {sp.reportedSalesCount} reported
                </span>
              </Row>
              <Row label="Live listings">
                <Link to={`/products?sellerId=${u.id}`} className="text-emerald-700 font-semibold hover:underline">
                  {u.activeListingsCount} — manage listings
                </Link>
              </Row>
              {sp.verificationNote && <Row label="Verification note">{sp.verificationNote}</Row>}
            </dl>
          </section>
        )}
      </div>

      {can.superAdmin && (
        <section className="mt-6 bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-2">Admin history</h2>
          {history.data?.items.length ? (
            <ul className="divide-y divide-slate-100 text-sm">
              {history.data.items.map((h) => (
                <li key={h.id} className="py-2 flex flex-wrap justify-between gap-2">
                  <span>
                    <span className="font-mono text-xs">{h.action}</span> by {h.admin?.fullName ?? 'system'}
                    {typeof h.metadata?.reason === 'string' && h.metadata.reason && <span className="text-slate-500"> — “{h.metadata.reason}”</span>}
                  </span>
                  <span className="text-xs text-slate-500">{dateTime(h.createdAt)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">No admin actions recorded for this account.</p>
          )}
        </section>
      )}
    </>
  );
}
