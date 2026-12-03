/**
 * API response contracts. These describe exactly what the API returns over the wire
 * (dates are ISO strings, money is whole naira as a number).
 */

export type UserRole = 'buyer' | 'seller';
export type AdminRole = 'super_admin' | 'moderator' | 'support';
export type SubscriptionPlan = 'none' | 'monthly' | 'annual';
export type SubscriptionStatus = 'inactive' | 'active' | 'expired';
export type ProductCondition = 'new' | 'used';
export type DeliveryOption = 'pickup' | 'delivery' | 'pickup_and_delivery';
export type ProductStatus = 'active' | 'sold' | 'suspended';
export type ReportStatus = 'open' | 'resolved' | 'dismissed';
export type ReportTargetType = 'product' | 'seller' | 'user' | 'complaint';
export type PaymentStatus = 'pending' | 'success' | 'failed' | 'abandoned';

export type NotificationType =
  | 'welcome'
  | 'subscription_active'
  | 'subscription_renewed'
  | 'subscription_expiring'
  | 'subscription_expired'
  | 'product_interested'
  | 'new_enquiry'
  | 'new_message'
  | 'product_sold'
  | 'new_review'
  | 'review_reply'
  | 'discount_active'
  | 'seller_verified'
  | 'seller_verification_rejected'
  | 'listing_suspended'
  | 'account_suspended';

export interface Paginated<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface ApiErrorBody {
  statusCode: number;
  error: string;
  message: string;
  /** Field-level validation errors keyed by dotted path. */
  fieldErrors?: Record<string, string[]>;
  /** Machine-readable reason for errors the UI handles specially (e.g. EMAIL_NOT_VERIFIED). */
  code?: ApiErrorCode;
  requestId?: string;
}

export type ApiErrorCode =
  | 'EMAIL_NOT_VERIFIED'
  /** Admin password was right; an authenticator (or recovery) code is needed too. */
  | 'TOTP_REQUIRED'
  | 'TOTP_INVALID'
  /** 2FA is mandatory and this admin hasn't set it up yet. */
  | 'TWO_FACTOR_SETUP_REQUIRED';

/** Registration never signs the user in: the email address must be confirmed first. */
export interface RegisterResponse {
  email: string;
  verificationRequired: true;
}

/* ---------------------------------------------------------------------------- */

export interface CategoryDto {
  id: string;
  name: string;
  slug: string;
  activeListingsCount?: number;
}

/** Public, minimal seller info embedded in product cards and shop pages. */
export interface SellerSummaryDto {
  id: string;
  businessName: string;
  shopSlug: string;
  state: string;
  lga: string;
  verified: boolean;
  businessLogoUrl: string | null;
  responseRate: number;
}

/** A shop in the public directory: enough to judge the shop at a glance. */
export interface ShopCardDto extends SellerSummaryDto {
  activeProductsCount: number;
  verifiedSalesCount: number;
  averageRating: number | null;
  reviewsCount: number;
  memberSince: string;
  /** Up to three of the shop's newest active listings. */
  previews: { productId: string; slug: string; title: string; imageUrl: string }[];
}

/** Public shop profile (contact details are intentionally public for sellers). */
export interface ShopDto extends SellerSummaryDto {
  shopAddress: string;
  whatsappNumber: string;
  gpsLat: number | null;
  gpsLng: number | null;
  verifiedSalesCount: number;
  reportedSalesCount: number;
  activeProductsCount: number;
  averageRating: number | null;
  reviewsCount: number;
  memberSince: string;
  uploadRank: number | null;
}

export interface SellerProfileDto {
  businessName: string;
  shopSlug: string;
  shopAddress: string;
  state: string;
  lga: string;
  whatsappNumber: string;
  businessLogoUrl: string | null;
  verified: boolean;
  verificationPending: boolean;
  verificationNote: string | null;
  subscriptionPlan: SubscriptionPlan;
  subscriptionStatus: SubscriptionStatus;
  subscriptionStartedAt: string | null;
  subscriptionExpiresAt: string | null;
  responseRate: number;
  verifiedSalesCount: number;
  reportedSalesCount: number;
  gpsLat: number | null;
  gpsLng: number | null;
}

