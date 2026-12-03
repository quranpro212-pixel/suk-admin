import { z } from 'zod';
import { isValidLga, isValidState } from '../constants/locations';
import { MAX_PRICE_NAIRA, MAX_PRODUCT_IMAGES } from '../constants/plans';
import { normalizeNigerianPhone } from '../utils/index';

/* ----------------------------------------------------------------------------
 * Primitives
 * ------------------------------------------------------------------------- */

const trimmed = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .min(min, `${label} must be at least ${min} characters`)
    .max(max, `${label} must be at most ${max} characters`);

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address'));

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters')
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/[0-9]/, 'Password must contain a number');

export const phoneSchema = z
  .string()
  .trim()
  .transform((value, ctx) => {
    const normalized = normalizeNigerianPhone(value);
    if (!normalized) {
      ctx.addIssue({ code: 'custom', message: 'Enter a valid Nigerian mobile number' });
      return z.NEVER;
    }
    return normalized;
  });

const priceSchema = z.coerce
  .number()
  .positive('Price must be greater than 0')
  .max(MAX_PRICE_NAIRA, 'Price is too large');

const idSchema = z.string().trim().min(1).max(64);

/** Validates a state + LGA pair against the official Nigeria location list. */
const withLocation = <T extends z.ZodRawShape>(shape: T) =>
  z
    .object({ ...shape, state: z.string().trim(), lga: z.string().trim() })
    .superRefine((raw, ctx) => {
      // Generic shape inference can't see the merged keys; they are guaranteed above.
      const val = raw as unknown as { state: string; lga: string };
      if (!isValidState(val.state)) {
        ctx.addIssue({ code: 'custom', path: ['state'], message: 'Select a valid Nigerian state' });
      } else if (!isValidLga(val.state, val.lga)) {
        ctx.addIssue({ code: 'custom', path: ['lga'], message: 'Select a valid LGA for the chosen state' });
      }
    });

/* ----------------------------------------------------------------------------
 * Pagination
 * ------------------------------------------------------------------------- */

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(24),
});
export type PaginationInput = z.infer<typeof paginationSchema>;

/* ----------------------------------------------------------------------------
 * Auth
 * ------------------------------------------------------------------------- */

const registerBase = {
  fullName: trimmed(2, 100, 'Full name'),
  email: emailSchema,
  password: passwordSchema,
  phoneNumber: phoneSchema,
  whatsappNumber: phoneSchema.optional(),
};

export const registerBuyerSchema = withLocation({
  ...registerBase,
  role: z.literal('buyer'),
});

export const registerSellerSchema = withLocation({
  ...registerBase,
  role: z.literal('seller'),
  businessName: trimmed(2, 80, 'Business name'),
  shopAddress: trimmed(5, 200, 'Shop address'),
  gpsLat: z.number().min(-90).max(90).optional(),
  gpsLng: z.number().min(-180).max(180).optional(),
});

export const registerSchema = z.discriminatedUnion('role', [registerBuyerSchema, registerSellerSchema]);
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required').max(128),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: passwordSchema,
});
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

/* ----------------------------------------------------------------------------
 * Profiles
 * ------------------------------------------------------------------------- */

export const updateProfileSchema = z
  .object({
    fullName: trimmed(2, 100, 'Full name').optional(),
    phoneNumber: phoneSchema.optional(),
    whatsappNumber: phoneSchema.optional(),
    state: z.string().trim().optional(),
    lga: z.string().trim().optional(),
    profilePhotoUrl: z.url().nullable().optional(),
  })
  .superRefine((val, ctx) => {
    if ((val.state === undefined) !== (val.lga === undefined)) {
      ctx.addIssue({ code: 'custom', path: ['lga'], message: 'State and LGA must be updated together' });
    } else if (val.state !== undefined && val.lga !== undefined && !isValidLga(val.state, val.lga)) {
      ctx.addIssue({ code: 'custom', path: ['lga'], message: 'Select a valid LGA for the chosen state' });
    }
  });
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const updateSellerProfileSchema = z
  .object({
    businessName: trimmed(2, 80, 'Business name').optional(),
    shopAddress: trimmed(5, 200, 'Shop address').optional(),
    whatsappNumber: phoneSchema.optional(),
    state: z.string().trim().optional(),
    lga: z.string().trim().optional(),
    businessLogoUrl: z.url().nullable().optional(),
    gpsLat: z.number().min(-90).max(90).nullable().optional(),
    gpsLng: z.number().min(-180).max(180).nullable().optional(),
  })
  .superRefine((val, ctx) => {
    if ((val.state === undefined) !== (val.lga === undefined)) {
      ctx.addIssue({ code: 'custom', path: ['lga'], message: 'State and LGA must be updated together' });
    } else if (val.state !== undefined && val.lga !== undefined && !isValidLga(val.state, val.lga)) {
      ctx.addIssue({ code: 'custom', path: ['lga'], message: 'Select a valid LGA for the chosen state' });
    }
  });
