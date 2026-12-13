import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  QUEUE_NAMES,
  type RecordManualPublishDto,
  type SchedulePublishingDto,
} from "@ternak-akun/contracts";
import type { Prisma } from "@ternak-akun/database";
import {
  buildManualExportPackage,
  TikTokOfficialPlatformAdapter,
} from "@ternak-akun/platform-adapters";
import crypto from "node:crypto";
import { AuditService } from "../audit/audit.service";
import type { AuthenticatedPrincipal } from "../auth/rbac.boundary";
import { AppConfigService } from "../config/config.service";
import { DatabaseService } from "../database/database.service";
import { QueueService } from "../queue/queue.service";

@Injectable()
export class PublishingService {
  private readonly tiktokAdapter: TikTokOfficialPlatformAdapter;

  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AppConfigService) private readonly config: AppConfigService,
    @Inject(QueueService) private readonly queueService: QueueService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {
    this.tiktokAdapter = new TikTokOfficialPlatformAdapter({
      clientKey: this.config.env.TIKTOK_CLIENT_KEY,
      clientSecret: this.config.env.TIKTOK_CLIENT_SECRET,
      auditApproved: false,
    });
  }

  async listJobs(query: { status?: string; socialAccountId?: string }) {
    const [jobs, queueHealth] = await Promise.all([
      this.database.client.publishingJob.findMany({
        where: {
          ...(query.status ? { status: query.status as never } : {}),
          ...(query.socialAccountId ? { socialAccountId: query.socialAccountId } : {}),
        },
        include: {
          contentPost: {
            select: { id: true, title: true, status: true, caption: true, hashtags: true },
          },
          socialAccount: {
            select: { id: true, handle: true, displayName: true, publishingEligibility: true },
          },
          logs: { orderBy: { createdAt: "desc" }, take: 5 },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      this.queueService.checkHealth(),
    ]);

    return {
      officialTikTokApiEligible: false,
      defaultMode: "MANUAL_WORKFLOW",
      queueHealth,
      items: jobs,
    };
  }

  async getJobDetail(id: string) {
    const job = await this.database.client.publishingJob.findUnique({
      where: { id },
      include: {
        contentPost: { include: { mediaAssets: true } },
        socialAccount: true,
        logs: { orderBy: { createdAt: "desc" } },
      },
    });
    if (!job) throw new NotFoundException("Publishing job not found");
    return {
      ...job,
      contentPost: {
        ...job.contentPost,
        mediaAssets: job.contentPost.mediaAssets.map((m) => ({
          ...m,
          sizeBytes: m.sizeBytes !== null ? Number(m.sizeBytes) : null,
        })),
      },
    };
  }

  async schedulePublishing(actor: AuthenticatedPrincipal, dto: SchedulePublishingDto) {
    const post = await this.database.client.contentPost.findUnique({
      where: { id: dto.contentPostId },
      include: { socialAccount: true, mediaAssets: true },
    });
    if (!post) throw new NotFoundException("Content post not found");

    // Pre-publish validation checklist
    const validationErrors: string[] = [];
    if (post.archivedAt) {
      validationErrors.push("Archived content cannot be scheduled.");
    }
    if (post.status !== "APPROVED" && post.status !== "SCHEDULED") {
      validationErrors.push(`Content must be APPROVED before scheduling (current status: ${post.status}).`);
    }
    if (!post.title || post.title.trim().length < 2) {
      validationErrors.push("Content metadata (title) is incomplete.");
    }
    if (!dto.userConsentRecorded) {
      validationErrors.push("Explicit user consent must be recorded before scheduling publication.");
    }
    const scheduledDate = new Date(dto.scheduledFor);
    if (Number.isNaN(scheduledDate.getTime())) {
      validationErrors.push("Scheduled time is invalid.");
    }

    if (validationErrors.length > 0) {
      throw new BadRequestException(validationErrors.join(" "));
    }

    // Idempotency check (prevents duplicate publishing jobs)
    const idempotencyKey =
      dto.idempotencyKey ||
      `pub__${post.id}__${scheduledDate.toISOString().slice(0, 16).replace(/[:]/g, "-")}`;

    const existingJob = await this.database.client.publishingJob.findUnique({
      where: { idempotencyKey },
      include: { logs: true },
    });
    if (existingJob) {
      return { deduplicated: true, job: existingJob };
    }

    const eligibility = await this.tiktokAdapter.validatePublishingEligibility(post.socialAccountId);
    const mode = eligibility.eligible ? "OFFICIAL_API" : "MANUAL_WORKFLOW";

    const exportPackage = buildManualExportPackage({
      accountHandle: post.socialAccount.handle,
      title: post.title,
      caption: post.caption,
      hashtags: post.hashtags,
      mediaKeys: post.mediaAssets.map((m) => m.storageKey),
    });

    const jobRecord = await this.database.client.publishingJob.create({
      data: {
        contentPostId: post.id,
        socialAccountId: post.socialAccountId,
        idempotencyKey,
        mode,
        status: "PENDING",
        userConsentRecorded: dto.userConsentRecorded,
        privacyLevel: dto.privacyLevel,
        scheduledFor: scheduledDate,
        exportPackage: exportPackage as unknown as Prisma.InputJsonValue,
        logs: {
          create: {
            level: "INFO",
            message:
              mode === "OFFICIAL_API"
                ? "Scheduled for official TikTok Content Posting API submission."
                : `Scheduled in MANUAL_WORKFLOW mode (official TikTok API disabled: ${eligibility.reasons.join(" ")}). Export-ready package generated.`,
            metadata: {
              mode,
              scheduledFor: scheduledDate.toISOString(),
              mediaCount: post.mediaAssets.length,
            },
          },
        },
      },
      include: { logs: true },
    });

    const delayMs = Math.max(0, scheduledDate.getTime() - Date.now());
    const queue = this.queueService.getQueue(QUEUE_NAMES.PUBLISHING);
    const bullJob = await queue.add(
      "publishing.dispatch",
      {
        publishingJobId: jobRecord.id,
        idempotencyKey,
        mode,
      },
      {
        jobId: `pub__${jobRecord.id}`,
        delay: Math.min(delayMs, 24 * 60 * 60 * 1000),
      },
    );

    const updatedJob = await this.database.client.$transaction(async (tx) => {
      await tx.contentPost.update({
        where: { id: post.id },
        data: { status: "SCHEDULED", scheduledFor: scheduledDate },
      });
      return tx.publishingJob.update({
        where: { id: jobRecord.id },
        data: { queueJobId: bullJob.id ?? null },
        include: { logs: true },
      });
    });

    await this.audit.record({
      actorUserId: actor.userId,
      action: "publishing.scheduled",
      resourceType: "publishing_job",
      resourceId: updatedJob.id,
      metadata: { contentPostId: post.id, mode, idempotencyKey },
    });

    return { deduplicated: false, job: updatedJob };
  }

  async cancelJob(actor: AuthenticatedPrincipal, id: string) {
    const job = await this.database.client.publishingJob.findUnique({ where: { id } });
    if (!job) throw new NotFoundException("Publishing job not found");
    if (job.status === "PUBLISHED" || job.status === "PROCESSING") {
      throw new BadRequestException(`Cannot cancel publishing job in status ${job.status}`);
    }

    if (job.queueJobId) {
      const queue = this.queueService.getQueue(QUEUE_NAMES.PUBLISHING);
      const bullJob = await queue.getJob(job.queueJobId);
      if (bullJob) {
        await bullJob.remove().catch(() => undefined);
      }
    }

    const cancelled = await this.database.client.$transaction(async (tx) => {
      await tx.publishingLog.create({
        data: {
          publishingJobId: id,
          level: "WARN",
          message: `Publishing job cancelled by ${actor.fullName}.`,
        },
      });
      await tx.contentPost.update({
        where: { id: job.contentPostId },
        data: { status: "APPROVED" },
      });
      return tx.publishingJob.update({
        where: { id },
        data: { status: "CANCELLED" },
        include: { logs: { orderBy: { createdAt: "desc" } } },
      });
    });

    await this.audit.record({
      actorUserId: actor.userId,
      action: "publishing.cancelled",
      resourceType: "publishing_job",
      resourceId: id,
    });

    return cancelled;
  }

  async markManualPublished(
    actor: AuthenticatedPrincipal,
    id: string,
    dto: RecordManualPublishDto,
  ) {
    const job = await this.database.client.publishingJob.findUnique({ where: { id } });
    if (!job) throw new NotFoundException("Publishing job not found");
    if (job.status === "PUBLISHED") {
      return job;
    }

    const now = new Date();
    const updated = await this.database.client.$transaction(async (tx) => {
      await tx.publishingLog.create({
        data: {
          publishingJobId: id,
          level: "INFO",
          message: `Manual TikTok publication confirmed by ${actor.fullName}.`,
          metadata: { externalPostUrl: dto.externalPostUrl ?? null, notes: dto.notes ?? null },
        },
      });
      await tx.contentPost.update({
        where: { id: job.contentPostId },
        data: { status: "PUBLISHED", publishedAt: now },
      });
      return tx.publishingJob.update({
        where: { id },
        data: {
          status: "PUBLISHED",
          completedAt: now,
          manualPublishedById: actor.userId,
          manualNotes: dto.notes ?? null,
          externalPublishId: dto.externalPostUrl ?? `manual_${crypto.randomBytes(6).toString("hex")}`,
        },
        include: { logs: { orderBy: { createdAt: "desc" } } },
      });
    });

    await this.database.client.notification.create({
      data: {
        userId: actor.userId,
        type: "PUBLISHING",
        title: "Manual Publication Recorded",
        message: `Publishing job ${id.slice(0, 8)} marked as published via manual workflow.`,
        entityType: "publishing_job",
        entityId: id,
      },
    });

    await this.audit.record({
      actorUserId: actor.userId,
      action: "publishing.manual_confirmed",
      resourceType: "publishing_job",
      resourceId: id,
      metadata: { externalPostUrl: dto.externalPostUrl ?? null },
    });

    return updated;
  }
}
