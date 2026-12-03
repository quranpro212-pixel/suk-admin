export type PaidSubscriptionPlan = 'monthly' | 'annual';

export interface SubscriptionPlanDefinition {
  id: PaidSubscriptionPlan;
  label: string;
  /** Price in whole naira. */
  amountNaira: number;
  durationDays: number;
}

export const SUBSCRIPTION_PLANS: Record<PaidSubscriptionPlan, SubscriptionPlanDefinition> = {
  monthly: { id: 'monthly', label: 'Monthly Plan', amountNaira: 2_000, durationDays: 30 },
  annual: { id: 'annual', label: 'Annual Plan', amountNaira: 10_000, durationDays: 365 },
};

/** Upper bound for any listed price (naira). Keeps values well inside exact JS number range. */
export const MAX_PRICE_NAIRA = 100_000_000_000;

export const MAX_PRODUCT_IMAGES = 8;
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const ALLOWED_DOCUMENT_MIME_TYPES = [...ALLOWED_IMAGE_MIME_TYPES, 'application/pdf'] as const;

export const IMAGE_UPLOAD_PURPOSES = ['product', 'avatar', 'logo', 'review', 'chat'] as const;
export type ImageUploadPurpose = (typeof IMAGE_UPLOAD_PURPOSES)[number];
