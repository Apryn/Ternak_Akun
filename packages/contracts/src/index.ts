import { z } from "zod";

export const uuidSchema = z.string().uuid();
export const isoDateTimeSchema = z.string().datetime();

// =============================================================================
// Controlled Status Enums (aligned with Prisma schema)
// =============================================================================

export const accountStatusSchema = z.enum([
  "DISCONNECTED",
  "CONNECTED",
  "DISABLED",
  "ERROR",
]);
export type AccountStatus = z.infer<typeof accountStatusSchema>;

export const publishingEligibilityStatusSchema = z.enum([
  "NOT_CONNECTED",
  "CONNECTED",
  "PUBLISHING_ELIGIBLE",
]);
export type PublishingEligibilityStatus = z.infer<typeof publishingEligibilityStatusSchema>;

export const socialPlatformSchema = z.enum(["TIKTOK"]);
export type SocialPlatform = z.infer<typeof socialPlatformSchema>;

export const contentStatusSchema = z.enum([
  "DRAFT",
  "IDEA",
  "GENERATING",
  "AI_GENERATED",
  "GENERATED",
  "EDITING",
  "PENDING_APPROVAL",
  "QC_PENDING",
  "APPROVED",
  "SCHEDULED",
  "PROCESSING",
  "PUBLISHED",
  "FAILED",
  "REJECTED",
  "CANCELLED",
  "ARCHIVED",
]);
export type ContentStatus = z.infer<typeof contentStatusSchema>;

export const publishingStatusSchema = z.enum([
  "PENDING",
  "PROCESSING",
  "SUBMITTED",
  "PUBLISHED",
  "FAILED",
  "CANCELLED",
]);
export type PublishingStatus = z.infer<typeof publishingStatusSchema>;

export const publishingModeSchema = z.enum([
  "OFFICIAL_API",
  "MANUAL_WORKFLOW",
  "EXPORT_ONLY",
]);
export type PublishingMode = z.infer<typeof publishingModeSchema>;

export const mediaAssetTypeSchema = z.enum([
  "VIDEO",
  "AUDIO",
  "IMAGE",
  "SUBTITLE",
  "TEMPLATE",
]);
export type MediaAssetType = z.infer<typeof mediaAssetTypeSchema>;

export const mediaProcessingStatusSchema = z.enum([
  "UPLOADED",
  "PROCESSING",
  "READY",
  "FAILED",
  "FALLBACK_METADATA_ONLY",
]);
export type MediaProcessingStatus = z.infer<typeof mediaProcessingStatusSchema>;

export const aiGenerationTypeSchema = z.enum([
  "IDEA",
  "SCRIPT",
  "CAPTION",
  "HOOK",
  "CTA",
  "HASHTAGS",
  "VARIATION",
  "CALENDAR",
  "QUALITY_REVIEW",
  "POLICY_CHECK",
]);
export type AiGenerationType = z.infer<typeof aiGenerationTypeSchema>;

export const aiGenerationStatusSchema = z.enum([
  "PENDING",
  "PROCESSING",
  "COMPLETED",
  "FAILED",
  "APPROVED",
  "REJECTED",
]);
export type AiGenerationStatus = z.infer<typeof aiGenerationStatusSchema>;

export const analyticsSourceSchema = z.enum([
  "OFFICIAL_API",
  "MANUAL_ENTRY",
  "INTERNAL_APP",
]);
export type AnalyticsSource = z.infer<typeof analyticsSourceSchema>;

export const notificationTypeSchema = z.enum([
  "INFO",
  "WARNING",
  "ERROR",
  "APPROVAL",
  "PUBLISHING",
  "AUTH_EXPIRY",
]);
export type NotificationType = z.infer<typeof notificationTypeSchema>;

// =============================================================================
// User & RBAC Contracts
// =============================================================================

export const roleNameSchema = z.enum([
  "SUPER_ADMIN",
  "ADMIN",
  "OPERATOR",
  "CONTENT_OPERATOR",
  "REVIEWER",
  "VIEWER",
]);
export type RoleName = z.infer<typeof roleNameSchema>;

