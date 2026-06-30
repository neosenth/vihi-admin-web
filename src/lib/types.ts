/**
 * TypeScript shapes for admin RPC responses.
 *
 * Note on the wire format: the backend serializes protobuf as JSON (protojson).
 * That means enum fields arrive as their full UPPER_SNAKE name strings
 * (e.g. "VERIFICATION_STATUS_VERIFIED") and int64 fields arrive as strings.
 * We therefore type timestamps/counts as `string | number` and coerce on use.
 */

export type Int64 = string | number;

// ---- session / staff --------------------------------------------------------

export type AdminRole =
  | 'ADMIN_ROLE_OWNER'
  | 'ADMIN_ROLE_SUPER_ADMIN'
  | 'ADMIN_ROLE_ADMIN'
  | 'ADMIN_ROLE_MODERATOR'
  | 'ADMIN_ROLE_VERIFICATION_REVIEWER'
  | 'ADMIN_ROLE_SUPPORT'
  | 'ADMIN_ROLE_ANALYST';

export type Staff = {
  id: string;
  email: string;
  displayName: string;
  role: AdminRole | string;
  status: string;
  permissions?: string[];
  mfaRequired?: boolean;
  passwordResetRequired?: boolean;
  lockedUntil?: Int64;
  lastAdminLoginAt?: Int64;
  linkedUserId?: string;
  createdAt?: Int64;
  updatedAt?: Int64;
};

export type AdminSession = {
  id: string;
  staffMemberId: string;
  expiresAt: Int64;
  mfaMethod?: string;
};

// ---- users ------------------------------------------------------------------

export type InternalUser = {
  id: string;
  username: string;
  email?: string;
  phone?: string;
  avatarUrl?: string;
  bio?: string;
  createdAt?: Int64;
  updatedAt?: Int64;
  authProvider?: string;
  firstName?: string;
  lastName?: string;
  gender?: string;
  dateOfBirth?: string;
  country?: string;
  hasPassword?: boolean;
  role?: string;
  isBanned?: boolean;
  bannedUntil?: Int64;
  banReason?: string;
  hasGoogleLinked?: boolean;
  deletionPending?: boolean;
  deletionScheduledAt?: Int64;
  followerCount?: Int64;
  followingCount?: Int64;
  verified?: boolean;
};

export type AdminUserDetail = {
  user: InternalUser;
  verificationSummary?: UserVerificationSummary;
  contentCount?: Int64;
};

/** Display-only user identity attached to admin list responses (creator/client/subject). */
export type AdminUserIdentity = {
  userId: string;
  username?: string;
  displayName?: string;
  avatarUrl?: string;
};

// ---- verification -----------------------------------------------------------

export type VerificationType =
  | 'VERIFICATION_TYPE_UNSPECIFIED'
  | 'VERIFICATION_TYPE_SELFIE_LIVENESS'
  | 'VERIFICATION_TYPE_GOVERNMENT_ID';

export type GovernmentIdType = 'GOVERNMENT_ID_TYPE_UNSPECIFIED' | 'GOVERNMENT_ID_TYPE_AADHAAR';

export type VerificationStatus =
  | 'VERIFICATION_STATUS_UNSPECIFIED'
  | 'VERIFICATION_STATUS_NOT_STARTED'
  | 'VERIFICATION_STATUS_PENDING'
  | 'VERIFICATION_STATUS_PROCESSING'
  | 'VERIFICATION_STATUS_VERIFIED'
  | 'VERIFICATION_STATUS_FAILED'
  | 'VERIFICATION_STATUS_EXPIRED'
  | 'VERIFICATION_STATUS_REVOKED'
  | 'VERIFICATION_STATUS_MANUAL_REVIEW';

export type VerificationBadgeState =
  | 'VERIFICATION_BADGE_STATE_NONE'
  | 'VERIFICATION_BADGE_STATE_SELFIE_VERIFIED'
  | 'VERIFICATION_BADGE_STATE_GOVERNMENT_ID_VERIFIED';

