export interface DiscountCandidate {
  status: string;
  sellingPrice: number;
  discountPrice?: number | null;
  discountStartDate?: string | null;
  discountEndDate?: string | null;
}

export function isDiscountActive(product: DiscountCandidate, nowMs = Date.now()): boolean {
  if (product.status !== 'active') return false;
  if (!product.discountPrice || product.discountPrice >= product.sellingPrice) return false;
  if (!product.discountStartDate || !product.discountEndDate) return false;
  const start = Date.parse(product.discountStartDate);
  const end = Date.parse(product.discountEndDate);
  if (Number.isNaN(start) || Number.isNaN(end)) return false;
  return nowMs >= start && nowMs <= end;
}

/** Price a buyer pays right now (discount price while a discount is live). */
export function effectivePrice(product: DiscountCandidate, nowMs = Date.now()): number {
  return isDiscountActive(product, nowMs) && product.discountPrice
    ? product.discountPrice
    : product.sellingPrice;
}

export function formatNaira(amount: number): string {
  return `₦${Math.round(amount).toLocaleString('en-NG')}`;
}

export function getDiscountCountdown(endDateIso?: string | null, nowMs = Date.now()): string | null {
  if (!endDateIso) return null;
  const diff = Date.parse(endDateIso) - nowMs;
  if (Number.isNaN(diff) || diff <= 0) return null;
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const mins = Math.floor((diff % 3_600_000) / 60_000);
  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${mins}m left`;
  return `${mins}m left`;
}

/**
 * Normalises Nigerian phone numbers to international digits (234XXXXXXXXXX).
 * Returns null when the input is not a plausible Nigerian mobile number.
 */
export function normalizeNigerianPhone(raw: string): string | null {
  const digits = raw.replace(/[^0-9]/g, '');
  let national: string;
  if (digits.startsWith('234')) national = digits.slice(3);
  else if (digits.startsWith('0')) national = digits.slice(1);
  else national = digits;
  if (!/^[789][01]\d{8}$/.test(national)) return null;
  return `234${national}`;
}

export function buildWhatsAppUrl(rawPhone: string, productTitle?: string): string {
  const normalized = normalizeNigerianPhone(rawPhone) ?? rawPhone.replace(/[^0-9]/g, '');
  const message = productTitle
    ? `Hello, I saw your ${productTitle} on SUK Marketplace. Is it still available?`
    : 'Hello, I found your shop on SUK Marketplace and would like to make an enquiry.';
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'shop'
  );
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });
}

export * from './safety';
