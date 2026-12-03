import { useQuery } from '@tanstack/react-query';
import {
  BadgeCheck,
  CreditCard,
  Flag,
  FolderTree,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Package,
  ScrollText,
  ShieldCheck,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Navigate, NavLink, Outlet, useLocation } from 'react-router';
import type { AdminOverviewDto } from '@/shared';
import { LogoMark } from '@/components/logo';
import { TwoFactorEnrolment } from '@/components/two-factor';
import { Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { ROLE_LABEL, useAdminAuth, useCan } from '@/lib/auth';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  show: (can: ReturnType<typeof useCan>) => boolean;
  badge?: (o: AdminOverviewDto) => number;
}

const NAV: NavItem[] = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, show: () => true },
  { to: '/verifications', label: 'Verifications', icon: BadgeCheck, show: () => true, badge: (o) => o.pendingVerifications },
  { to: '/reports', label: 'Reports', icon: Flag, show: () => true, badge: (o) => o.openReports },
  { to: '/users', label: 'Users & sellers', icon: Users, show: () => true },
  { to: '/products', label: 'Listings', icon: Package, show: () => true },
  { to: '/categories', label: 'Categories', icon: FolderTree, show: () => true },
  { to: '/payments', label: 'Payments', icon: CreditCard, show: () => true },
  { to: '/admins', label: 'Admin accounts', icon: ShieldCheck, show: (c) => c.superAdmin },
  { to: '/audit-log', label: 'Audit log', icon: ScrollText, show: (c) => c.superAdmin },
  { to: '/security', label: 'My security', icon: KeyRound, show: () => true },
];

export function useOverview() {
  return useQuery({ queryKey: ['overview'], queryFn: () => api<AdminOverviewDto>('/admin/overview'), refetchInterval: 60_000 });
}

export function RequireAdmin() {
  const { status } = useAdminAuth();
  const location = useLocation();
  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500" aria-busy="true">
        <Spinner className="w-6 h-6" />
      </div>
    );
  }
  if (status === 'anonymous') return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <TwoFactorGate />;
}

/**
 * When the API requires 2FA and this admin hasn't enrolled, nothing else is reachable
 * (the API refuses with TWO_FACTOR_SETUP_REQUIRED too), so show enrolment full screen.
 */
function TwoFactorGate() {
  const { admin, reloadAdmin, logout } = useAdminAuth();
  if (!admin?.twoFactorSetupRequired) return <AppShell />;
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#360714]">
      <div className="w-full max-w-lg bg-white rounded-xl shadow-xl overflow-hidden">
        <div className="px-6 py-5 bg-[#420818] border-b-2 border-amber-400">
          <p className="text-lg font-extrabold text-amber-300 flex items-center gap-2.5">
            <Lock className="w-5 h-5" aria-hidden="true" /> Secure your admin account
          </p>
          <p className="text-xs text-[#DFC99B] mt-1.5">
            Two-factor authentication is required for all SUK staff. You’ll enter a code from your phone each time you sign in.
          </p>
        </div>
        <div className="p-6">
          <TwoFactorEnrolment onComplete={reloadAdmin} />
          <button type="button" onClick={logout} className="mt-4 w-full text-xs text-slate-500 hover:text-slate-800 cursor-pointer">
            Sign out and do this later
          </button>
        </div>
      </div>
    </div>
  );
}

function AppShell() {
  const { admin, logout } = useAdminAuth();
  const can = useCan();
  const overview = useOverview();
  const [open, setOpen] = useState(false);
  const location = useLocation();

  useEffect(() => setOpen(false), [location.pathname]);

  const nav = (
    <nav className="flex-1 px-3 py-4 space-y-0.5" aria-label="Admin">
      {NAV.filter((n) => n.show(can)).map((n) => {
        const count = overview.data && n.badge ? n.badge(overview.data) : 0;
        return (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.to === '/'}
            className={({ isActive }) =>
              `flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm font-medium suk-transition ${
                isActive ? 'bg-amber-400 text-[#2E0510]' : 'text-[#F5E6C8] hover:bg-white/10'
              }`
            }
          >
            <span className="flex items-center gap-2.5">
              <n.icon className="w-4 h-4" aria-hidden="true" />
              {n.label}
            </span>
            {count > 0 && (
              <span className="text-[11px] font-bold tabular-nums bg-[#2E0510] text-amber-200 px-1.5 py-0.5 rounded" aria-label={`${count} pending`}>
                {count}
              </span>
            )}
          </NavLink>
        );
      })}
    </nav>
  );

  const sidebar = (
    <div className="h-full flex flex-col bg-[#360714] border-r-2 border-amber-400/70">
      <div className="px-5 h-16 flex items-center justify-between border-b border-white/10">
        <span className="inline-flex items-center gap-2.5">
          <LogoMark size={32} title={null} />
          <span className="text-lg font-extrabold tracking-tight text-amber-300">
            SUK <span className="text-[#F5E6C8] font-semibold">Admin</span>
          </span>
        </span>
        <button type="button" onClick={() => setOpen(false)} className="lg:hidden p-1.5 text-amber-200" aria-label="Close menu">
          <X className="w-5 h-5" />
        </button>
      </div>
      {nav}
      <div className="px-4 py-4 border-t border-white/10 text-xs text-[#DFC99B] space-y-2">
        <div>
          <p className="font-semibold text-white truncate">{admin?.fullName}</p>
          <p className="truncate">
            {admin?.email} · {admin ? ROLE_LABEL[admin.role] : ''}
          </p>
        </div>
        <button type="button" onClick={logout} className="inline-flex items-center gap-1.5 text-amber-200 hover:text-amber-100 font-semibold cursor-pointer">
          <LogOut className="w-3.5 h-3.5" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="hidden lg:block sticky top-0 h-screen">{sidebar}</aside>
      {open && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div className="w-64">{sidebar}</div>
          <button type="button" className="flex-1 bg-slate-900/50" aria-label="Close menu" onClick={() => setOpen(false)} />
        </div>
      )}
      <div className="min-w-0">
        <header className="lg:hidden h-14 px-4 flex items-center gap-3 bg-[#420818] text-amber-300">
          <button type="button" onClick={() => setOpen(true)} aria-label="Open menu" className="p-1.5">
            <Menu className="w-5 h-5" />
          </button>
          <span className="inline-flex items-center gap-2 font-extrabold">
            <LogoMark size={26} title={null} />
            SUK Admin
          </span>
        </header>
        <main className="p-4 sm:p-6 lg:p-8 max-w-[1400px]">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