export type VerificationAttempt = {
  id: string;
  userId: string;
  verificationType: VerificationType | string;
  governmentIdType?: GovernmentIdType | string;
  provider?: string;
  method?: string;
  status: VerificationStatus | string;
  reasonCode?: string;
  failureMessage?: string;
  confidenceScore?: number;
  providerRequestId?: string;
  providerReferenceId?: string;
  deviceId?: string;
  geoEvidence?: GeoEvidence;
  createdAt?: Int64;
  updatedAt?: Int64;
  expiresAt?: Int64;
  completedAt?: Int64;
};

export type GeoEvidence = {
  latitude?: number;
  longitude?: number;
  accuracyMeters?: number;
  capturedAt?: Int64;
};

export type VerificationArtifactType =
  | 'VERIFICATION_ARTIFACT_TYPE_UNSPECIFIED'
  | 'VERIFICATION_ARTIFACT_TYPE_SELFIE_IMAGE'
  | 'VERIFICATION_ARTIFACT_TYPE_SELFIE_VIDEO'
  | 'VERIFICATION_ARTIFACT_TYPE_PROVIDER_REQUEST'
  | 'VERIFICATION_ARTIFACT_TYPE_PROVIDER_RESPONSE'
  | 'VERIFICATION_ARTIFACT_TYPE_DIGILOCKER_DOCUMENT'
  | 'VERIFICATION_ARTIFACT_TYPE_SELFIE_BEST_FRAME'
  | 'VERIFICATION_ARTIFACT_TYPE_LIVENESS_ANALYSIS_REPORT'
  | 'VERIFICATION_ARTIFACT_TYPE_AADHAAR_PORTRAIT';

export type VerificationArtifact = {
  id: string;
  artifactType: VerificationArtifactType | string;
  contentType?: string;
  byteSize?: Int64;
  sha256Hex?: string;
  /** Short-lived presigned GET URL; empty when the artifact has been purged. */
  url?: string;
  urlExpiresAt?: Int64;
  deleted?: boolean;
  createdAt?: Int64;
  geoEvidence?: GeoEvidence;
};

export type VerificationIdentityDocument = {
  id: string;
  documentType?: string;
  provider?: string;
  status?: string;
  countryCode?: string;
  issuer?: string;
  maskedIdentifier?: string;
  displayName?: string;
  verifiedAt?: Int64;
  expiresAt?: Int64;
  metadataJson?: string;
};

export type VerificationProviderEvent = {
  id: string;
  provider?: string;
  eventId?: string;
  eventType?: string;
  status?: string;
  error?: string;
  /** Full provider payload exactly as received (JSON string). */
  payloadJson?: string;
  receivedAt?: Int64;
  processedAt?: Int64;
};

/** Response of AdminVerificationService/GetVerificationAttempt (with evidence). */
export type VerificationAttemptDetail = {
  attempt?: VerificationAttempt;
  artifacts?: VerificationArtifact[];
  identityDocuments?: VerificationIdentityDocument[];
  providerEvents?: VerificationProviderEvent[];
};

export type UserVerificationSummary = {
  userId: string;
  selfieStatus?: VerificationStatus | string;
  selfieVerifiedAt?: Int64;
  selfieAttemptId?: string;
  governmentIdStatus?: VerificationStatus | string;
  governmentIdVerifiedAt?: Int64;
  governmentIdAttemptId?: string;
  governmentIdType?: GovernmentIdType | string;
  completedServicesAsProCount?: number;
  governmentIdRequired?: boolean;
  governmentIdRequiredAfterServices?: number;
  badgeState?: VerificationBadgeState | string;
  updatedAt?: Int64;
  selfieFailedAttemptCount?: number;
  selfieCooldownUntil?: Int64;
};

// ---- content ----------------------------------------------------------------

export type ContentModerationState =
  | 'CONTENT_MODERATION_STATE_UNSPECIFIED'
  | 'CONTENT_MODERATION_STATE_NONE'
  | 'CONTENT_MODERATION_STATE_UNDER_REVIEW'
  | 'CONTENT_MODERATION_STATE_HIDDEN'
  | 'CONTENT_MODERATION_STATE_POLICY_TOMBSTONED'
  | 'CONTENT_MODERATION_STATE_RESTORED';