export const PERMISSIONS = {
  USERS_READ: "users:read",
  USERS_WRITE: "users:write",
  ROLES_MANAGE: "roles:manage",
  ACCOUNTS_READ: "accounts:read",
  ACCOUNTS_WRITE: "accounts:write",
  NICHES_READ: "niches:read",
  NICHES_WRITE: "niches:write",
  STRATEGIES_READ: "strategies:read",
  STRATEGIES_WRITE: "strategies:write",
  AI_GENERATE: "ai:generate",
  AI_APPROVE: "ai:approve",
  CONTENT_READ: "content:read",
  CONTENT_WRITE: "content:write",
  CONTENT_APPROVE: "content:approve",
  MEDIA_READ: "media:read",
  MEDIA_WRITE: "media:write",
  PUBLISHING_READ: "publishing:read",
  PUBLISHING_WRITE: "publishing:write",
  ANALYTICS_READ: "analytics:read",
  ANALYTICS_WRITE: "analytics:write",
  AUDIT_READ: "audit:read",
  SETTINGS_READ: "settings:read",
  SETTINGS_WRITE: "settings:write",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ROLE_PERMISSIONS: Record<RoleName, readonly Permission[]> = {
  SUPER_ADMIN: Object.values(PERMISSIONS),
  ADMIN: [
    PERMISSIONS.USERS_READ,
    PERMISSIONS.USERS_WRITE,
    PERMISSIONS.ACCOUNTS_READ,
    PERMISSIONS.ACCOUNTS_WRITE,
    PERMISSIONS.NICHES_READ,
    PERMISSIONS.NICHES_WRITE,
    PERMISSIONS.STRATEGIES_READ,
    PERMISSIONS.STRATEGIES_WRITE,
    PERMISSIONS.AI_GENERATE,
    PERMISSIONS.AI_APPROVE,
    PERMISSIONS.CONTENT_READ,
    PERMISSIONS.CONTENT_WRITE,
    PERMISSIONS.CONTENT_APPROVE,
    PERMISSIONS.MEDIA_READ,
    PERMISSIONS.MEDIA_WRITE,
    PERMISSIONS.PUBLISHING_READ,
    PERMISSIONS.PUBLISHING_WRITE,
    PERMISSIONS.ANALYTICS_READ,
    PERMISSIONS.ANALYTICS_WRITE,
    PERMISSIONS.AUDIT_READ,
    PERMISSIONS.SETTINGS_READ,
    PERMISSIONS.SETTINGS_WRITE,
  ],
  OPERATOR: [
    PERMISSIONS.ACCOUNTS_READ,
    PERMISSIONS.ACCOUNTS_WRITE,
    PERMISSIONS.NICHES_READ,
    PERMISSIONS.STRATEGIES_READ,
    PERMISSIONS.STRATEGIES_WRITE,
    PERMISSIONS.AI_GENERATE,
    PERMISSIONS.CONTENT_READ,
    PERMISSIONS.CONTENT_WRITE,
    PERMISSIONS.MEDIA_READ,
    PERMISSIONS.MEDIA_WRITE,
    PERMISSIONS.PUBLISHING_READ,
    PERMISSIONS.PUBLISHING_WRITE,
    PERMISSIONS.ANALYTICS_READ,
    PERMISSIONS.ANALYTICS_WRITE,
    PERMISSIONS.SETTINGS_READ,
  ],
  CONTENT_OPERATOR: [
    PERMISSIONS.ACCOUNTS_READ,
    PERMISSIONS.NICHES_READ,
    PERMISSIONS.STRATEGIES_READ,
    PERMISSIONS.AI_GENERATE,
    PERMISSIONS.CONTENT_READ,
    PERMISSIONS.CONTENT_WRITE,
    PERMISSIONS.MEDIA_READ,
    PERMISSIONS.MEDIA_WRITE,
    PERMISSIONS.PUBLISHING_READ,
    PERMISSIONS.ANALYTICS_READ,
  ],
  REVIEWER: [
    PERMISSIONS.ACCOUNTS_READ,
    PERMISSIONS.NICHES_READ,
    PERMISSIONS.STRATEGIES_READ,
    PERMISSIONS.AI_APPROVE,
    PERMISSIONS.CONTENT_READ,
    PERMISSIONS.CONTENT_APPROVE,
    PERMISSIONS.MEDIA_READ,
    PERMISSIONS.PUBLISHING_READ,
    PERMISSIONS.ANALYTICS_READ,
  ],
  VIEWER: [
    PERMISSIONS.ACCOUNTS_READ,
    PERMISSIONS.NICHES_READ,
    PERMISSIONS.STRATEGIES_READ,
    PERMISSIONS.CONTENT_READ,
    PERMISSIONS.MEDIA_READ,
    PERMISSIONS.PUBLISHING_READ,
    PERMISSIONS.ANALYTICS_READ,
  ],
};

export function hasPermission(roles: readonly RoleName[], permission: Permission): boolean {
  return roles.some((role) => ROLE_PERMISSIONS[role]?.includes(permission) ?? false);
}

export const userContractSchema = z.object({
  id: uuidSchema,
  email: z.string().email(),
  fullName: z.string().min(1).max(120),
  organizationName: z.string().min(1).max(120).optional(),
  isActive: z.boolean(),
  roles: z.array(roleNameSchema),
  lastLoginAt: isoDateTimeSchema.nullable().optional(),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
});
export type UserContract = z.infer<typeof userContractSchema>;

// Auth DTOs
export const loginDtoSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
});
export type LoginDto = z.infer<typeof loginDtoSchema>;