export type UpdateSellerProfileInput = z.infer<typeof updateSellerProfileSchema>;

export const verificationRequestSchema = z.object({
  note: trimmed(10, 500, 'Verification note'),
  /** Private object keys returned by POST /uploads/verification-documents (never public URLs). */
  documentKeys: z
    .array(z.string().regex(/^verification\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+\.(jpg|png|webp|pdf)$/, 'Invalid document reference'))
    .min(1, 'Upload at least one document (CAC certificate or valid ID)')
    .max(5),
});
export type VerificationRequestInput = z.infer<typeof verificationRequestSchema>;

/* ----------------------------------------------------------------------------
 * Products
 * ------------------------------------------------------------------------- */

export const productConditionSchema = z.enum(['new', 'used']);
export const deliveryOptionSchema = z.enum(['pickup', 'delivery', 'pickup_and_delivery']);
export const productStatusSchema = z.enum(['active', 'sold', 'suspended']);

const discountFields = {
  discountPrice: priceSchema.nullable().optional(),
  discountStartDate: z.iso.datetime({ offset: true }).nullable().optional(),
  discountEndDate: z.iso.datetime({ offset: true }).nullable().optional(),
};

type DiscountShape = {
  sellingPrice?: number;
  discountPrice?: number | null;
  discountStartDate?: string | null;
  discountEndDate?: string | null;
};

function refineDiscount(val: DiscountShape, ctx: z.RefinementCtx) {
  if (val.discountPrice == null) return;
  if (val.sellingPrice !== undefined && val.discountPrice >= val.sellingPrice) {
    ctx.addIssue({ code: 'custom', path: ['discountPrice'], message: 'Discount price must be lower than the selling price' });
  }
  if (!val.discountStartDate || !val.discountEndDate) {
    ctx.addIssue({ code: 'custom', path: ['discountEndDate'], message: 'Discount start and end dates are required' });
    return;
  }
  if (Date.parse(val.discountEndDate) <= Date.parse(val.discountStartDate)) {
    ctx.addIssue({ code: 'custom', path: ['discountEndDate'], message: 'Discount end date must be after the start date' });
  }
}

export const createProductSchema = withLocation({
  title: trimmed(5, 140, 'Title'),
  categorySlug: z.string().trim().min(1, 'Select a category').max(80),
  description: trimmed(20, 5000, 'Description'),
  imageUrls: z.array(z.url()).min(1, 'Add at least one product image').max(MAX_PRODUCT_IMAGES),
  costPrice: priceSchema.nullable().optional(),
  sellingPrice: priceSchema,
  ...discountFields,
  condition: productConditionSchema,
  quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1').max(100_000),
  deliveryOption: deliveryOptionSchema,
}).superRefine(refineDiscount);
export type CreateProductInput = z.infer<typeof createProductSchema>;

export const updateProductSchema = z
  .object({
    title: trimmed(5, 140, 'Title').optional(),
    categorySlug: z.string().trim().min(1).max(80).optional(),
    description: trimmed(20, 5000, 'Description').optional(),
    imageUrls: z.array(z.url()).min(1).max(MAX_PRODUCT_IMAGES).optional(),
    costPrice: priceSchema.nullable().optional(),
    sellingPrice: priceSchema.optional(),
    ...discountFields,
    condition: productConditionSchema.optional(),
    quantity: z.coerce.number().int().min(0).max(100_000).optional(),
    deliveryOption: deliveryOptionSchema.optional(),
    state: z.string().trim().optional(),
    lga: z.string().trim().optional(),
  })
  .superRefine((val, ctx) => {
    refineDiscount(val, ctx);
    if ((val.state === undefined) !== (val.lga === undefined)) {
      ctx.addIssue({ code: 'custom', path: ['lga'], message: 'State and LGA must be updated together' });
    } else if (val.state !== undefined && val.lga !== undefined && !isValidLga(val.state, val.lga)) {
      ctx.addIssue({ code: 'custom', path: ['lga'], message: 'Select a valid LGA for the chosen state' });
    }
  });
