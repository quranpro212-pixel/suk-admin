import { AlertTriangle, Ban, CheckCircle2, CircleDashed, Clock, ShieldCheck, XCircle, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { errorMessage } from '@/lib/errors';
import { Alert, Modal, Spinner } from './ui';

export const filterInput = 'h-9 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600';

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">{title}</h1>
        {description && <p className="text-sm text-slate-600 mt-0.5">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/**
 * Stat tile (figure contract): sentence-case label, value in the UI sans with proportional
 * figures (no tabular-nums at display size), optional context line, optional link.
 */
export function StatTile({ label, value, context, to }: { label: string; value: string; context?: ReactNode; to?: string }) {
  const body = (
    <>
      <p className="text-xs font-medium text-slate-600">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-slate-900">{value}</p>
      {context && <p className="mt-1 text-xs text-slate-500">{context}</p>}
    </>
  );
  const cls = 'block bg-white border border-slate-200 rounded-xl p-4';
  return to ? (
    <Link to={to} className={`${cls} hover:border-emerald-600 suk-transition`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

type Tone = 'good' | 'warning' | 'critical' | 'neutral' | 'info';

const TONES: Record<Tone, string> = {
  good: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  warning: 'bg-amber-50 text-amber-900 border-amber-200',
  critical: 'bg-red-50 text-red-800 border-red-200',
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  info: 'bg-sky-50 text-sky-900 border-sky-200',
};

/** Status always ships with an icon + text label, never colour alone. */
export function Badge({ tone, icon: Icon, children }: { tone: Tone; icon?: LucideIcon; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-md border whitespace-nowrap ${TONES[tone]}`}>
      {Icon && <Icon className="w-3 h-3" aria-hidden="true" />}
      {children}
    </span>
  );
}

export const StatusIcons = { CheckCircle2, AlertTriangle, XCircle, Clock, Ban, ShieldCheck, CircleDashed };

export function TableState({ loading, error, empty, emptyText = 'Nothing to show.', colSpan }: { loading: boolean; error: unknown; empty: boolean; emptyText?: string; colSpan: number }) {
  if (!loading && !error && !empty) return null;
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-10 text-center text-sm text-slate-500">
        {loading ? (
          <span className="inline-flex items-center gap-2">
            <Spinner /> Loading…
          </span>
        ) : error ? (
          <span className="text-red-700">{errorMessage(error)}</span>
        ) : (
          emptyText
        )}
      </td>
    </tr>
  );
}

export const th = 'py-2.5 px-4 text-xs font-semibold text-slate-500 text-left whitespace-nowrap';
export const td = 'py-3 px-4 text-sm align-middle';

export function TableCard({ children, toolbar, footer }: { children: ReactNode; toolbar?: ReactNode; footer?: ReactNode }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      {toolbar && <div className="p-3 border-b border-slate-200 flex flex-wrap items-center gap-2">{toolbar}</div>}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">{children}</table>
      </div>
      {footer}
    </div>
  );
}

/** Search box that updates the URL 300ms after typing stops (one request, not one per key). */
export function SearchInput({ value, onChange, placeholder, label }: { value: string; onChange: (v: string) => void; placeholder: string; label: string }) {
  const [draft, setDraft] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => setDraft(value), [value]);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);
  return (
    <input
      type="search"
      aria-label={label}
      placeholder={placeholder}
      value={draft}
      onChange={(e) => {
        const v = e.target.value;
        setDraft(v);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => onChange(v.trim()), 300);
      }}
      className={`${filterInput} w-72 max-w-full`}
    />
  );
}

/** Filters/paging live in the URL so admins can share and bookmark exact views. */
export function useUrlState<K extends string>(keys: readonly K[]) {
  const [params, setParams] = useSearchParams();
  const values = Object.fromEntries(keys.map((k) => [k, params.get(k) ?? ''])) as Record<K, string>;
  const page = Math.max(1, Number(params.get('page')) || 1);
  const set = (patch: Partial<Record<K | 'page', string>>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch) as [string, string | undefined][]) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    if (!('page' in patch)) next.delete('page'); // any filter change resets paging
    setParams(next, { replace: true });
  };
  return { values, page, set };
}

export function Pager({ page, totalPages, total, onPage }: { page: number; totalPages: number; total: number; onPage: (p: number) => void }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-slate-200 text-xs text-slate-600">
      <span>
        <span className="tabular-nums">{total.toLocaleString('en-NG')}</span> total
      </span>
      <div className="flex items-center gap-2">
        <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} className="h-8 px-3 border border-slate-200 rounded-lg bg-white disabled:opacity-40 cursor-pointer">
          Previous
        </button>
        <span className="tabular-nums">
          {page} / {Math.max(1, totalPages)}
        </span>
        <button type="button" disabled={page >= totalPages} onClick={() => onPage(page + 1)} className="h-8 px-3 border border-slate-200 rounded-lg bg-white disabled:opacity-40 cursor-pointer">
          Next
        </button>
      </div>
    </div>
  );
}



/**
 * Confirmation for consequential actions. When `reasonLabel` is set, a reason is collected
 * (it is stored in the audit log and, where relevant, sent to the affected user).
 */
export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  danger = false,
  reasonLabel,
  reasonRequired = false,
  onConfirm,
  onClose,
}: {
  title: string;
  message: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  reasonLabel?: string;
  reasonRequired?: boolean;
  onConfirm: (reason: string) => Promise<unknown>;
  onClose: () => void;
}) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onConfirm(reason.trim());
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Modal title={title} onClose={() => !busy && onClose()}>
      <form onSubmit={submit} className="space-y-4">
        <div className="text-sm text-slate-700">{message}</div>
        {reasonLabel && (
          <label className="block">
            <span className="block text-xs font-medium text-slate-700 mb-1">
              {reasonLabel}
              {reasonRequired ? ' *' : ' (optional)'}
            </span>
            <textarea
              rows={3}
              maxLength={500}
              required={reasonRequired}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full p-3 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </label>
        )}
        {error && <Alert>{error}</Alert>}
        <div className="flex gap-2">
          <button type="button" disabled={busy} onClick={onClose} className="flex-1 h-10 border border-slate-200 text-slate-700 text-sm font-medium rounded-lg cursor-pointer">
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy || (reasonRequired && !reason.trim())}
            className={`flex-1 h-10 text-white text-sm font-semibold rounded-lg cursor-pointer disabled:opacity-50 ${danger ? 'bg-red-600 hover:bg-red-700' : 'bg-emerald-600 hover:bg-emerald-700'}`}
          >
            {busy ? 'Working…' : confirmLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
}
