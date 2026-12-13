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

/**
 * Three-tier TikTok integration readiness state defined in the technical spec.
 */
export const publishingEligibilityStatusSchema = z.enum([
  "NOT_CONNECTED",
  "CONNECTED",
  "PUBLISHING_ELIGIBLE",
]);
export type PublishingEligibilityStatus = z.infer<typeof publishingEligibilityStatusSchema>;

export const socialPlatformSchema = z.enum(["TIKTOK"]);
export type SocialPlatform = z.infer<typeof socialPlatformSchema>;

export const contentStatusSchema = z.enum([
  "IDEA",
  "GENERATING",
  "GENERATED",
  "QC_PENDING",
  "APPROVED",
  "SCHEDULED",
  "PUBLISHED",
  "FAILED",
  "REJECTED",
  "CANCELLED",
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

// =============================================================================
// User & RBAC Contracts
// =============================================================================

export const roleNameSchema = z.enum([
  "SUPER_ADMIN",
  "ADMIN",
  "CONTENT_OPERATOR",
  "REVIEWER",
  "VIEWER",
]);
export type RoleName = z.infer<typeof roleNameSchema>;

export const userContractSchema = z.object({
  id: uuidSchema,
  email: z.string().email(),
  fullName: z.string().min(1).max(120),
  isActive: z.boolean(),
  roles: z.array(roleNameSchema),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
});
export type UserContract = z.infer<typeof userContractSchema>;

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
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
});
export type SocialAccountContract = z.infer<typeof socialAccountContractSchema>;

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
