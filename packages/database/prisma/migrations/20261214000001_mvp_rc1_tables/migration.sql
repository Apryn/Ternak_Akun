-- AlterTable
ALTER TABLE "content_posts" ADD COLUMN     "approved_at" TIMESTAMP(3),
ADD COLUMN     "approved_by_id" UUID,
ADD COLUMN     "archived_at" TIMESTAMP(3),
ADD COLUMN     "content_format" VARCHAR(64),
ADD COLUMN     "cta_text" TEXT,
ADD COLUMN     "duplicate_warning" TEXT,
ADD COLUMN     "hashtags" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "hook_text" TEXT,
ADD COLUMN     "is_ai_generated" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "language" VARCHAR(16) NOT NULL DEFAULT 'id',
ADD COLUMN     "niche_id" UUID,
ADD COLUMN     "parent_post_id" UUID,
ADD COLUMN     "variation_label" VARCHAR(80),
ALTER COLUMN "status" SET DEFAULT 'DRAFT';

-- AlterTable
ALTER TABLE "media_assets" ADD COLUMN     "height" INTEGER,
ADD COLUMN     "metadata" JSONB,
ADD COLUMN     "original_filename" VARCHAR(255),
ADD COLUMN     "processing_error" TEXT,
ADD COLUMN     "processing_status" "MediaProcessingStatus" NOT NULL DEFAULT 'UPLOADED',
ADD COLUMN     "thumbnail_key" VARCHAR(512),
ADD COLUMN     "uploaded_by_id" UUID,
ADD COLUMN     "width" INTEGER;

-- AlterTable
ALTER TABLE "publishing_jobs" ADD COLUMN     "export_package" JSONB,
ADD COLUMN     "manual_notes" TEXT,
ADD COLUMN     "manual_published_by_id" UUID,
ADD COLUMN     "mode" "PublishingMode" NOT NULL DEFAULT 'MANUAL_WORKFLOW',
ADD COLUMN     "privacy_level" VARCHAR(64),
ADD COLUMN     "user_consent_recorded" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "social_accounts" ADD COLUMN     "archived_at" TIMESTAMP(3),
ADD COLUMN     "health_summary" TEXT,
ADD COLUMN     "internal_notes" TEXT,
ADD COLUMN     "last_synced_at" TIMESTAMP(3),
ADD COLUMN     "owner_id" UUID;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "organization_name" VARCHAR(120) NOT NULL DEFAULT 'AAR Group';

