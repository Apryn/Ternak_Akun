import { Body, Controller, Get, Inject, Param, Patch, Post, Put, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { redactSecrets } from "@ternak-akun/config";
import {
  PERMISSIONS,
  updateSettingDtoSchema,
  type UpdateSettingDto,
} from "@ternak-akun/contracts";
import type { Prisma } from "@ternak-akun/database";
import { z } from "zod";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import { AuditService } from "../audit/audit.service";
import {
  CurrentUser,
  RequirePermissions,
  type AuthenticatedPrincipal,
} from "../auth/rbac.boundary";
import { DatabaseService } from "../database/database.service";

const notificationPrefsSchema = z.object({
  inAppEnabled: z.boolean().optional(),
  publishingAlerts: z.boolean().optional(),
  approvalAlerts: z.boolean().optional(),
  authExpiryAlerts: z.boolean().optional(),
  aiCompletionAlerts: z.boolean().optional(),
});

@ApiTags("Audit, Notifications & Settings")
@ApiBearerAuth()
@Controller()
export class GovernanceController {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  @Get("audit-logs")
  @RequirePermissions(PERMISSIONS.AUDIT_READ)
  @ApiOperation({ summary: "Query immutable audit logs with actor, action, and entity filters" })
  async listAuditLogs(
    @Query("action") action?: string,
    @Query("resourceType") resourceType?: string,
    @Query("limit") limit?: string,
  ) {
    const take = Math.min(200, Math.max(1, Number(limit) || 50));
    const logs = await this.database.client.auditLog.findMany({
      where: {
        ...(action ? { action: { contains: action, mode: "insensitive" } } : {}),
        ...(resourceType ? { resourceType } : {}),
      },
      include: { actor: { select: { id: true, fullName: true, email: true } } },
      orderBy: { createdAt: "desc" },
      take,
    });
    return logs.map((l) => ({
      id: l.id,
      action: l.action,
      resourceType: l.resourceType,
      resourceId: l.resourceId,
      actor: l.actor,
      ipAddress: l.ipAddress,
      metadata: redactSecrets(l.metadata),
      createdAt: l.createdAt.toISOString(),
    }));
  }

  @Get("notifications")
  @ApiOperation({ summary: "List in-app notifications for current authenticated user" })
  async listNotifications(@CurrentUser() actor: AuthenticatedPrincipal) {
    const items = await this.database.client.notification.findMany({
      where: { userId: actor.userId },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    const unreadCount = items.filter((i) => !i.isRead).length;
    return { unreadCount, items };
  }

  @Patch("notifications/:id/read")
  @ApiOperation({ summary: "Mark a notification as read" })
  async markRead(@CurrentUser() actor: AuthenticatedPrincipal, @Param("id") id: string) {
    await this.database.client.notification.updateMany({
      where: { id, userId: actor.userId },
      data: { isRead: true, readAt: new Date() },
    });
    return { read: true };
  }

  @Post("notifications/read-all")
  @ApiOperation({ summary: "Mark all notifications as read for current user" })
  async markAllRead(@CurrentUser() actor: AuthenticatedPrincipal) {
    const res = await this.database.client.notification.updateMany({
      where: { userId: actor.userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
    return { markedRead: res.count };
  }

  @Get("notifications/preferences")
  @ApiOperation({ summary: "Get notification preferences for current user" })
  async getPreferences(@CurrentUser() actor: AuthenticatedPrincipal) {
    return this.database.client.notificationPreference.upsert({
      where: { userId: actor.userId },
      update: {},
      create: { userId: actor.userId },
    });
  }

  @Patch("notifications/preferences")
  @ApiOperation({ summary: "Update notification preferences for current user" })
  async updatePreferences(
    @CurrentUser() actor: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(notificationPrefsSchema)) body: z.infer<typeof notificationPrefsSchema>,
  ) {
    return this.database.client.notificationPreference.upsert({
      where: { userId: actor.userId },
      update: body,
      create: { userId: actor.userId, ...body },
    });
  }

  @Get("settings")
  @RequirePermissions(PERMISSIONS.SETTINGS_READ)
  @ApiOperation({ summary: "List system settings (secrets always redacted)" })
  async listSettings(@Query("category") category?: string) {
    const rows = await this.database.client.systemSetting.findMany({
      where: category ? { category } : undefined,
      orderBy: [{ category: "asc" }, { key: "asc" }],
    });
    return rows.map((row) => ({
      ...row,
      value: row.isSensitive ? { redacted: true } : redactSecrets(row.value),
    }));
  }

  @Put("settings/:key")
  @RequirePermissions(PERMISSIONS.SETTINGS_WRITE)
  @ApiOperation({ summary: "Upsert a non-secret system setting with audit logging" })
  async upsertSetting(
    @CurrentUser() actor: AuthenticatedPrincipal,
    @Param("key") key: string,
    @Body(new ZodValidationPipe(updateSettingDtoSchema)) body: UpdateSettingDto,
  ) {
    const sanitized = redactSecrets(body.value) as Prisma.InputJsonValue;
    const saved = await this.database.client.systemSetting.upsert({
      where: { key },
      update: { category: body.category, value: sanitized, updatedById: actor.userId },
      create: {
        key,
        category: body.category,
        value: sanitized,
        isSensitive: false,
        updatedById: actor.userId,
      },
    });

    await this.audit.record({
      actorUserId: actor.userId,
      action: "settings.updated",
      resourceType: "system_setting",
      resourceId: key,
      metadata: { category: body.category },
    });

    return saved;
  }
}
