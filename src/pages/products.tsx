import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Star } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import type { Paginated, SellerProductDto } from '@/shared';
import { Badge, ConfirmDialog, filterInput, PageHeader, Pager, SearchInput, StatusIcons, TableCard, TableState, td, th, useUrlState } from '@/components/admin-ui';
import { api } from '@/lib/api';
import { useCan } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';
import { date, naira, storefrontUrl } from '@/lib/format';

type AdminProduct = SellerProductDto & { suspendedReason: string | null; flagReason: string | null; flaggedAt: string | null };

function StatusBadge({ p }: { p: AdminProduct }) {
  if (p.status === 'suspended')
    return (
      <Badge tone="critical" icon={StatusIcons.Ban}>
        Suspended
      </Badge>
    );
  if (p.status === 'sold')
    return (
      <Badge tone="neutral" icon={StatusIcons.CheckCircle2}>
        Sold
      </Badge>
    );
  return (
    <Badge tone="good" icon={StatusIcons.CheckCircle2}>
      Active
    </Badge>
  );
}

export function ProductsPage() {
  const can = useCan();
  const qc = useQueryClient();
  const { values, page, set } = useUrlState(['q', 'status', 'sellerId', 'flagged'] as const);
  const { data, isLoading, error } = useQuery({
    queryKey: ['products', values, page],
    queryFn: () => api<Paginated<AdminProduct>>('/admin/products', { query: { ...values, page, pageSize: 25 } }),
    placeholderData: (prev) => prev,
  });
  const [moderating, setModerating] = useState<AdminProduct | null>(null);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['products'] });
    qc.invalidateQueries({ queryKey: ['overview'] });
  };

  const sponsor = useMutation({
    mutationFn: (p: AdminProduct) => api(`/admin/products/${p.id}/sponsored`, { method: 'POST', body: { sponsored: !p.sponsored } }),
    onSuccess: (_r, p) => {
      toast.success(p.sponsored ? 'Removed from sponsored placements' : 'Listing is now sponsored');
      refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <>
      <PageHeader title="Listings" description="Moderate products across the marketplace. Suspending a listing hides it and notifies the seller." />
      <TableCard
        toolbar={
          <>
            <SearchInput label="Search listings" placeholder="Search by title…" value={values.q} onChange={(q) => set({ q })} />
            <select aria-label="Status" value={values.status} onChange={(e) => set({ status: e.target.value })} className={filterInput}>
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="sold">Sold</option>
              <option value="suspended">Suspended</option>
            </select>
            <label className="h-9 px-3 inline-flex items-center gap-2 text-xs font-semibold border border-slate-200 rounded-lg bg-white cursor-pointer">
              <input
                type="checkbox"
                checked={values.flagged === 'true'}
                onChange={(e) => set({ flagged: e.target.checked ? 'true' : '' })}
                className="w-4 h-4 accent-emerald-600"
              />
              Flagged by automatic checks
            </label>
            {values.sellerId && (
              <button type="button" onClick={() => set({ sellerId: '' })} className="h-9 px-3 text-xs font-semibold border border-slate-200 rounded-lg bg-slate-50 cursor-pointer">
                One seller only · clear
              </button>
            )}
          </>
        }
        footer={data && <Pager page={data.page} totalPages={data.totalPages} total={data.total} onPage={(p) => set({ page: String(p) })} />}
      >
        <thead className="bg-slate-50/70 border-b border-slate-200">
          <tr>
            <th className={th}>Listing</th>
            <th className={th}>Seller</th>
            <th className={`${th} text-right`}>Price</th>
            <th className={`${th} text-right`}>Views</th>
            <th className={th}>Status</th>
            <th className={th}>Listed</th>
            <th className={`${th} text-right`}>Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          <TableState loading={isLoading} error={error} empty={data?.items.length === 0} emptyText="No listings match these filters." colSpan={7} />
          {data?.items.map((p) => (
            <tr key={p.id} className="hover:bg-slate-50/60">
              <td className={td}>
                <div className="flex items-center gap-3">
                  {p.imageUrls[0] ? (
                    <img src={p.imageUrls[0]} alt="" loading="lazy" className="w-12 h-9 rounded object-cover border border-slate-200 shrink-0" />
                  ) : (
                    <div className="w-12 h-9 rounded bg-slate-100 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <a
                      href={storefrontUrl(`/product/${p.id}/${p.slug}`)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-slate-900 hover:text-emerald-700 inline-flex items-center gap-1 max-w-[280px]"
                    >
                      <span className="truncate">{p.title}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                    </a>
                    <p className="text-xs text-slate-500">
                      {p.category.name} · {p.lga}, {p.state}
                      {p.sponsored && ' · Sponsored'}
                    </p>
                  </div>
                </div>
              </td>
              <td className={td}>
                <Link to={`/users/${p.seller.id}`} className="text-sm text-slate-800 hover:text-emerald-700">
                  {p.seller.businessName}
                </Link>
              </td>
              <td className={`${td} text-right tabular-nums whitespace-nowrap`}>{naira(p.effectivePrice)}</td>
              <td className={`${td} text-right tabular-nums`}>{p.viewsCount}</td>
              <td className={td}>
                <StatusBadge p={p} />
                {p.pausedAt && p.status === 'active' && (
                  <p className="text-[11px] text-slate-500 mt-1">Paused by seller</p>
                )}
                {p.suspendedReason && <p className="text-[11px] text-slate-500 mt-1 max-w-[200px]">{p.suspendedReason}</p>}
                {p.flaggedAt && (
                  <div className="mt-1.5 max-w-[240px]">
                    <Badge tone="warning" icon={StatusIcons.AlertTriangle}>
                      Flagged
                    </Badge>
                    {p.flagReason && <p className="text-[11px] text-slate-600 mt-1">{p.flagReason}</p>}
                  </div>
                )}
              </td>
              <td className={`${td} text-xs text-slate-600 whitespace-nowrap`}>{date(p.createdAt)}</td>
              <td className={`${td} text-right whitespace-nowrap`}>
                {can.moderate && (
                  <div className="inline-flex gap-2">
                    {p.status === 'active' && (
                      <button
                        type="button"
                        disabled={sponsor.isPending}
                        onClick={() => sponsor.mutate(p)}
                        aria-pressed={p.sponsored}
                        className="h-8 px-2.5 text-xs font-semibold border border-slate-200 rounded-lg bg-white hover:border-amber-500 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Star className={`w-3.5 h-3.5 ${p.sponsored ? 'fill-amber-500 text-amber-500' : ''}`} />
                        {p.sponsored ? 'Unsponsor' : 'Sponsor'}
                      </button>
                    )}
                    {p.status !== 'sold' && (
                      <button
                        type="button"
                        onClick={() => setModerating(p)}
                        className={`h-8 px-2.5 text-xs font-semibold rounded-lg cursor-pointer ${
                          p.status === 'suspended' ? 'border border-slate-300 bg-white text-slate-800' : 'bg-red-600 hover:bg-red-700 text-white'
                        }`}
                      >
                        {p.status === 'suspended' ? 'Reinstate' : 'Suspend'}
                      </button>
                    )}
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </TableCard>

      {moderating && (
        <ConfirmDialog
          title={moderating.status === 'suspended' ? 'Reinstate listing' : 'Suspend listing'}
          message={
            moderating.status === 'suspended' ? (
              <>Make <strong>{moderating.title}</strong> visible to buyers again?</>
            ) : (
              <>
                Hide <strong>{moderating.title}</strong> from the marketplace? {moderating.seller.businessName} is notified with your reason and can’t edit the listing.
              </>
            )
          }
          confirmLabel={moderating.status === 'suspended' ? 'Reinstate' : 'Suspend listing'}
          danger={moderating.status !== 'suspended'}
          reasonLabel={moderating.status === 'suspended' ? undefined : 'Reason shown to the seller'}
          reasonRequired={moderating.status !== 'suspended'}
          onConfirm={async (reason) => {
            await api(`/admin/products/${moderating.id}/moderation`, {
              method: 'POST',
              body: { status: moderating.status === 'suspended' ? 'active' : 'suspended', reason: reason || undefined },
            });
            toast.success(moderating.status === 'suspended' ? 'Listing reinstated' : 'Listing suspended');
            refresh();
          }}
          onClose={() => setModerating(null)}
        />
      )}
    </>
  );
}
