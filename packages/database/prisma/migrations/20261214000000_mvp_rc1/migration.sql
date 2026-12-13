-- CreateEnum
CREATE TYPE "PublishingMode" AS ENUM ('OFFICIAL_API', 'MANUAL_WORKFLOW', 'EXPORT_ONLY');

-- CreateEnum
CREATE TYPE "MediaProcessingStatus" AS ENUM ('UPLOADED', 'PROCESSING', 'READY', 'FAILED', 'FALLBACK_METADATA_ONLY');

-- CreateEnum
CREATE TYPE "AiGenerationType" AS ENUM ('IDEA', 'SCRIPT', 'CAPTION', 'HOOK', 'CTA', 'HASHTAGS', 'VARIATION', 'CALENDAR', 'QUALITY_REVIEW', 'POLICY_CHECK');

-- CreateEnum
CREATE TYPE "AiGenerationStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "AnalyticsSource" AS ENUM ('OFFICIAL_API', 'MANUAL_ENTRY', 'INTERNAL_APP');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('INFO', 'WARNING', 'ERROR', 'APPROVAL', 'PUBLISHING', 'AUTH_EXPIRY');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ContentStatus" ADD VALUE 'DRAFT';
ALTER TYPE "ContentStatus" ADD VALUE 'AI_GENERATED';
ALTER TYPE "ContentStatus" ADD VALUE 'EDITING';
ALTER TYPE "ContentStatus" ADD VALUE 'PENDING_APPROVAL';
ALTER TYPE "ContentStatus" ADD VALUE 'PROCESSING';
ALTER TYPE "ContentStatus" ADD VALUE 'ARCHIVED';