export type AdminContent = {
  contentId: string;
  creatorId: string;
  contentType: string;
  state: string;
  visibility: string;
  moderationState: ContentModerationState | string;
  thumbnailUrl?: string;
  hlsUrl?: string;
  bodyText?: string;
  createdAt?: Int64;
  updatedAt?: Int64;
};

// ---- payments / disputes / payouts (celebrations pivot) ---------------------

/**
 * Flat admin-shaped payment (admin.v1.AdminPayment). `status`/`type`/`provider`
 * are free-form strings the backend maps from payment.v1; int64 minor amounts
 * arrive as protojson strings.
 */
export type AdminPayment = {
  paymentId: string;
  bookingId?: string;
  payerId?: string;
  payeeId?: string;
  amountMinor?: Int64;
  currency?: string;
  type?: string;
  status?: string;
  provider?: string;
  platformFeeMinor?: Int64;
  createdAt?: Int64;
  updatedAt?: Int64;
};

export type AdminLedgerEntry = {
  id: string;
  txnGroup?: string;
  paymentId?: string;
  account?: string;
  direction?: string;
  amountMinor?: Int64;
  currency?: string;
  entryType?: string;
  createdAt?: Int64;
};

export type AdminPayout = {
  payoutId: string;
  paymentId?: string;
  payeeId?: string;
  grossMinor?: Int64;
  platformFeeMinor?: Int64;
  netMinor?: Int64;
  currency?: string;
  status?: string;
  createdAt?: Int64;
  paidOutAt?: Int64;
};

export type AdminDispute = {
  disputeId: string;
  paymentId?: string;
  bookingId?: string;
  raisedBy?: string;
  status?: string;
  reason?: string;
  evidenceUrls?: string[];
  resolvedBy?: string;
  createdAt?: Int64;
  resolvedAt?: Int64;
};

// ---- catalog: service categories + provider listings ------------------------

/** Curated service-catalog category (admin.v1.AdminServiceCategory). */
export type AdminServiceCategory = {
  categoryId: string;
  /** Empty for top-level categories. */
  parentId?: string;
  slug: string;
  name: string;
  sortOrder?: number;
  active?: boolean;
  /** Icon token (scissors / sparkle / droplet / brush). */
  icon?: string;
  /** Curated image; on read this is a same-origin /cdn proxy path. */
  imageUrl?: string;
  tagline?: string;
  /** INSTANT_SLOT (default) | ''. */
  bookingStyle?: string;
};

/** Backend-controlled home-screen banner (admin.v1.AdminHomeBanner). */
export type AdminHomeBanner = {
  bannerId: string;
  /** Slot key, e.g. "HERO" | "PROMO". */
  placement: string;
  title?: string;
  subtitle?: string;
  badge?: string;
  /** Curated image; on read this is a same-origin /cdn proxy path. */
  imageUrl?: string;
  ctaLabel?: string;
  ctaDeeplink?: string;
  priceHint?: string;
  sortOrder?: number;
  active?: boolean;
  /** Unix seconds; 0 = no bound. */
  startsAt?: number;
  endsAt?: number;
};

/**
 * Serviceable city / served area (admin.v1.AdminServedArea). Authors the city
 * cards on the app's first-launch location picker; coverage is a circle
 * (center + radius_km).
 */
export type AdminServedArea = {
  id: string;
  city: string;
  displayName?: string;
  /** Curated city-card image; on read this is a same-origin /cdn proxy path. */
  imageUrl?: string;
  tagline?: string;
  centerLat?: number;
  centerLng?: number;
  radiusKm?: number;
  sortOrder?: number;
  active?: boolean;
};

/**
 * Provider profile summary for the moderation queue
 * (admin.v1.AdminProviderSummary). `providerStatus` / `payoutAccountStatus`
 * are free-form enum strings; `completedBookingsCount` arrives as a protojson
 * int64 string.
 */
export type ProviderServiceArea = {
  city?: string;
  centerLat?: number;
  centerLng?: number;
  radiusKm?: number;
};

