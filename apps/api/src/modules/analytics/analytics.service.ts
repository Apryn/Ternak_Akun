import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { RecordAnalyticsDto } from "@ternak-akun/contracts";
import { AuditService } from "../audit/audit.service";
import type { AuthenticatedPrincipal } from "../auth/rbac.boundary";
import { DatabaseService } from "../database/database.service";

@Injectable()
export class AnalyticsService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  async getOverview(socialAccountId?: string) {
    const where = socialAccountId ? { socialAccountId } : undefined;
    const [snapshots, bySource, recentPublishing] = await Promise.all([
      this.database.client.analyticsSnapshot.findMany({
        where,
        include: {
          socialAccount: { select: { id: true, handle: true, displayName: true } },
          contentPost: { select: { id: true, title: true } },
        },
        orderBy: { recordedAt: "desc" },
        take: 100,
      }),
      this.database.client.analyticsSnapshot.groupBy({
        by: ["source"],
        where,
        _count: { id: true },
        _sum: { views: true, likes: true, comments: true, shares: true },
      }),
      this.database.client.publishingJob.findMany({
        where,
        include: {
          socialAccount: { select: { id: true, handle: true } },
          contentPost: { select: { id: true, title: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 15,
      }),
    ]);

    const totals = snapshots.reduce(
      (acc, s) => {
        acc.views += s.views;
        acc.likes += s.likes;
        acc.comments += s.comments;
        acc.shares += s.shares;
        return acc;
      },
      { views: 0, likes: 0, comments: 0, shares: 0 },
    );

    const engagementRate =
      totals.views > 0
        ? Number((((totals.likes + totals.comments + totals.shares) / totals.views) * 100).toFixed(2))
        : null;

    return {
      disclaimer:
        "Metrics strictly distinguish between OFFICIAL_API, MANUAL_ENTRY, and INTERNAL_APP sources. Unverified claims such as shadowban detection are intentionally excluded.",
      totals: {
        ...totals,
        engagementRate,
        snapshotCount: snapshots.length,
      },
      bySource: bySource.map((row) => ({
        source: row.source,
        count: row._count.id,
        views: row._sum.views ?? 0,
        likes: row._sum.likes ?? 0,
        comments: row._sum.comments ?? 0,
        shares: row._sum.shares ?? 0,
      })),
      snapshots,
      recentPublishing,
    };
  }

  async recordSnapshot(actor: AuthenticatedPrincipal, dto: RecordAnalyticsDto) {
    const account = await this.database.client.socialAccount.findUnique({
      where: { id: dto.socialAccountId },
    });
    if (!account) throw new NotFoundException("Social account not found");

    const engagementRate =
      dto.views > 0
        ? Number((((dto.likes + dto.comments + dto.shares) / dto.views) * 100).toFixed(2))
        : null;

    const created = await this.database.client.analyticsSnapshot.create({
      data: {
        socialAccountId: dto.socialAccountId,
        contentPostId: dto.contentPostId ?? null,
        source: dto.source,
        recordedAt: dto.recordedAt ? new Date(dto.recordedAt) : new Date(),
        views: dto.views,
        likes: dto.likes,
        comments: dto.comments,
        shares: dto.shares,
        followers: dto.followers,
        engagementRate,
        notes: dto.notes ?? null,
      },
      include: {
        socialAccount: { select: { id: true, handle: true, displayName: true } },
        contentPost: { select: { id: true, title: true } },
      },
    });

    await this.audit.record({
      actorUserId: actor.userId,
      action: "analytics.snapshot.recorded",
      resourceType: "analytics_snapshot",
      resourceId: created.id,
      metadata: { source: dto.source, views: dto.views, socialAccountId: dto.socialAccountId },
    });

    return created;
  }

  async getAccountHealthOverview() {
    const now = new Date();
    const soonThreshold = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const accounts = await this.database.client.socialAccount.findMany({
      where: { archivedAt: null },
      include: {
        niche: { select: { id: true, name: true } },
        tokenVault: { select: { expiresAt: true, scopes: true, lastRefreshedAt: true } },
        publishingJobs: {
          orderBy: { createdAt: "desc" },
          take: 5,
          select: { id: true, status: true, lastError: true, createdAt: true },
        },
        contentPosts: {
          where: { status: "SCHEDULED", scheduledFor: { gte: now } },
          select: { id: true, scheduledFor: true },
        },
      },
      orderBy: { handle: "asc" },
    });

    const items = accounts.map((acc) => {
      const warnings: string[] = [];

      if (acc.status === "DISCONNECTED" || acc.status === "ERROR") {
        warnings.push(`Account status is ${acc.status}.`);
      }
      if (acc.publishingEligibility !== "PUBLISHING_ELIGIBLE") {
        warnings.push(`Official TikTok API eligibility: ${acc.publishingEligibility} (manual workflow active).`);
      }
      if (acc.tokenVault?.expiresAt) {
        if (acc.tokenVault.expiresAt <= now) {
          warnings.push("OAuth token has expired and requires re-authorization.");
        } else if (acc.tokenVault.expiresAt <= soonThreshold) {
          warnings.push("OAuth token expires within 7 days.");
        }
      }
      const recentFailures = acc.publishingJobs.filter((j) => j.status === "FAILED").length;
      if (recentFailures > 0) {
        warnings.push(`${recentFailures} recent publishing failure(s) recorded.`);
      }
      if (acc.contentPosts.length === 0) {
        warnings.push("No upcoming scheduled content posts.");
      }

      const healthState =
        acc.status === "ERROR" || recentFailures > 0
          ? "ATTENTION_REQUIRED"
          : warnings.length > 0
            ? "WARNING"
            : "HEALTHY";

      return {
        accountId: acc.id,
        handle: acc.handle,
        displayName: acc.displayName,
        niche: acc.niche?.name ?? null,
        status: acc.status,
        publishingEligibility: acc.publishingEligibility,
        healthState,
        upcomingScheduledCount: acc.contentPosts.length,
        recentFailureCount: recentFailures,
        tokenExpiresAt: acc.tokenVault?.expiresAt?.toISOString() ?? null,
        warnings,
      };
    });

    return {
      disclaimer:
        "Account health reflects observable integration status, OAuth expiry, publishing logs, and schedule coverage. The platform does not claim shadowban detection or ban immunity.",
      summary: {
        total: items.length,
        healthy: items.filter((i) => i.healthState === "HEALTHY").length,
        warning: items.filter((i) => i.healthState === "WARNING").length,
        attentionRequired: items.filter((i) => i.healthState === "ATTENTION_REQUIRED").length,
      },
      items,
    };
  }
}