/** The signed-in user's own account. Never returned for other users. */
export interface MeDto {
  id: string;
  role: UserRole;
  fullName: string;
  email: string;
  emailVerified: boolean;
  phoneNumber: string;
  whatsappNumber: string;
  state: string;
  lga: string;
  profilePhotoUrl: string | null;
  createdAt: string;
  confirmedPurchasesCount: number;
  sellerProfile: SellerProfileDto | null;
}

export interface AuthResponse {
  user: MeDto;
  accessToken: string;
  /** Access token lifetime in seconds. The refresh token is an httpOnly cookie. */
  expiresIn: number;
}

/* ---------------------------------------------------------------------------- */

export interface ProductDto {
  id: string;
  title: string;
  slug: string;
  description: string;
  category: CategoryDto;
  imageUrls: string[];
  sellingPrice: number;
  discountPrice: number | null;
  discountStartDate: string | null;
  discountEndDate: string | null;
  discountActive: boolean;
  effectivePrice: number;
  condition: ProductCondition;
  quantity: number;
  deliveryOption: DeliveryOption;
  state: string;
  lga: string;
  status: ProductStatus;
  viewsCount: number;
  interestedCount: number;
  enquiriesCount: number;
  sponsored: boolean;
  verifiedSale: boolean;
  createdAt: string;
  soldAt: string | null;
  seller: SellerSummaryDto;
}

/** Owner-only view of a listing: includes private cost price and profit data. */
export interface SellerProductDto extends ProductDto {
  costPrice: number | null;
  /** Hidden from buyers by the seller; ISO date it was paused. */
  pausedAt: string | null;
}

export interface BulkListingResultDto {
  updated: number;
  /** Listings that were skipped, with the reason (e.g. already sold, suspended). */
  skipped: { id: string; title: string; reason: string }[];
}

export interface ProductViewerStateDto {
  favourited: boolean;
  interested: boolean;
}

export interface ReviewDto {
  id: string;
  productId: string;
  rating: number;
  comment: string;
  imageUrl: string | null;
  verifiedPurchase: boolean;
  createdAt: string;
  buyer: { id: string; fullName: string; profilePhotoUrl: string | null };
  sellerReply: string | null;
  sellerRepliedAt: string | null;
}

/* ---------------------------------------------------------------------------- */

export interface ConversationParticipantDto {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  role: UserRole;
}

export interface ConversationDto {
  id: string;
  product: { id: string; title: string; imageUrl: string | null; effectivePrice: number } | null;
  buyer: ConversationParticipantDto;
  seller: ConversationParticipantDto;
  lastMessage: MessageDto | null;
  unreadCount: number;
  blockedByMe: boolean;
  blockedByOther: boolean;
  updatedAt: string;
}

export interface MessageDto {
  id: string;
  conversationId: string;
  senderId: string;
  text: string | null;
  imageUrl: string | null;
  createdAt: string;
  readAt: string | null;
  /** Safety warning shown to the recipient (scam patterns detected); null when clean. */
  flagReason: string | null;
}

export interface NotificationDto {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  link: string | null;
  createdAt: string;
  readAt: string | null;
}

/* ---------------------------------------------------------------------------- */

export interface SellerRankingDto {
  rank: number;
  seller: SellerSummaryDto;
  activeProductsCount: number;
  verifiedSalesCount: number;
  reportedSalesCount: number;
}

export interface BuyerRankingDto {
  rank: number;
  buyerId: string;
  /** First name + last initial only: buyers' full identities are not public. */
  displayName: string;
  state: string;
  confirmedPurchasesCount: number;
  verifiedReviewsCount: number;
  engagementScore: number;
}

export interface RankingsDto {
  sellers: SellerRankingDto[];
  buyers: BuyerRankingDto[];
  generatedAt: string;
}

/* ---------------------------------------------------------------------------- */

export interface SellerAnalyticsDto {
  totalListings: number;
  activeListings: number;
  soldListings: number;
  totalViews: number;
  totalInterested: number;
  totalEnquiries: number;
  inventoryValue: number;
  projectedProfit: number;
  averageRating: number | null;
  reviewsCount: number;
}

export interface CheckoutInitResponse {
  reference: string;
  authorizationUrl: string;
  accessCode: string;
  amountNaira: number;
}

