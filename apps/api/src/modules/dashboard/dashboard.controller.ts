import { Controller, Get, Inject } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { PERMISSIONS } from "@ternak-akun/contracts";
import { RequirePermissions } from "../auth/rbac.boundary";
import { DatabaseService } from "../database/database.service";

@ApiTags("Dashboard")
@ApiBearerAuth()
@Controller("dashboard")
export class DashboardController {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  @Get("summary")
  @RequirePermissions(PERMISSIONS.ACCOUNTS_READ)
  @ApiOperation({ summary: "Get real-time operational KPIs and recent activity from PostgreSQL" })
  async getSummary() {
    const db = this.database.client;
    const [
      totalAccounts,
      activeAccounts,
      accountsNeedingAttention,
      processingContents,
      scheduledContents,
      publishedCount,
      failedPublishCount,
      recentActivities,
      analyticsAgg,
    ] = await Promise.all([
      db.socialAccount.count({ where: { archivedAt: null } }),
      db.socialAccount.count({ where: { archivedAt: null, status: "CONNECTED" } }),
      db.socialAccount.count({
        where: {
          archivedAt: null,
          OR: [
            { status: { in: ["DISCONNECTED", "ERROR"] } },
            { publishingEligibility: { not: "PUBLISHING_ELIGIBLE" } },
          ],
        },
      }),
      db.contentPost.count({
        where: { archivedAt: null, status: { in: ["GENERATING", "PROCESSING", "PENDING_APPROVAL", "QC_PENDING"] } },
      }),
      db.contentPost.count({ where: { archivedAt: null, status: "SCHEDULED" } }),
      db.publishingJob.count({ where: { status: "PUBLISHED" } }),
      db.publishingJob.count({ where: { status: "FAILED" } }),
      db.auditLog.findMany({
        take: 12,
        orderBy: { createdAt: "desc" },
        include: { actor: { select: { id: true, fullName: true, email: true } } },
      }),
      db.analyticsSnapshot.aggregate({
        _sum: { views: true, likes: true, comments: true, shares: true },
        _count: { id: true },
      }),
    ]);

    return {
      kpis: {
        totalAccounts,
        activeAccounts,
        accountsNeedingAttention,
        processingContents,
        scheduledContents,
        publishedCount,
        failedPublishCount,
      },
      performanceSummary: {
        snapshotCount: analyticsAgg._count.id,
        totalViews: analyticsAgg._sum.views ?? 0,
        totalLikes: analyticsAgg._sum.likes ?? 0,
        totalComments: analyticsAgg._sum.comments ?? 0,
        totalShares: analyticsAgg._sum.shares ?? 0,
        note:
          analyticsAgg._count.id === 0
            ? "No analytics snapshots recorded yet."
            : "Aggregated from recorded analytics snapshots (check source labels in Analytics).",
      },
      recentActivities: recentActivities.map((a) => ({
        id: a.id,
        action: a.action,
        resourceType: a.resourceType,
        resourceId: a.resourceId,
        actorName: a.actor?.fullName ?? "System",
        createdAt: a.createdAt.toISOString(),
        metadata: a.metadata,
      })),
    };
  }
}
