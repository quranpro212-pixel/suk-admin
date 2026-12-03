import { ArrowRight, BadgeCheck, Flag } from 'lucide-react';
import { Link } from 'react-router';
import { PageHeader, StatTile } from '@/components/admin-ui';
import { Trends } from '@/components/trends';
import { Alert, Spinner } from '@/components/ui';
import { useOverview } from '@/layout/app-shell';
import { useAdminAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';
import { compactNaira, compactNumber, naira } from '@/lib/format';

export function OverviewPage() {
  const { admin } = useAdminAuth();
  const { data: o, isLoading, error } = useOverview();

  if (isLoading) {
    return (
      <div className="py-20 flex justify-center text-slate-400">
        <Spinner className="w-6 h-6" />
      </div>
    );
  }
  if (error || !o) return <Alert>{errorMessage(error)}</Alert>;

  const attention = [
    { label: 'Seller verifications waiting', count: o.pendingVerifications, to: '/verifications', icon: BadgeCheck },
    { label: 'Open reports & complaints', count: o.openReports, to: '/reports', icon: Flag },
  ];

  return (
    <>
      <PageHeader title={`Welcome back, ${admin?.fullName.split(' ')[0] ?? ''}`} description="Marketplace health at a glance. Figures refresh every minute." />

      {/* One hero figure per view: subscription revenue is the business headline. */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 mb-6 flex flex-col md:flex-row md:items-end justify-between gap-6" aria-labelledby="revenue-label">
        <div>
          <p id="revenue-label" className="text-sm font-medium text-slate-600">
            Subscription revenue, last 30 days
          </p>
          <p className="mt-1 text-5xl font-semibold text-slate-900 tracking-tight">{naira(o.revenueNaira.last30Days)}</p>
          <p className="mt-2 text-xs text-slate-500">
            {naira(o.revenueNaira.allTime)} all time · {compactNaira(o.revenueNaira.monthlyPlans)} from monthly plans ·{' '}
            {compactNaira(o.revenueNaira.annualPlans)} from annual plans
          </p>
        </div>
        <Link to="/payments" className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:text-emerald-800">
          View payments <ArrowRight className="w-4 h-4" />
        </Link>
      </section>

      <section aria-label="Key figures" className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatTile label="Registered users" value={compactNumber(o.totalUsers)} context={`${compactNumber(o.totalSellers)} sellers · ${compactNumber(o.totalBuyers)} buyers`} to="/users" />
        <StatTile label="New sign-ups, last 30 days" value={compactNumber(o.signupsLast30Days)} to="/users" />
        <StatTile label="Active subscriptions" value={compactNumber(o.activeSubscriptions)} context={`${compactNumber(o.expiredSubscriptions)} expired`} to="/users?role=seller" />
        <StatTile
          label="Live listings"
          value={compactNumber(o.activeProducts)}
          context={`${compactNumber(o.productsSold)} sold · ${compactNumber(o.suspendedProducts)} suspended`}
          to="/products?status=active"
        />
      </section>

      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden" aria-labelledby="attention-heading">
        <h2 id="attention-heading" className="px-5 py-3 border-b border-slate-200 text-sm font-bold text-slate-900">
          Needs attention
        </h2>
        <ul className="divide-y divide-slate-100">
          {attention.map((a) => (
            <li key={a.to}>
              <Link to={a.to} className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50">
                <span className="flex items-center gap-2.5 text-sm text-slate-800">
                  <a.icon className="w-4 h-4 text-slate-500" aria-hidden="true" />
                  {a.label}
                </span>
                <span className="flex items-center gap-2">
                  <span className={`text-sm font-semibold ${a.count > 0 ? 'text-amber-800' : 'text-slate-400'}`}>{a.count > 0 ? a.count : 'All clear'}</span>
                  <ArrowRight className="w-4 h-4 text-slate-400" aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-8">
        <Trends />
      </div>
    </>
  );
}