export interface PaymentDto {
  id: string;
  reference: string;
  plan: 'monthly' | 'annual';
  amountNaira: number;
  status: PaymentStatus;
  gateway: 'paystack';
  channel: string | null;
  paidAt: string | null;
  createdAt: string;
}

export interface PaymentReceiptDto extends PaymentDto {
  billedTo: { name: string; businessName: string | null; email: string; address: string | null };
  /** Subscription period this payment paid for (as granted when it was applied). */
  periodDays: number;
}

/* ---------------------------------------------------------------------------- */

export interface AdminDto {
  id: string;
  email: string;
  fullName: string;
  role: AdminRole;
  disabled: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  twoFactorEnabled: boolean;
  /** Only on the signed-in admin's own record: must set up 2FA before using the console. */
  twoFactorSetupRequired?: boolean;
  /** Unused recovery codes left (own record only). */
  recoveryCodesLeft?: number;
}

export interface TwoFactorSetupDto {
  /** Base32 key for manual entry. */
  secret: string;
  otpauthUrl: string;
  /** PNG data URL of the QR code. */
  qrDataUrl: string;
}

export interface TwoFactorEnabledDto {
  /** Shown once. Each works one time if the phone is lost. */
  recoveryCodes: string[];
}

export interface AdminAuthResponse {
  admin: AdminDto;
  accessToken: string;
  expiresIn: number;
}

export interface AdminOverviewDto {
  totalUsers: number;
  totalSellers: number;
  totalBuyers: number;
  activeSubscriptions: number;
  expiredSubscriptions: number;
  pendingVerifications: number;
  totalProducts: number;
  activeProducts: number;
  productsSold: number;
  suspendedProducts: number;
  openReports: number;
  revenueNaira: { last30Days: number; allTime: number; monthlyPlans: number; annualPlans: number };
  signupsLast30Days: number;
}

export type AdminTrendRange = '30d' | '90d' | '12m';

export interface AdminTrendPoint {
  /** Bucket start, Lagos calendar date (YYYY-MM-DD). */
  start: string;
  buyers: number;
  sellers: number;
  listings: number;
  revenueNaira: number;
  sales: number;
  verifiedSales: number;
}

export type AdminTrendTotals = Omit<AdminTrendPoint, 'start'>;

export interface AdminTrendsDto {
  range: AdminTrendRange;
  /** Bucket size: days for 30d, weeks for 90d, months for 12m. */
  unit: 'day' | 'week' | 'month';
  points: AdminTrendPoint[];
  totals: AdminTrendTotals;
  /** Same-length period immediately before, for deltas. */
  previousTotals: AdminTrendTotals;
}

export interface AdminUserDto extends MeDto {
  suspended: boolean;
  suspendedReason: string | null;
  activeListingsCount: number;
}

export interface AdminReportDto {
  id: string;
  /** Null when the report was opened automatically by the fraud/spam checks. */
  reporter: { id: string; fullName: string; email: string } | null;
  targetType: ReportTargetType;
  targetId: string | null;
  targetLabel: string;
  reason: string;
  details: string;
  status: ReportStatus;
  resolutionNote: string | null;
  resolvedBy: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

export interface AuditLogDto {
  id: string;
  admin: { id: string; fullName: string; email: string } | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
}

/* ---------------------------------------------------------------------------- */

/** Events pushed over the realtime socket (namespace "/realtime"). */
export interface RealtimeServerEvents {
  'message:new': (payload: { conversation: ConversationDto; message: MessageDto }) => void;
  'message:read': (payload: { conversationId: string; readerId: string; readAt: string }) => void;
  'notification:new': (payload: NotificationDto) => void;
}

/* ------------------------------- SEO / sitemaps ------------------------------ */

export interface SeoProductEntryDto {
  id: string;
  slug: string;
  title: string;
  imageUrls: string[];
  updatedAt: string;
}

export interface SeoShopEntryDto {
  shopSlug: string;
  updatedAt: string;
}

/** A category landing page (state = null) or a category × state page. */
export interface SeoLandingPageDto {
  categorySlug: string;
  categoryName: string;
  state: string | null;
  count: number;
  minPrice: number | null;
  updatedAt: string | null;
}
