/** Auto-compacting figures for stat tiles: 1,284 / 12.9K / 4.2M. */
export function compactNumber(n: number): string {
  return Math.abs(n) < 10_000
    ? n.toLocaleString('en-NG')
    : new Intl.NumberFormat('en-NG', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
}

export function compactNaira(n: number): string {
  return `₦${compactNumber(n)}`;
}

export function naira(n: number): string {
  return `₦${Math.round(n).toLocaleString('en-NG')}`;
}

export function dateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-NG', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function date(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function storefrontUrl(path: string): string {
  const base = import.meta.env.VITE_STOREFRONT_URL ?? 'http://localhost:3100';
  return new URL(path, base).toString();
}