export const changePasswordDtoSchema = z.object({
  currentPassword: z.string().min(8).max(128),
  newPassword: z.string().min(8).max(128),
});
export type ChangePasswordDto = z.infer<typeof changePasswordDtoSchema>;

export const createUserDtoSchema = z.object({
  email: z.string().email(),
  fullName: z.string().min(2).max(120),
  password: z.string().min(8).max(128),
  organizationName: z.string().min(2).max(120).default("AAR Group"),
  roles: z.array(roleNameSchema).min(1),
});
export type CreateUserDto = z.infer<typeof createUserDtoSchema>;

export const updateUserDtoSchema = z.object({
  fullName: z.string().min(2).max(120).optional(),
  organizationName: z.string().min(2).max(120).optional(),
  isActive: z.boolean().optional(),
  roles: z.array(roleNameSchema).min(1).optional(),
});
export type UpdateUserDto = z.infer<typeof updateUserDtoSchema>;

// =============================================================================
// Social Account Contracts (Never includes OAuth tokens or passwords)
// =============================================================================

export const socialAccountContractSchema = z.object({
  id: uuidSchema,
  platform: socialPlatformSchema,
  handle: z.string().min(1).max(100),
  displayName: z.string().min(1).max(150),
  externalAccountId: z.string().nullable(),
  status: accountStatusSchema,
  publishingEligibility: publishingEligibilityStatusSchema,
  nicheId: uuidSchema.nullable(),
  ownerId: uuidSchema.nullable().optional(),
  internalNotes: z.string().nullable().optional(),
  healthSummary: z.string().nullable().optional(),
  archivedAt: isoDateTimeSchema.nullable().optional(),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
});
export type SocialAccountContract = z.infer<typeof socialAccountContractSchema>;

export const createAccountDtoSchema = z.object({
  handle: z
    .string()
    .min(2)
    .max(100)
    .transform((v) => (v.startsWith("@") ? v : `@${v}`)),
  displayName: z.string().min(2).max(150),
  nicheId: uuidSchema.nullable().optional(),
  status: accountStatusSchema.default("DISCONNECTED"),
  publishingEligibility: publishingEligibilityStatusSchema.default("NOT_CONNECTED"),
  internalNotes: z.string().max(4000).optional(),
});
export type CreateAccountDto = z.infer<typeof createAccountDtoSchema>;

export const updateAccountDtoSchema = z.object({
  handle: z
    .string()
    .min(2)
    .max(100)
    .transform((v) => (v.startsWith("@") ? v : `@${v}`))
    .optional(),
  displayName: z.string().min(2).max(150).optional(),
  nicheId: uuidSchema.nullable().optional(),
  status: accountStatusSchema.optional(),
  publishingEligibility: publishingEligibilityStatusSchema.optional(),
  internalNotes: z.string().max(4000).nullable().optional(),
  healthSummary: z.string().max(2000).nullable().optional(),
});
export type UpdateAccountDto = z.infer<typeof updateAccountDtoSchema>;

export const bulkAccountActionDtoSchema = z.object({
  accountIds: z.array(uuidSchema).min(1).max(50),
  action: z.enum(["ARCHIVE", "RESTORE", "ASSIGN_NICHE", "SET_STATUS"]),
  nicheId: uuidSchema.nullable().optional(),
  status: accountStatusSchema.optional(),
});
export type BulkAccountActionDto = z.infer<typeof bulkAccountActionDtoSchema>;

// =============================================================================
// Niche, Pillar & Content Strategy DTOs
// =============================================================================

export const createNicheDtoSchema = z.object({
  name: z.string().min(2).max(100),
  slug: z.string().min(2).max(120).optional(),
  description: z.string().max(2000).optional(),
  isActive: z.boolean().default(true),
});
export type CreateNicheDto = z.infer<typeof createNicheDtoSchema>;

