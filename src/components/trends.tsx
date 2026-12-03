import { useQuery } from '@tanstack/react-query';
import { ArrowDownRight, ArrowUpRight, Minus, Table2 } from 'lucide-react';
import { useState } from 'react';
import type { AdminTrendPoint, AdminTrendRange, AdminTrendsDto, AdminTrendTotals } from '@/shared';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { compactNaira, compactNumber, naira } from '@/lib/format';
import { ChartLegend, ColumnChart, type ChartDatum, type ChartSeries } from './column-chart';
import { Alert, Spinner } from './ui';

// Validated categorical slots (light surface): 1 blue, 2 orange. Orange is < 3:1 on white,
// so every chart also offers a table view and the tooltip carries values as text.
const BLUE = '#257de0';
const ORANGE = '#f47230';

const RANGES: { id: AdminTrendRange; label: string }[] = [
  { id: '30d', label: 'Last 30 days' },
  { id: '90d', label: 'Last 90 days' },
  { id: '12m', label: 'Last 12 months' },
];

const PERIOD_WORD: Record<AdminTrendRange, string> = { '30d': 'previous 30 days', '90d': 'previous 90 days', '12m': 'previous 12 months' };

interface Metric {
  title: string;
  series: ChartSeries[];
  total: (t: AdminTrendTotals) => number;
  format: (n: number) => string;
  axis: (n: number) => string;
  context?: (t: AdminTrendTotals) => string;
}

const METRICS: Metric[] = [
  {
    title: 'Subscription revenue',
    series: [{ key: 'revenueNaira', name: 'Revenue', color: BLUE }],
    total: (t) => t.revenueNaira,
    format: naira,
    axis: compactNaira,
  },
  {
    title: 'New sign-ups',
    series: [
      { key: 'buyers', name: 'Buyers', color: BLUE },
      { key: 'sellers', name: 'Sellers', color: ORANGE },
    ],
    total: (t) => t.buyers + t.sellers,
    format: (n) => n.toLocaleString('en-NG'),
    axis: compactNumber,
    context: (t) => `${compactNumber(t.buyers)} buyers · ${compactNumber(t.sellers)} sellers`,
  },
  {
    title: 'New listings',
    series: [{ key: 'listings', name: 'Listings', color: BLUE }],
    total: (t) => t.listings,
    format: (n) => n.toLocaleString('en-NG'),
    axis: compactNumber,
  },
  {
    title: 'Sales recorded by sellers',
    series: [{ key: 'sales', name: 'Sales', color: BLUE }],
    total: (t) => t.sales,
    format: (n) => n.toLocaleString('en-NG'),
    axis: compactNumber,
    context: (t) => `${compactNumber(t.verifiedSales)} verified with a buyer account`,
  },
];

function labels(p: AdminTrendPoint, unit: AdminTrendsDto['unit']): { label: string; fullLabel: string } {
  const d = new Date(`${p.start}T12:00:00Z`);
  const opts = (o: Intl.DateTimeFormatOptions) => d.toLocaleDateString('en-NG', { timeZone: 'UTC', ...o });
  if (unit === 'month') return { label: opts({ month: 'short' }), fullLabel: opts({ month: 'long', year: 'numeric' }) };
  if (unit === 'week') return { label: opts({ day: 'numeric', month: 'short' }), fullLabel: `Week of ${opts({ day: 'numeric', month: 'long', year: 'numeric' })}` };
  return { label: opts({ day: 'numeric', month: 'short' }), fullLabel: opts({ weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }) };
}

