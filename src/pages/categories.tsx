import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Check, Pencil, Plus, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Badge, filterInput, PageHeader, StatusIcons, TableCard, TableState, td, th } from '@/components/admin-ui';
import { api } from '@/lib/api';
import { useCan } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';

interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  active: boolean;
  sortOrder: number;
  productsCount: number;
}

export function CategoriesPage() {
  const can = useCan();
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ['categories'], queryFn: () => api<AdminCategory[]>('/admin/categories') });
  const [newName, setNewName] = useState('');
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);

  const invalidate = () => qc.invalidateQueries({ queryKey: ['categories'] });

  const create = useMutation({
    mutationFn: (name: string) => api('/admin/categories', { method: 'POST', body: { name, active: true } }),
    onSuccess: () => {
      setNewName('');
      toast.success('Category created');
      invalidate();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) => api(`/admin/categories/${id}`, { method: 'PATCH', body }),
    onSuccess: () => invalidate(),
    onError: (e) => toast.error(errorMessage(e)),
  });

  const items = data ?? [];

  // Swap sort orders with the neighbour (two PATCHes; the list re-sorts after refetch).
  const move = async (index: number, dir: -1 | 1) => {
    const a = items[index];
    const b = items[index + dir];
    if (!a || !b) return;
    const [ao, bo] = a.sortOrder === b.sortOrder ? [index + dir, index] : [b.sortOrder, a.sortOrder];
    await Promise.all([update.mutateAsync({ id: a.id, body: { sortOrder: ao } }), update.mutateAsync({ id: b.id, body: { sortOrder: bo } })]);
  };

  const submitNew = (e: FormEvent) => {
    e.preventDefault();
    if (newName.trim().length >= 2) create.mutate(newName.trim());
  };

  return (
    <>
      <PageHeader
        title="Categories"
        description="Shown to buyers in this order. Hidden categories disappear from browsing and can’t be chosen for new listings; existing listings keep them. Renaming keeps the URL slug stable."
      />
      {can.moderate && (
        <form onSubmit={submitNew} className="mb-4 flex gap-2">
          <input aria-label="New category name" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="New category name" maxLength={80} className={`${filterInput} w-72`} />
          <button type="submit" disabled={create.isPending || newName.trim().length < 2} className="h-9 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer">
            <Plus className="w-4 h-4" />
            Add category
          </button>
        </form>
      )}
      <TableCard>
        <thead className="bg-slate-50/70 border-b border-slate-200">
          <tr>
            <th className={th}>Order</th>
            <th className={th}>Name</th>
            <th className={th}>URL slug</th>
            <th className={`${th} text-right`}>Listings</th>
            <th className={th}>Visibility</th>
            <th className={`${th} text-right`}>Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          <TableState loading={isLoading} error={error} empty={items.length === 0} colSpan={6} />
          {items.map((c, i) => (
            <tr key={c.id}>
              <td className={td}>
                {can.moderate ? (
                  <div className="inline-flex gap-1">
                    <button type="button" disabled={i === 0 || update.isPending} onClick={() => move(i, -1)} aria-label={`Move ${c.name} up`} className="p-1 rounded border border-slate-200 disabled:opacity-30 cursor-pointer">
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" disabled={i === items.length - 1 || update.isPending} onClick={() => move(i, 1)} aria-label={`Move ${c.name} down`} className="p-1 rounded border border-slate-200 disabled:opacity-30 cursor-pointer">
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <span className="tabular-nums text-slate-500">{i + 1}</span>
                )}
              </td>
              <td className={td}>
                {editing?.id === c.id ? (
                  <form
                    className="flex gap-1"
                    onSubmit={(e) => {
                      e.preventDefault();
                      update.mutate({ id: c.id, body: { name: editing.name.trim() } }, { onSuccess: () => setEditing(null) });
                    }}
                  >
                    <input aria-label="Category name" autoFocus value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className={`${filterInput} w-56`} />
                    <button type="submit" aria-label="Save name" className="p-2 rounded-lg bg-emerald-600 text-white cursor-pointer">
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" aria-label="Cancel" onClick={() => setEditing(null)} className="p-2 rounded-lg border border-slate-200 cursor-pointer">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </form>
                ) : (
                  <span className="font-semibold text-slate-900">{c.name}</span>
                )}
              </td>
              <td className={`${td} font-mono text-xs text-slate-500`}>{c.slug}</td>
              <td className={`${td} text-right tabular-nums`}>{c.productsCount}</td>
              <td className={td}>
                {c.active ? (
                  <Badge tone="good" icon={StatusIcons.CheckCircle2}>
                    Visible
                  </Badge>
                ) : (
                  <Badge tone="neutral" icon={StatusIcons.CircleDashed}>
                    Hidden
                  </Badge>
                )}
              </td>
              <td className={`${td} text-right whitespace-nowrap`}>
                {can.moderate && (
                  <div className="inline-flex gap-2">
                    <button type="button" onClick={() => setEditing({ id: c.id, name: c.name })} className="h-8 px-2.5 text-xs font-semibold border border-slate-200 bg-white rounded-lg inline-flex items-center gap-1 cursor-pointer">
                      <Pencil className="w-3 h-3" />
                      Rename
                    </button>
                    <button
                      type="button"
                      disabled={update.isPending}
                      onClick={() => update.mutate({ id: c.id, body: { active: !c.active } })}
                      className="h-8 px-2.5 text-xs font-semibold border border-slate-200 bg-white rounded-lg cursor-pointer disabled:opacity-50"
                    >
                      {c.active ? 'Hide' : 'Show'}
                    </button>
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </TableCard>
    </>
  );
}