-- CreateTable
CREATE TABLE "user_sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" VARCHAR(128) NOT NULL,
    "ip_address" VARCHAR(64),
    "user_agent" VARCHAR(255),
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "social_account_tokens" (
    "id" UUID NOT NULL,
    "social_account_id" UUID NOT NULL,
    "encrypted_access_token" TEXT NOT NULL,
    "encrypted_refresh_token" TEXT,
    "scopes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "token_type" VARCHAR(32) NOT NULL DEFAULT 'Bearer',
    "expires_at" TIMESTAMP(3),
    "refresh_expires_at" TIMESTAMP(3),
    "last_refreshed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "social_account_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_strategies" (
    "id" UUID NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "is_template" BOOLEAN NOT NULL DEFAULT false,
    "social_account_id" UUID,
    "niche_id" UUID,
    "content_pillar_id" UUID,
    "target_audience" TEXT NOT NULL,
    "tone_of_voice" VARCHAR(150) NOT NULL,
    "brand_guidelines" TEXT,
    "content_objectives" TEXT,
    "content_formats" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "keywords" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "hashtags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "language" VARCHAR(16) NOT NULL DEFAULT 'id',
    "created_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "content_strategies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_revisions" (
    "id" UUID NOT NULL,
    "content_post_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "changed_by_id" UUID,
    "change_summary" VARCHAR(255),
    "snapshot" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "content_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_generations" (
    "id" UUID NOT NULL,
    "type" "AiGenerationType" NOT NULL,
    "status" "AiGenerationStatus" NOT NULL DEFAULT 'PENDING',
    "provider" VARCHAR(64) NOT NULL,
    "model" VARCHAR(80),
    "prompt_version" VARCHAR(32) NOT NULL DEFAULT 'v1.0.0',
    "is_mock" BOOLEAN NOT NULL DEFAULT true,
    "social_account_id" UUID,
    "niche_id" UUID,
    "content_pillar_id" UUID,
    "content_post_id" UUID,
    "created_by_id" UUID,
    "input_context" JSONB NOT NULL,
    "output_data" JSONB,
    "prompt_tokens" INTEGER,
    "completion_tokens" INTEGER,
    "estimated_cost_usd" DOUBLE PRECISION,
    "latency_ms" INTEGER,
    "error_message" TEXT,
    "queue_job_id" VARCHAR(128),
    "approved_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_generations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "analytics_snapshots" (
    "id" UUID NOT NULL,
    "social_account_id" UUID NOT NULL,
    "content_post_id" UUID,
    "source" "AnalyticsSource" NOT NULL DEFAULT 'MANUAL_ENTRY',
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "views" INTEGER NOT NULL DEFAULT 0,
    "likes" INTEGER NOT NULL DEFAULT 0,
    "comments" INTEGER NOT NULL DEFAULT 0,
    "shares" INTEGER NOT NULL DEFAULT 0,
    "followers" INTEGER NOT NULL DEFAULT 0,
    "engagement_rate" DOUBLE PRECISION,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "analytics_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "type" "NotificationType" NOT NULL DEFAULT 'INFO',
    "title" VARCHAR(160) NOT NULL,
    "message" TEXT NOT NULL,
    "entity_type" VARCHAR(80),
    "entity_id" VARCHAR(128),
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "read_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_preferences" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "in_app_enabled" BOOLEAN NOT NULL DEFAULT true,
    "publishing_alerts" BOOLEAN NOT NULL DEFAULT true,
    "approval_alerts" BOOLEAN NOT NULL DEFAULT true,
    "auth_expiry_alerts" BOOLEAN NOT NULL DEFAULT true,
    "ai_completion_alerts" BOOLEAN NOT NULL DEFAULT true,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "system_settings" (
    "id" UUID NOT NULL,
    "key" VARCHAR(120) NOT NULL,
    "category" VARCHAR(64) NOT NULL,
    "value" JSONB NOT NULL,
    "is_sensitive" BOOLEAN NOT NULL DEFAULT false,
    "updated_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "system_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_sessions_token_hash_key" ON "user_sessions"("token_hash");

-- CreateIndex
CREATE INDEX "user_sessions_user_id_idx" ON "user_sessions"("user_id");

-- CreateIndex
CREATE INDEX "user_sessions_expires_at_idx" ON "user_sessions"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "social_account_tokens_social_account_id_key" ON "social_account_tokens"("social_account_id");

-- CreateIndex
CREATE INDEX "social_account_tokens_expires_at_idx" ON "social_account_tokens"("expires_at");

-- CreateIndex
CREATE INDEX "content_strategies_is_template_idx" ON "content_strategies"("is_template");

-- CreateIndex
CREATE INDEX "content_strategies_social_account_id_idx" ON "content_strategies"("social_account_id");

-- CreateIndex
CREATE INDEX "content_strategies_niche_id_idx" ON "content_strategies"("niche_id");

-- CreateIndex
CREATE INDEX "content_revisions_content_post_id_idx" ON "content_revisions"("content_post_id");

-- CreateIndex
CREATE UNIQUE INDEX "content_revisions_content_post_id_version_key" ON "content_revisions"("content_post_id", "version");

-- CreateIndex
CREATE INDEX "ai_generations_type_idx" ON "ai_generations"("type");

-- CreateIndex
CREATE INDEX "ai_generations_status_idx" ON "ai_generations"("status");

-- CreateIndex
CREATE INDEX "ai_generations_social_account_id_idx" ON "ai_generations"("social_account_id");

-- CreateIndex
CREATE INDEX "ai_generations_created_by_id_idx" ON "ai_generations"("created_by_id");

-- CreateIndex
CREATE INDEX "ai_generations_created_at_idx" ON "ai_generations"("created_at");

-- CreateIndex
CREATE INDEX "analytics_snapshots_social_account_id_idx" ON "analytics_snapshots"("social_account_id");

-- CreateIndex
CREATE INDEX "analytics_snapshots_content_post_id_idx" ON "analytics_snapshots"("content_post_id");

-- CreateIndex
CREATE INDEX "analytics_snapshots_source_idx" ON "analytics_snapshots"("source");

-- CreateIndex
CREATE INDEX "analytics_snapshots_recorded_at_idx" ON "analytics_snapshots"("recorded_at");

-- CreateIndex
CREATE INDEX "notifications_user_id_is_read_idx" ON "notifications"("user_id", "is_read");

-- CreateIndex
CREATE INDEX "notifications_created_at_idx" ON "notifications"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "notification_preferences_user_id_key" ON "notification_preferences"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "system_settings_key_key" ON "system_settings"("key");

-- CreateIndex
CREATE INDEX "system_settings_category_idx" ON "system_settings"("category");

-- CreateIndex
CREATE INDEX "content_posts_niche_id_idx" ON "content_posts"("niche_id");

-- CreateIndex
CREATE INDEX "content_posts_parent_post_id_idx" ON "content_posts"("parent_post_id");

-- CreateIndex
CREATE INDEX "media_assets_uploaded_by_id_idx" ON "media_assets"("uploaded_by_id");

-- CreateIndex
CREATE INDEX "media_assets_processing_status_idx" ON "media_assets"("processing_status");

-- CreateIndex
CREATE INDEX "social_accounts_owner_id_idx" ON "social_accounts"("owner_id");

-- CreateIndex
CREATE INDEX "social_accounts_archived_at_idx" ON "social_accounts"("archived_at");

-- CreateIndex
CREATE INDEX "users_organization_name_idx" ON "users"("organization_name");

-- AddForeignKey
ALTER TABLE "user_sessions" ADD CONSTRAINT "user_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_accounts" ADD CONSTRAINT "social_accounts_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_account_tokens" ADD CONSTRAINT "social_account_tokens_social_account_id_fkey" FOREIGN KEY ("social_account_id") REFERENCES "social_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_strategies" ADD CONSTRAINT "content_strategies_social_account_id_fkey" FOREIGN KEY ("social_account_id") REFERENCES "social_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_strategies" ADD CONSTRAINT "content_strategies_niche_id_fkey" FOREIGN KEY ("niche_id") REFERENCES "niches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_strategies" ADD CONSTRAINT "content_strategies_content_pillar_id_fkey" FOREIGN KEY ("content_pillar_id") REFERENCES "content_pillars"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_strategies" ADD CONSTRAINT "content_strategies_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_posts" ADD CONSTRAINT "content_posts_niche_id_fkey" FOREIGN KEY ("niche_id") REFERENCES "niches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_posts" ADD CONSTRAINT "content_posts_parent_post_id_fkey" FOREIGN KEY ("parent_post_id") REFERENCES "content_posts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_posts" ADD CONSTRAINT "content_posts_approved_by_id_fkey" FOREIGN KEY ("approved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_revisions" ADD CONSTRAINT "content_revisions_content_post_id_fkey" FOREIGN KEY ("content_post_id") REFERENCES "content_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_revisions" ADD CONSTRAINT "content_revisions_changed_by_id_fkey" FOREIGN KEY ("changed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_generations" ADD CONSTRAINT "ai_generations_social_account_id_fkey" FOREIGN KEY ("social_account_id") REFERENCES "social_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_generations" ADD CONSTRAINT "ai_generations_niche_id_fkey" FOREIGN KEY ("niche_id") REFERENCES "niches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_generations" ADD CONSTRAINT "ai_generations_content_pillar_id_fkey" FOREIGN KEY ("content_pillar_id") REFERENCES "content_pillars"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_generations" ADD CONSTRAINT "ai_generations_content_post_id_fkey" FOREIGN KEY ("content_post_id") REFERENCES "content_posts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_generations" ADD CONSTRAINT "ai_generations_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analytics_snapshots" ADD CONSTRAINT "analytics_snapshots_social_account_id_fkey" FOREIGN KEY ("social_account_id") REFERENCES "social_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analytics_snapshots" ADD CONSTRAINT "analytics_snapshots_content_post_id_fkey" FOREIGN KEY ("content_post_id") REFERENCES "content_posts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