export type UpdateProductInput = z.infer<typeof updateProductSchema>;

export const productSortSchema = z.enum(['relevance', 'newest', 'price_asc', 'price_desc', 'popular']);

export const productQuerySchema = paginationSchema.extend({
  q: z.string().trim().max(120).optional(),
  state: z.string().trim().max(60).optional(),
  lga: z.string().trim().max(80).optional(),
  category: z.string().trim().max(80).optional(),
  condition: productConditionSchema.optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  discounted: z.stringbool().optional(),
  /** Limit results to one shop (its shop slug), for search inside a shop page. */
  shop: z.string().trim().toLowerCase().max(80).optional(),
  /** Defaults to 'relevance' when there is a keyword, otherwise 'newest'. */
  sort: productSortSchema.optional(),
})
  .transform((v) => ({ ...v, sort: v.sort ?? (v.q?.trim() ? 'relevance' : 'newest') }));
export type ProductQueryInput = z.infer<typeof productQuerySchema>;

export const recommendationQuerySchema = z.object({
  state: z.string().trim().max(60).optional(),
  lga: z.string().trim().max(80).optional(),
  q: z.string().trim().max(120).optional(),
  batch: z.coerce.number().int().min(0).max(10_000).default(0),
  limit: z.coerce.number().int().min(1).max(24).default(8),
});
export type RecommendationQueryInput = z.infer<typeof recommendationQuerySchema>;

export const markSoldSchema = z.object({
  /** Optional buyer email; when it matches a registered buyer the sale counts as verified. */
  buyerEmail: emailSchema.optional(),
});
export type MarkSoldInput = z.infer<typeof markSoldSchema>;

/** Seller dashboard filter. 'paused' = hidden by the seller (status stays active). */
export const sellerListingFilterSchema = z.enum(['active', 'paused', 'sold', 'suspended']);
export type SellerListingFilter = z.infer<typeof sellerListingFilterSchema>;

export const MAX_BULK_LISTINGS = 100;

export const bulkListingActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.enum(['pause', 'resume', 'mark_sold', 'delete', 'end_discount']), ids: z.array(z.string().min(1).max(40)).min(1).max(MAX_BULK_LISTINGS) }),
  z.object({
    action: z.literal('discount'),
    ids: z.array(z.string().min(1).max(40)).min(1).max(MAX_BULK_LISTINGS),
    /** Percentage off the selling price. */
    percent: z.coerce.number().int().min(5, 'At least 5% off').max(90, 'At most 90% off'),
    /** How long the discount runs, starting now. */
    days: z.coerce.number().int().min(1).max(30),
  }),
]);
export type BulkListingActionInput = z.infer<typeof bulkListingActionSchema>;

/* ----------------------------------------------------------------------------
 * Reviews
 * ------------------------------------------------------------------------- */

export const createReviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: trimmed(5, 2000, 'Review'),
  imageUrl: z.url().optional(),
});
export type CreateReviewInput = z.infer<typeof createReviewSchema>;

export const reviewReplySchema = z.object({
  reply: trimmed(1, 1000, 'Reply'),
});
export type ReviewReplyInput = z.infer<typeof reviewReplySchema>;

/* ----------------------------------------------------------------------------
 * Messaging
 * ------------------------------------------------------------------------- */

export const startConversationSchema = z.object({
  productId: idSchema,
  text: trimmed(1, 2000, 'Message'),
});
export type StartConversationInput = z.infer<typeof startConversationSchema>;

export const sendMessageSchema = z
  .object({
    text: z.string().trim().max(2000).optional(),
    imageUrl: z.url().optional(),
  })
  .refine((v) => Boolean(v.text) || Boolean(v.imageUrl), { message: 'Message text or image is required' });
export type SendMessageInput = z.infer<typeof sendMessageSchema>;

/* ----------------------------------------------------------------------------
 * Reports
 * ------------------------------------------------------------------------- */

export const reportTargetTypeSchema = z.enum(['product', 'seller', 'user', 'complaint']);