export const createPillarDtoSchema = z.object({
  nicheId: uuidSchema,
  name: z.string().min(2).max(120),
  description: z.string().max(2000).optional(),
  isActive: z.boolean().default(true),
});
export type CreatePillarDto = z.infer<typeof createPillarDtoSchema>;

export const createStrategyDtoSchema = z.object({
  name: z.string().min(2).max(150),
  isTemplate: z.boolean().default(false),
  socialAccountId: uuidSchema.nullable().optional(),
  nicheId: uuidSchema.nullable().optional(),
  contentPillarId: uuidSchema.nullable().optional(),
  targetAudience: z.string().min(2).max(2000),
  toneOfVoice: z.string().min(2).max(150),
  brandGuidelines: z.string().max(4000).optional(),
  contentObjectives: z.string().max(2000).optional(),
  contentFormats: z.array(z.string().min(1).max(64)).default([]),
  keywords: z.array(z.string().min(1).max(64)).default([]),
  hashtags: z.array(z.string().min(1).max(64)).default([]),
  language: z.string().min(2).max(16).default("id"),
});
export type CreateStrategyDto = z.infer<typeof createStrategyDtoSchema>;

// =============================================================================
// Content CMS, AI, Scheduling, Analytics, Notification, Settings DTOs
// =============================================================================

export const createContentPostDtoSchema = z.object({
  socialAccountId: uuidSchema,
  nicheId: uuidSchema.nullable().optional(),
  contentPillarId: uuidSchema.nullable().optional(),
  parentPostId: uuidSchema.nullable().optional(),
  title: z.string().min(2).max(255),
  hookText: z.string().max(2000).optional(),
  scriptText: z.string().max(15000).optional(),
  ctaText: z.string().max(1000).optional(),
  caption: z.string().max(4000).optional(),
  hashtags: z.array(z.string().min(1).max(64)).default([]),
  contentFormat: z.string().max(64).optional(),
  language: z.string().min(2).max(16).default("id"),
  variationLabel: z.string().max(80).optional(),
  isAiGenerated: z.boolean().default(false),
  status: contentStatusSchema.default("DRAFT"),
  scheduledFor: isoDateTimeSchema.nullable().optional(),
});
export type CreateContentPostDto = z.infer<typeof createContentPostDtoSchema>;

export const updateContentPostDtoSchema = createContentPostDtoSchema.partial().extend({
  changeSummary: z.string().max(255).optional(),
});
export type UpdateContentPostDto = z.infer<typeof updateContentPostDtoSchema>;

export const aiGenerateRequestDtoSchema = z.object({
  type: aiGenerationTypeSchema,
  socialAccountId: uuidSchema.optional(),
  nicheId: uuidSchema.optional(),
  contentPillarId: uuidSchema.optional(),
  contentPostId: uuidSchema.optional(),
  nicheName: z.string().min(1).max(120).optional(),
  pillarName: z.string().min(1).max(120).optional(),
  targetAudience: z.string().max(1000).optional(),
  toneOfVoice: z.string().max(200).optional(),
  contentObjective: z.string().max(500).optional(),
  videoFormat: z.string().max(100).optional(),
  language: z.string().min(2).max(16).default("id"),
  brandReference: z.string().max(2000).optional(),
  topicTitle: z.string().max(255).optional(),
  scriptText: z.string().max(15000).optional(),
  caption: z.string().max(4000).optional(),
  durationSeconds: z.number().int().min(5).max(600).default(30),
  variationCount: z.number().int().min(1).max(5).default(3),
  calendarDays: z.number().int().min(3).max(30).default(7),
  async: z.boolean().default(false),
});
export type AiGenerateRequestDto = z.infer<typeof aiGenerateRequestDtoSchema>;

export const schedulePublishingDtoSchema = z.object({
  contentPostId: uuidSchema,
  scheduledFor: isoDateTimeSchema,
  privacyLevel: z.enum(["PUBLIC_TO_EVERYONE", "MUTUAL_FOLLOW_FRIENDS", "SELF_ONLY"]).default("SELF_ONLY"),
  userConsentRecorded: z.boolean().default(true),
  idempotencyKey: z.string().min(8).max(128).optional(),
});
export type SchedulePublishingDto = z.infer<typeof schedulePublishingDtoSchema>;

export const recordManualPublishDtoSchema = z.object({
  externalPostUrl: z.string().url().optional(),
  notes: z.string().max(2000).optional(),
});
export type RecordManualPublishDto = z.infer<typeof recordManualPublishDtoSchema>;

