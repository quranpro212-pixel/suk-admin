import { useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

/**
 * Small, dependency-free column chart for the admin overview.
 * Specs: columns ≤ 24px with a 4px rounded top and square base, a 2px surface gap between
 * stacked segments, hairline solid gridlines, one y-axis. Hover anywhere in a column's band
 * (or use ←/→ when focused) shows one tooltip listing every series for that period.
 */
export interface ChartSeries {
  key: string;
  name: string;
  /** CSS colour for the marks (never used for text). */
  color: string;
}

export interface ChartDatum {
  label: string;
  /** Long label for the tooltip/table, e.g. "Mon 1 Dec 2026". */
  fullLabel: string;
  values: Record<string, number>;
}

const W = 640;
const H = 200;
const PAD = { top: 10, right: 8, bottom: 24, left: 44 };

function niceMax(v: number): number {
  if (v <= 0) return 4;
  const pow = 10 ** Math.floor(Math.log10(v));
  const n = v / pow;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return step * pow;
}

/** Path for a column with a rounded top (r) and a square base. */
function columnPath(x: number, y: number, w: number, h: number, r: number) {
  if (h <= 0) return '';
  const rr = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`;
}

export function ColumnChart({
  data,
  series,
  format,
  axisFormat = format,
  label,
}: {
  data: ChartDatum[];
  series: ChartSeries[];
  format: (n: number) => string;
  axisFormat?: (n: number) => string;
  /** Accessible name for the chart. */
  label: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const ref = useRef<SVGSVGElement>(null);
  const tipId = useId();

  const { max, ticks } = useMemo(() => {
    const totals = data.map((d) => series.reduce((a, s) => a + (d.values[s.key] ?? 0), 0));
    const m = niceMax(Math.max(0, ...totals));
    return { max: m, ticks: [0, m / 2, m] };
  }, [data, series]);

  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const band = plotW / Math.max(1, data.length);
  const colW = Math.min(24, band * 0.62);
  const y = (v: number) => PAD.top + plotH - (v / max) * plotH;
  // Label only every nth column so x labels never collide.
  const every = Math.ceil(data.length / 8);

  const indexAt = (e: PointerEvent<SVGSVGElement>) => {
    const rect = ref.current!.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W - PAD.left;
    const i = Math.floor(x / band);
    return i >= 0 && i < data.length ? i : null;
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      setActive((a) => {
        const cur = a ?? (e.key === 'ArrowRight' ? -1 : data.length);
        return Math.max(0, Math.min(data.length - 1, cur + (e.key === 'ArrowRight' ? 1 : -1)));
      });
    } else if (e.key === 'Escape') setActive(null);
  };

  const d = active !== null ? data[active] : null;
  const tipLeftPct = active !== null ? ((PAD.left + band * (active + 0.5)) / W) * 100 : 0;

  return (
    <div className="relative">
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto block outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
        role="img"
        aria-label={`${label}. Use left and right arrow keys to read each period.`}
        aria-describedby={d ? tipId : undefined}
        tabIndex={0}
        onPointerMove={(e) => setActive(indexAt(e))}
        onPointerLeave={() => setActive(null)}
        onKeyDown={onKey}
        onBlur={() => setActive(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="#e5e7eb" strokeWidth={1} />
            <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-slate-500" fontSize={11}>
              {axisFormat(t)}
            </text>
          </g>
        ))}

        {active !== null && <rect x={PAD.left + band * active} y={PAD.top} width={band} height={plotH} fill="#f1f5f9" />}

        {data.map((datum, i) => {
          const x = PAD.left + band * i + (band - colW) / 2;
          let base = 0;
          const segs = series.map((s, si) => {
            const v = datum.values[s.key] ?? 0;
            const top = base + v;
            const yTop = y(top);
            const yBase = y(base);
            base = top;
            if (v <= 0) return null;
            const isTop = series.slice(si + 1).every((n) => (datum.values[n.key] ?? 0) <= 0);
            // 2px surface gap between stacked segments (taken from the lower segment's top).
            const gap = isTop ? 0 : 2;
            const h = Math.max(0, yBase - yTop - gap);
            return isTop ? (
              <path key={s.key} d={columnPath(x, yTop, colW, yBase - yTop, 4)} fill={s.color} />
            ) : (
              <rect key={s.key} x={x} y={yTop + gap} width={colW} height={h} fill={s.color} />
            );
          });
          return <g key={datum.fullLabel}>{segs}</g>;
        })}

        {data.map((datum, i) =>
          // Count back from the newest column so it is always labelled and spacing stays even.
          (data.length - 1 - i) % every === 0 ? (
            <text key={datum.fullLabel} x={PAD.left + band * (i + 0.5)} y={H - 6} textAnchor="middle" className="fill-slate-500" fontSize={11}>
              {datum.label}
            </text>
          ) : null,
        )}
        <line x1={PAD.left} x2={W - PAD.right} y1={y(0)} y2={y(0)} stroke="#cbd5e1" strokeWidth={1} />
      </svg>

      {d && (
        <div
          id={tipId}
          role="status"
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 min-w-36 bg-white border border-slate-200 shadow-lg rounded-lg px-3 py-2 text-xs"
          style={{ left: `clamp(72px, ${tipLeftPct}%, calc(100% - 72px))` }}
        >
          <p className="text-slate-500 mb-1">{d.fullLabel}</p>
          {series.map((s) => (
            <p key={s.key} className="flex items-center gap-2 whitespace-nowrap">
              <span className="inline-block w-3 h-0.5 rounded" style={{ background: s.color }} aria-hidden="true" />
              <span className="font-semibold text-slate-900 tabular-nums">{format(d.values[s.key] ?? 0)}</span>
              <span className="text-slate-500">{s.name}</span>
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

/** Legend for 2+ series (a single series is named by the card title). */
export function ChartLegend({ series }: { series: ChartSeries[] }) {
  if (series.length < 2) return null;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
      {series.map((s) => (
        <li key={s.key} className="inline-flex items-center gap-1.5">
          <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: s.color }} aria-hidden="true" />
          {s.name}
        </li>
      ))}
    </ul>
  );
}