export const createReportSchema = z.object({
  targetType: reportTargetTypeSchema,
  targetId: idSchema.optional(),
  reason: trimmed(3, 120, 'Reason'),
  details: trimmed(10, 2000, 'Details'),
});
export type CreateReportInput = z.infer<typeof createReportSchema>;

/* ----------------------------------------------------------------------------
 * Subscriptions & payments
 * ------------------------------------------------------------------------- */

export const initializeCheckoutSchema = z.object({
  plan: z.enum(['monthly', 'annual']),
});
export type InitializeCheckoutInput = z.infer<typeof initializeCheckoutSchema>;

/* ----------------------------------------------------------------------------
 * Admin
 * ------------------------------------------------------------------------- */

export const adminRoleSchema = z.enum(['super_admin', 'moderator', 'support']);

export const adminLoginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
  /** 6-digit authenticator code, or a recovery code, for admins with 2FA turned on. */
  otp: z.string().trim().max(32).optional(),
});

export const totpCodeSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code from your authenticator app'),
});
export type TotpCodeInput = z.infer<typeof totpCodeSchema>;

export const disableTwoFactorSchema = totpCodeSchema.extend({ password: z.string().min(1).max(128) });
export type DisableTwoFactorInput = z.infer<typeof disableTwoFactorSchema>;
export type AdminLoginInput = z.infer<typeof adminLoginSchema>;

export const createAdminSchema = z.object({
  email: emailSchema,
  fullName: trimmed(2, 100, 'Full name'),
  password: passwordSchema.refine((p) => p.length >= 12, 'Admin passwords must be at least 12 characters'),
  role: adminRoleSchema,
});
export type CreateAdminInput = z.infer<typeof createAdminSchema>;

export const updateAdminSchema = z.object({
  role: adminRoleSchema.optional(),
  disabled: z.boolean().optional(),
});
export type UpdateAdminInput = z.infer<typeof updateAdminSchema>;

export const adminUserQuerySchema = paginationSchema.extend({
  q: z.string().trim().max(120).optional(),
  role: z.enum(['buyer', 'seller']).optional(),
  suspended: z.stringbool().optional(),
  verificationPending: z.stringbool().optional(),
});
export type AdminUserQueryInput = z.infer<typeof adminUserQuerySchema>;

export const adminTrendsQuerySchema = z.object({ range: z.enum(['30d', '90d', '12m']).default('30d') });

export const adminProductQuerySchema = paginationSchema.extend({
  q: z.string().trim().max(120).optional(),
  status: productStatusSchema.optional(),
  sellerId: idSchema.optional(),
  /** Only listings flagged by the automatic fraud checks. */
  flagged: z.stringbool().optional(),
});
export type AdminProductQueryInput = z.infer<typeof adminProductQuerySchema>;

export const adminReportQuerySchema = paginationSchema.extend({
  status: z.enum(['open', 'resolved', 'dismissed']).optional(),
});
export type AdminReportQueryInput = z.infer<typeof adminReportQuerySchema>;

export const adminVerifySellerSchema = z.object({
  verified: z.boolean(),
  note: z.string().trim().max(500).optional(),
});
export type AdminVerifySellerInput = z.infer<typeof adminVerifySellerSchema>;

export const adminSuspendSchema = z.object({
  suspended: z.boolean(),
  reason: z.string().trim().max(500).optional(),
});
export type AdminSuspendInput = z.infer<typeof adminSuspendSchema>;

export const adminModerateProductSchema = z.object({
  status: z.enum(['active', 'suspended']),
  reason: z.string().trim().max(500).optional(),
});
export type AdminModerateProductInput = z.infer<typeof adminModerateProductSchema>;

export const adminResolveReportSchema = z.object({
  status: z.enum(['resolved', 'dismissed']),
  resolutionNote: z.string().trim().max(1000).optional(),
});
export type AdminResolveReportInput = z.infer<typeof adminResolveReportSchema>;

export const adminCategorySchema = z.object({
  name: trimmed(2, 80, 'Category name'),
  active: z.boolean().default(true),
});
export type AdminCategoryInput = z.infer<typeof adminCategorySchema>;

export const adminUpdateCategorySchema = z.object({
  name: trimmed(2, 80, 'Category name').optional(),
  active: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(10_000).optional(),
});
export type AdminUpdateCategoryInput = z.infer<typeof adminUpdateCategorySchema>;