export const recordAnalyticsDtoSchema = z.object({
  socialAccountId: uuidSchema,
  contentPostId: uuidSchema.nullable().optional(),
  source: analyticsSourceSchema.default("MANUAL_ENTRY"),
  recordedAt: isoDateTimeSchema.optional(),
  views: z.number().int().min(0).default(0),
  likes: z.number().int().min(0).default(0),
  comments: z.number().int().min(0).default(0),
  shares: z.number().int().min(0).default(0),
  followers: z.number().int().min(0).default(0),
  notes: z.string().max(1000).optional(),
});
export type RecordAnalyticsDto = z.infer<typeof recordAnalyticsDtoSchema>;

export const updateSettingDtoSchema = z.object({
  category: z.enum(["general", "ai", "storage", "platform", "queue"]),
  value: z.record(z.unknown()),
});
export type UpdateSettingDto = z.infer<typeof updateSettingDtoSchema>;

// =============================================================================
// Queue Definitions (Shared across API and Worker)
// =============================================================================

export const QUEUE_NAMES = {
  AI_GENERATION: "ai-generation",
  MEDIA_PROCESSING: "media-processing",
  CONTENT_SCHEDULING: "content-scheduling",
  PUBLISHING: "publishing",
  ANALYTICS_SYNC: "analytics-sync",
} as const;

export const queueNameSchema = z.enum([
  QUEUE_NAMES.AI_GENERATION,
  QUEUE_NAMES.MEDIA_PROCESSING,
  QUEUE_NAMES.CONTENT_SCHEDULING,
  QUEUE_NAMES.PUBLISHING,
  QUEUE_NAMES.ANALYTICS_SYNC,
]);
export type QueueName = z.infer<typeof queueNameSchema>;

export const foundationTestJobPayloadSchema = z.object({
  jobType: z.literal("sprint0.health-test"),
  correlationId: z.string().min(1),
  requestedBy: z.string().default("system"),
  message: z.string().default("Sprint 0 queue connectivity test"),
  simulateFailure: z.boolean().default(false),
  createdAt: isoDateTimeSchema,
});
export type FoundationTestJobPayload = z.infer<typeof foundationTestJobPayloadSchema>;

// =============================================================================
// API Envelope & Health Contracts
// =============================================================================

export const apiErrorDetailSchema = z.object({
  code: z.string(),
  message: z.string(),
  details: z.unknown().optional(),
});
export type ApiErrorDetail = z.infer<typeof apiErrorDetailSchema>;

export const apiMetaSchema = z.object({
  requestId: z.string(),
  timestamp: isoDateTimeSchema,
});
export type ApiMeta = z.infer<typeof apiMetaSchema>;

export function createApiResponseSchema<T extends z.ZodTypeAny>(dataSchema: T) {
  return z.object({
    success: z.boolean(),
    data: dataSchema.nullable(),
    error: apiErrorDetailSchema.nullable(),
    meta: apiMetaSchema,
  });
}

export interface ApiResponse<T> {
  success: boolean;
  data: T | null;
  error: ApiErrorDetail | null;
  meta: ApiMeta;
}

export const dependencyHealthStatusSchema = z.enum(["up", "down", "degraded"]);
export type DependencyHealthStatus = z.infer<typeof dependencyHealthStatusSchema>;

export const healthResponseSchema = z.object({
  service: z.string(),
  status: z.enum(["ok", "degraded", "error"]),
  version: z.string(),
  environment: z.string(),
  uptimeSeconds: z.number().nonnegative(),
  timestamp: isoDateTimeSchema,
});
export type HealthResponse = z.infer<typeof healthResponseSchema>;

export const databaseHealthResponseSchema = z.object({
  status: dependencyHealthStatusSchema,
  latencyMs: z.number().nonnegative().nullable(),
  engine: z.literal("postgresql"),
  message: z.string(),
});
export type DatabaseHealthResponse = z.infer<typeof databaseHealthResponseSchema>;

export const queueHealthItemSchema = z.object({
  name: queueNameSchema,
  waiting: z.number().int().nonnegative(),
  active: z.number().int().nonnegative(),
  completed: z.number().int().nonnegative(),
  failed: z.number().int().nonnegative(),
  delayed: z.number().int().nonnegative(),
});
export type QueueHealthItem = z.infer<typeof queueHealthItemSchema>;

export const queueHealthResponseSchema = z.object({
  status: dependencyHealthStatusSchema,
  latencyMs: z.number().nonnegative().nullable(),
  broker: z.literal("redis-bullmq"),
  queues: z.array(queueHealthItemSchema),
  message: z.string(),
});
export type QueueHealthResponse = z.infer<typeof queueHealthResponseSchema>;
