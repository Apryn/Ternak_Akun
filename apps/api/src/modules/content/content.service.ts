import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { CreateContentPostDto, UpdateContentPostDto } from "@ternak-akun/contracts";
import { AuditService } from "../audit/audit.service";
import type { AuthenticatedPrincipal } from "../auth/rbac.boundary";
import { DatabaseService } from "../database/database.service";

const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;

function formatJakartaDateKey(date: Date): string {
  const shifted = new Date(date.getTime() + JAKARTA_OFFSET_MS);
  return shifted.toISOString().slice(0, 10);
}

@Injectable()
export class ContentService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  private async detectDuplicateWarning(
    socialAccountId: string,
    title: string,
    excludeId?: string,
  ): Promise<string | null> {
    const similar = await this.database.client.contentPost.findFirst({
      where: {
        socialAccountId,
        archivedAt: null,
        title: { equals: title.trim(), mode: "insensitive" },
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      select: { id: true, title: true, status: true },
    });
    if (!similar) return null;
    return `Potential duplicate detected: post "${similar.title}" (${similar.status}) already exists for this account.`;
  }

  async listPosts(query: {
    search?: string;
    status?: string;
    socialAccountId?: string;
    nicheId?: string;
    contentPillarId?: string;
    includeArchived?: boolean;
    page?: number;
    pageSize?: number;
  }) {
    const page = Math.max(1, Number(query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(query.pageSize) || 20));
    const where = {
      ...(query.includeArchived ? {} : { archivedAt: null }),
      ...(query.status ? { status: query.status as never } : {}),
      ...(query.socialAccountId ? { socialAccountId: query.socialAccountId } : {}),
      ...(query.nicheId ? { nicheId: query.nicheId } : {}),
      ...(query.contentPillarId ? { contentPillarId: query.contentPillarId } : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: "insensitive" as const } },
              { caption: { contains: query.search, mode: "insensitive" as const } },
              { scriptText: { contains: query.search, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [total, items] = await Promise.all([
      this.database.client.contentPost.count({ where }),
      this.database.client.contentPost.findMany({
        where,
        include: {
          socialAccount: { select: { id: true, handle: true, displayName: true } },
          niche: { select: { id: true, name: true } },
          contentPillar: { select: { id: true, name: true } },
          createdBy: { select: { id: true, fullName: true } },
          approvedBy: { select: { id: true, fullName: true } },
          _count: { select: { variations: true, mediaAssets: true, revisions: true } },
        },
        orderBy: { updatedAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      items,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
    };
  }

  async getPostDetail(id: string) {
    const post = await this.database.client.contentPost.findUnique({
      where: { id },
      include: {
        socialAccount: true,
        niche: true,
        contentPillar: true,
        createdBy: { select: { id: true, fullName: true, email: true } },
        approvedBy: { select: { id: true, fullName: true, email: true } },
        variations: { orderBy: { createdAt: "asc" } },
        mediaAssets: { orderBy: { createdAt: "desc" } },
        revisions: {
          orderBy: { version: "desc" },
          include: { changedBy: { select: { id: true, fullName: true } } },
        },
        publishingJobs: {
          orderBy: { createdAt: "desc" },
          include: { logs: { orderBy: { createdAt: "desc" }, take: 5 } },
        },
      },
    });
    if (!post) throw new NotFoundException("Content post not found");
    return {
      ...post,
      mediaAssets: post.mediaAssets.map((m) => ({
        ...m,
        sizeBytes: m.sizeBytes !== null ? Number(m.sizeBytes) : null,
      })),
    };
  }

  async createPost(actor: AuthenticatedPrincipal, dto: CreateContentPostDto) {
    const account = await this.database.client.socialAccount.findUnique({
      where: { id: dto.socialAccountId },
    });
    if (!account) throw new NotFoundException("Target social account not found");

    const duplicateWarning = await this.detectDuplicateWarning(dto.socialAccountId, dto.title);

    const created = await this.database.client.contentPost.create({
      data: {
        socialAccountId: dto.socialAccountId,
        nicheId: dto.nicheId ?? account.nicheId,
        contentPillarId: dto.contentPillarId ?? null,
        parentPostId: dto.parentPostId ?? null,
        createdById: actor.userId,
        title: dto.title.trim(),
        hookText: dto.hookText ?? null,
        scriptText: dto.scriptText ?? null,
        ctaText: dto.ctaText ?? null,
        caption: dto.caption ?? null,
        hashtags: dto.hashtags,
        contentFormat: dto.contentFormat ?? null,
        language: dto.language,
        variationLabel: dto.variationLabel ?? null,
        duplicateWarning,
        isAiGenerated: dto.isAiGenerated,
        status: dto.status,
        scheduledFor: dto.scheduledFor ? new Date(dto.scheduledFor) : null,
        revisions: {
          create: {
            version: 1,
            changedById: actor.userId,
            changeSummary: "Initial content creation",
            snapshot: {
              title: dto.title.trim(),
              hookText: dto.hookText ?? null,
              scriptText: dto.scriptText ?? null,
              ctaText: dto.ctaText ?? null,
              caption: dto.caption ?? null,
              hashtags: dto.hashtags,
              status: dto.status,
            },
          },
        },
      },
      include: {
        socialAccount: { select: { id: true, handle: true, displayName: true } },
        niche: { select: { id: true, name: true } },
        contentPillar: { select: { id: true, name: true } },
      },
    });

    await this.audit.record({
      actorUserId: actor.userId,
      action: "content.created",
      resourceType: "content_post",
      resourceId: created.id,
      metadata: { status: created.status, duplicateWarning: Boolean(duplicateWarning) },
    });

    return created;
  }

  async updatePost(actor: AuthenticatedPrincipal, id: string, dto: UpdateContentPostDto) {
    const existing = await this.database.client.contentPost.findUnique({
      where: { id },
      include: { revisions: { orderBy: { version: "desc" }, take: 1 } },
    });
    if (!existing) throw new NotFoundException("Content post not found");

    const nextVersion = (existing.revisions[0]?.version ?? 0) + 1;
    const nextTitle = dto.title !== undefined ? dto.title.trim() : existing.title;
    const duplicateWarning = await this.detectDuplicateWarning(
      dto.socialAccountId ?? existing.socialAccountId,
      nextTitle,
      id,
    );

    const updated = await this.database.client.contentPost.update({
      where: { id },
      data: {
        ...(dto.socialAccountId !== undefined ? { socialAccountId: dto.socialAccountId } : {}),
        ...(dto.nicheId !== undefined ? { nicheId: dto.nicheId } : {}),
        ...(dto.contentPillarId !== undefined ? { contentPillarId: dto.contentPillarId } : {}),
        ...(dto.title !== undefined ? { title: nextTitle } : {}),
        ...(dto.hookText !== undefined ? { hookText: dto.hookText } : {}),
        ...(dto.scriptText !== undefined ? { scriptText: dto.scriptText } : {}),
        ...(dto.ctaText !== undefined ? { ctaText: dto.ctaText } : {}),
        ...(dto.caption !== undefined ? { caption: dto.caption } : {}),
        ...(dto.hashtags !== undefined ? { hashtags: dto.hashtags } : {}),
        ...(dto.contentFormat !== undefined ? { contentFormat: dto.contentFormat } : {}),
        ...(dto.language !== undefined ? { language: dto.language } : {}),
        ...(dto.variationLabel !== undefined ? { variationLabel: dto.variationLabel } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.scheduledFor !== undefined
          ? { scheduledFor: dto.scheduledFor ? new Date(dto.scheduledFor) : null }
          : {}),
        duplicateWarning,
        revisions: {
          create: {
            version: nextVersion,
            changedById: actor.userId,
            changeSummary: dto.changeSummary || `Updated content (v${nextVersion})`,
            snapshot: {
              title: nextTitle,
              hookText: dto.hookText ?? existing.hookText,
              scriptText: dto.scriptText ?? existing.scriptText,
              ctaText: dto.ctaText ?? existing.ctaText,
              caption: dto.caption ?? existing.caption,
              hashtags: dto.hashtags ?? existing.hashtags,
              status: dto.status ?? existing.status,
            },
          },
        },
      },
      include: {
        socialAccount: { select: { id: true, handle: true, displayName: true } },
        revisions: { orderBy: { version: "desc" }, take: 5 },
      },
    });

    await this.audit.record({
      actorUserId: actor.userId,
      action: "content.updated",
      resourceType: "content_post",
      resourceId: id,
      metadata: { version: nextVersion, status: updated.status },
    });

    return updated;
  }

  async submitForApproval(actor: AuthenticatedPrincipal, id: string) {
    const post = await this.database.client.contentPost.findUnique({ where: { id } });
    if (!post) throw new NotFoundException("Content post not found");

    const updated = await this.updatePost(actor, id, {
      status: "PENDING_APPROVAL",
      changeSummary: "Submitted for editorial approval",
    });

    // Notify Admins & Super Admins
    const reviewers = await this.database.client.user.findMany({
      where: {
        isActive: true,
        roles: { some: { role: { name: { in: ["SUPER_ADMIN", "ADMIN", "REVIEWER"] } } } },
      },
      select: { id: true },
    });

    if (reviewers.length > 0) {
      await this.database.client.notification.createMany({
        data: reviewers.map((r) => ({
          userId: r.id,
          type: "APPROVAL",
          title: "Content Pending Approval",
          message: `"${post.title}" was submitted for approval by ${actor.fullName}.`,
          entityType: "content_post",
          entityId: post.id,
        })),
      });
    }

    return updated;
  }

  async approvePost(actor: AuthenticatedPrincipal, id: string) {
    const existing = await this.database.client.contentPost.findUnique({
      where: { id },
      include: { revisions: { orderBy: { version: "desc" }, take: 1 } },
    });
    if (!existing) throw new NotFoundException("Content post not found");

    const nextVersion = (existing.revisions[0]?.version ?? 0) + 1;
    const updated = await this.database.client.contentPost.update({
      where: { id },
      data: {
        status: "APPROVED",
        approvedById: actor.userId,
        approvedAt: new Date(),
        revisions: {
          create: {
            version: nextVersion,
            changedById: actor.userId,
            changeSummary: `Approved by ${actor.fullName}`,
            snapshot: { title: existing.title, status: "APPROVED" },
          },
        },
      },
    });

    if (existing.createdById && existing.createdById !== actor.userId) {
      await this.database.client.notification.create({
        data: {
          userId: existing.createdById,
          type: "APPROVAL",
          title: "Content Approved",
          message: `"${existing.title}" has been approved by ${actor.fullName}.`,
          entityType: "content_post",
          entityId: id,
        },
      });
    }

    await this.audit.record({
      actorUserId: actor.userId,
      action: "content.approved",
      resourceType: "content_post",
      resourceId: id,
    });

    return updated;
  }

  async rejectPost(actor: AuthenticatedPrincipal, id: string, reason?: string) {
    const existing = await this.database.client.contentPost.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("Content post not found");

    const updated = await this.updatePost(actor, id, {
      status: "REJECTED",
      changeSummary: reason ? `Rejected: ${reason}` : "Rejected during editorial review",
    });

    if (existing.createdById) {
      await this.database.client.notification.create({
        data: {
          userId: existing.createdById,
          type: "WARNING",
          title: "Content Revision Requested",
          message: `"${existing.title}" was rejected: ${reason || "See revision notes"}.`,
          entityType: "content_post",
          entityId: id,
        },
      });
    }

    await this.audit.record({
      actorUserId: actor.userId,
      action: "content.rejected",
      resourceType: "content_post",
      resourceId: id,
      metadata: { reason },
    });

    return updated;
  }

  async createVariation(
    actor: AuthenticatedPrincipal,
    parentId: string,
    body: { variationLabel: string; hookText?: string; caption?: string; ctaText?: string },
  ) {
    const parent = await this.database.client.contentPost.findUnique({ where: { id: parentId } });
    if (!parent) throw new NotFoundException("Parent content post not found");

    return this.createPost(actor, {
      socialAccountId: parent.socialAccountId,
      nicheId: parent.nicheId,
      contentPillarId: parent.contentPillarId,
      parentPostId: parent.id,
      title: `${parent.title} [${body.variationLabel}]`,
      hookText: body.hookText ?? parent.hookText ?? undefined,
      scriptText: parent.scriptText ?? undefined,
      ctaText: body.ctaText ?? parent.ctaText ?? undefined,
      caption: body.caption ?? parent.caption ?? undefined,
      hashtags: parent.hashtags,
      contentFormat: parent.contentFormat ?? undefined,
      language: parent.language,
      variationLabel: body.variationLabel,
      isAiGenerated: parent.isAiGenerated,
      status: "DRAFT",
    });
  }

  async archivePost(actor: AuthenticatedPrincipal, id: string) {
    const existing = await this.database.client.contentPost.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("Content post not found");
    const archived = await this.database.client.contentPost.update({
      where: { id },
      data: { status: "ARCHIVED", archivedAt: new Date() },
    });
    await this.audit.record({
      actorUserId: actor.userId,
      action: "content.archived",
      resourceType: "content_post",
      resourceId: id,
    });
    return archived;
  }

  async getCalendar(params: {
    view?: "daily" | "weekly" | "monthly";
    date?: string;
    socialAccountId?: string;
  }) {
    const view = params.view ?? "weekly";
    const anchor = params.date ? new Date(`${params.date}T00:00:00.000+07:00`) : new Date();
    if (Number.isNaN(anchor.getTime())) {
      throw new BadRequestException("Invalid calendar date format; expected YYYY-MM-DD");
    }

    const start = new Date(anchor);
    const end = new Date(anchor);
    if (view === "daily") {
      end.setUTCDate(end.getUTCDate() + 1);
    } else if (view === "weekly") {
      end.setUTCDate(end.getUTCDate() + 7);
    } else {
      start.setUTCDate(1);
      end.setUTCMonth(end.getUTCMonth() + 1, 1);
    }

    const posts = await this.database.client.contentPost.findMany({
      where: {
        archivedAt: null,
        ...(params.socialAccountId ? { socialAccountId: params.socialAccountId } : {}),
        OR: [
          { scheduledFor: { gte: start, lt: end } },
          { publishedAt: { gte: start, lt: end } },
        ],
      },
      include: {
        socialAccount: { select: { id: true, handle: true, displayName: true } },
        contentPillar: { select: { id: true, name: true } },
      },
      orderBy: { scheduledFor: "asc" },
    });

    const groupedByDay: Record<string, typeof posts> = {};
    for (const post of posts) {
      const refDate = post.scheduledFor ?? post.publishedAt ?? post.createdAt;
      const dayKey = formatJakartaDateKey(refDate);
      if (!groupedByDay[dayKey]) groupedByDay[dayKey] = [];
      groupedByDay[dayKey]!.push(post);
    }

    return {
      timezone: "Asia/Jakarta",
      view,
      rangeStart: start.toISOString(),
      rangeEnd: end.toISOString(),
      totalScheduled: posts.length,
      groupedByDay,
    };
  }
}