function Delta({ now, before, range }: { now: number; before: number; range: AdminTrendRange }) {
  if (before === 0 && now === 0) return <span className="text-xs text-slate-500">No activity in either period</span>;
  if (before === 0) return <span className="text-xs text-slate-500">None in the {PERIOD_WORD[range]}</span>;
  const pct = Math.round(((now - before) / before) * 100);
  const Icon = pct > 0 ? ArrowUpRight : pct < 0 ? ArrowDownRight : Minus;
  const tone = pct > 0 ? 'text-emerald-700' : pct < 0 ? 'text-red-700' : 'text-slate-500';
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-semibold ${tone}`}>
      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
      {pct > 0 ? '+' : ''}
      {pct}% <span className="font-normal text-slate-500">vs {PERIOD_WORD[range]}</span>
    </span>
  );
}

function MetricCard({ m, data, range }: { m: Metric; data: AdminTrendsDto; range: AdminTrendRange }) {
  const [table, setTable] = useState(false);
  const chartData: ChartDatum[] = data.points.map((p) => ({
    ...labels(p, data.unit),
    values: Object.fromEntries(m.series.map((s) => [s.key, p[s.key as keyof AdminTrendPoint] as number])),
  }));
  const total = m.total(data.totals);

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3" aria-label={m.title}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-medium text-slate-600">{m.title}</h3>
          <p className="mt-0.5 text-2xl font-semibold text-slate-900 tabular-nums">{m.format(total)}</p>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
            <Delta now={total} before={m.total(data.previousTotals)} range={range} />
            {m.context && <span className="text-xs text-slate-500">{m.context(data.totals)}</span>}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setTable((t) => !t)}
          aria-pressed={table}
          className="shrink-0 h-8 px-2.5 text-xs font-medium border border-slate-200 rounded-lg inline-flex items-center gap-1 text-slate-600 hover:bg-slate-50 cursor-pointer"
        >
          <Table2 className="w-3.5 h-3.5" aria-hidden="true" /> {table ? 'Chart' : 'Table'}
        </button>
      </div>
      <ChartLegend series={m.series} />
      {table ? (
        <div className="max-h-56 overflow-y-auto border border-slate-100 rounded-lg">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 sticky top-0">
              <tr>
                <th className="text-left font-semibold text-slate-600 px-3 py-1.5">Period</th>
                {m.series.map((s) => (
                  <th key={s.key} className="text-right font-semibold text-slate-600 px-3 py-1.5">
                    {s.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[...chartData].reverse().map((d) => (
                <tr key={d.fullLabel}>
                  <td className="px-3 py-1.5 text-slate-700">{d.fullLabel}</td>
                  {m.series.map((s) => (
                    <td key={s.key} className="px-3 py-1.5 text-right tabular-nums text-slate-900">
                      {m.format(d.values[s.key] ?? 0)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <ColumnChart data={chartData} series={m.series} format={m.format} axisFormat={m.axis} label={`${m.title}, ${RANGES.find((r) => r.id === range)?.label.toLowerCase()}`} />
      )}
    </section>
  );
}

/** Trend charts with one date-range control above them that scopes all four. */
export function Trends() {
  const [range, setRange] = useState<AdminTrendRange>('30d');
  const { data, error, isLoading, isFetching } = useQuery({
    queryKey: ['admin-trends', range],
    queryFn: () => api<AdminTrendsDto>('/admin/analytics/trends', { query: { range } }),
    placeholderData: (prev) => prev,
    staleTime: 60_000,
  });

  return (
    <section aria-labelledby="trends-heading" className="mb-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="trends-heading" className="text-base font-bold text-slate-900">
          Trends
        </h2>
        <div role="radiogroup" aria-label="Date range" className="inline-flex p-1 bg-slate-100 rounded-lg">
          {RANGES.map((r) => (
            <button
              key={r.id}
              type="button"
              role="radio"
              aria-checked={range === r.id}
              onClick={() => setRange(r.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${range === r.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>
      {error ? (
        <Alert>{errorMessage(error)}</Alert>
      ) : isLoading || !data ? (
        <div className="py-16 flex justify-center text-slate-400">
          <Spinner className="w-5 h-5" />
        </div>
      ) : (
        // Refetch keeps the frame: previous render stays, dimmed, until new data lands.
        <div className={`grid grid-cols-1 xl:grid-cols-2 gap-4 suk-transition ${isFetching ? 'opacity-60' : ''}`}>
          {METRICS.map((m) => (
            <MetricCard key={m.title} m={m} data={data} range={range} />
          ))}
        </div>
      )}
    </section>
  );
}