export type AdminProviderSummary = {
  userId: string;
  displayName?: string;
  avatarUrl?: string;
  headline?: string;
  categoryIds?: string[];
  providerStatus?: string; // none | onboarding | pending | live | suspended | rejected | blocked
  payoutAccountStatus?: string;
  avgRating?: number;
  totalReviews?: number;
  completedBookingsCount?: Int64;
  serviceArea?: ProviderServiceArea;
  bioLong?: string;
  acceptingBookings?: boolean;
  statusReason?: string;
  rejectionCount?: number;
};

/** Applicant identity-verification state for the provider-review console
 * (admin.v1.ProviderVerificationSummary). attemptIds open the evidence viewer. */
export type ProviderVerificationSummary = {
  selfieVerified?: boolean;
  governmentIdVerified?: boolean;
  selfieAttemptId?: string;
  governmentIdAttemptId?: string;
  badgeState?: string;
  available?: boolean;
};

/**
 * A provider's service package (user.v1.ServicePackage), the priced offering a
 * provider lists under a subcategory. `priceMinor` / `durationMinutes` arrive as
 * protojson numbers; admins can add/edit/deactivate these on the provider's behalf.
 */
export type ServicePackage = {
  id?: string;
  providerId?: string;
  categoryId?: string;
  subcategoryId?: string;
  title?: string;
  description?: string;
  priceMinor?: Int64;
  currency?: string;
  durationMinutes?: number;
  perks?: string[];
  active?: boolean;
};

/**
 * A subcategory bundled inside a combo CatalogItem (booking.v1.CatalogComboMember).
 */
export type CatalogComboMember = {
  memberSubcategoryId: string;
  sortOrder?: number;
};

/**
 * An admin-curated standardized offering under a subcategory (booking.v1.CatalogItem)
 * — a package-type (kind="service") or a combo (kind="combo"). Money fields arrive
 * as protojson int64 strings; durations/sort as numbers. `imageUrl` is a /cdn proxy
 * path on read.
 */
export type CatalogItem = {
  id?: string;
  subcategoryId?: string;
  kind?: string; // "service" | "combo"
  name?: string;
  description?: string;
  defaultDurationMinutes?: number;
  suggestedPriceMinor?: Int64;
  minPriceMinor?: Int64;
  maxPriceMinor?: Int64;
  compareAtMinor?: Int64;
  perks?: string[];
  imageUrl?: string;
  sortOrder?: number;
  active?: boolean;
  members?: CatalogComboMember[];
};

// ---- metrics ----------------------------------------------------------------

export type PlatformOverview = {
  totalUsers?: Int64;
  newUsers24h?: Int64;
  bannedUsers?: Int64;
  contentPosts24h?: Int64;
  pendingVerificationAttempts?: Int64;
};

export type GuestFunnelStage = {
  eventName: string;
  eventCount?: Int64;
  uniqueDevices?: Int64;
};

export type GuestFunnel = {
  stages?: GuestFunnelStage[];
  totalDevices?: Int64;
  convertedDevices?: Int64;
  windowFromUnix?: Int64;
  windowToUnix?: Int64;
};

// ---- app update -------------------------------------------------------------

export type AppUpdatePolicy = {
  platform: string;
  minBuild?: Int64;
  latestBuild?: Int64;
  forceUpdate?: boolean;
  updatedAt?: Int64;
  updatedBy?: string;
};

// ---- shared -----------------------------------------------------------------

export type MutationReason = { reasonCode: string; reason: string; requestId?: string };

/** Alias for the wire name (admin.v1.AdminMutationReason); identical shape. */
export type AdminMutationReason = MutationReason;

export const STAFF_ROLES: AdminRole[] = [
  'ADMIN_ROLE_SUPER_ADMIN',
  'ADMIN_ROLE_ADMIN',
  'ADMIN_ROLE_MODERATOR',
  'ADMIN_ROLE_VERIFICATION_REVIEWER',
  'ADMIN_ROLE_SUPPORT',
  'ADMIN_ROLE_ANALYST',
];
