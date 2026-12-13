import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type {
  BulkAccountActionDto,
  CreateAccountDto,
  UpdateAccountDto,
} from "@ternak-akun/contracts";
import { TikTokOfficialPlatformAdapter } from "@ternak-akun/platform-adapters";
import crypto from "node:crypto";
import { AuditService } from "../audit/audit.service";
import type { AuthenticatedPrincipal } from "../auth/rbac.boundary";
import { AppConfigService } from "../config/config.service";
import { DatabaseService } from "../database/database.service";

@Injectable()
export class AccountsService {
  private readonly tiktokAdapter: TikTokOfficialPlatformAdapter;

  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AppConfigService) private readonly config: AppConfigService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {
    this.tiktokAdapter = new TikTokOfficialPlatformAdapter({
      clientKey: this.config.env.TIKTOK_CLIENT_KEY,
      clientSecret: this.config.env.TIKTOK_CLIENT_SECRET,
      auditApproved: false,
    });
  }

  async listAccounts(query: {
    search?: string;
    status?: string;
    nicheId?: string;
    includeArchived?: boolean;
    sortBy?: string;
    sortDir?: "asc" | "desc";
    page?: number;
    pageSize?: number;
  }) {
    const page = Math.max(1, Number(query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(query.pageSize) || 20));
    const where = {
      ...(query.includeArchived ? {} : { archivedAt: null }),
      ...(query.status ? { status: query.status as never } : {}),
      ...(query.nicheId ? { nicheId: query.nicheId } : {}),
      ...(query.search
        ? {
            OR: [
              { handle: { contains: query.search, mode: "insensitive" as const } },
              { displayName: { contains: query.search, mode: "insensitive" as const } },
              { internalNotes: { contains: query.search, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const allowedSort = new Set(["createdAt", "handle", "displayName", "status", "updatedAt"]);
    const sortBy = allowedSort.has(query.sortBy ?? "") ? query.sortBy! : "createdAt";
    const sortDir = query.sortDir === "asc" ? "asc" : "desc";

    const [total, items] = await Promise.all([
      this.database.client.socialAccount.count({ where }),
      this.database.client.socialAccount.findMany({
        where,
        include: {
          niche: { select: { id: true, name: true, slug: true } },
          owner: { select: { id: true, fullName: true, email: true } },
          tokenVault: { select: { expiresAt: true, scopes: true, lastRefreshedAt: true } },
          _count: { select: { contentPosts: true, publishingJobs: true } },
        },
        orderBy: { [sortBy]: sortDir },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      items: items.map((acc) => ({
        id: acc.id,
        platform: acc.platform,
        handle: acc.handle,
        displayName: acc.displayName,
        externalAccountId: acc.externalAccountId,
        status: acc.status,
        publishingEligibility: acc.publishingEligibility,
        nicheId: acc.nicheId,
        niche: acc.niche,
        owner: acc.owner,
        internalNotes: acc.internalNotes,
        healthSummary: acc.healthSummary,
        tokenConnected: Boolean(acc.tokenVault),
        tokenExpiresAt: acc.tokenVault?.expiresAt?.toISOString() ?? null,
        counts: acc._count,
        archivedAt: acc.archivedAt?.toISOString() ?? null,
        createdAt: acc.createdAt.toISOString(),
        updatedAt: acc.updatedAt.toISOString(),
      })),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
    };
  }

  async getAccountDetail(id: string) {
    const acc = await this.database.client.socialAccount.findUnique({
      where: { id },
      include: {
        niche: { include: { contentPillars: true } },
        owner: { select: { id: true, fullName: true, email: true } },
        tokenVault: { select: { expiresAt: true, scopes: true, lastRefreshedAt: true } },
        strategies: { orderBy: { updatedAt: "desc" } },
        contentPosts: { take: 10, orderBy: { updatedAt: "desc" } },
        publishingJobs: { take: 10, orderBy: { createdAt: "desc" } },
        analyticsSnapshots: { take: 10, orderBy: { recordedAt: "desc" } },
      },
    });
    if (!acc) {
      throw new NotFoundException("Social account not found");
    }

    const [eligibility, activityLogs] = await Promise.all([
      this.tiktokAdapter.validatePublishingEligibility(acc.id),
      this.database.client.auditLog.findMany({
        where: { resourceType: "social_account", resourceId: acc.id },
        take: 15,
        orderBy: { createdAt: "desc" },
      }),
    ]);

    return {
      ...acc,
      tokenVault: acc.tokenVault
        ? {
            connected: true,
            scopes: acc.tokenVault.scopes,
            expiresAt: acc.tokenVault.expiresAt?.toISOString() ?? null,
            lastRefreshedAt: acc.tokenVault.lastRefreshedAt?.toISOString() ?? null,
          }
        : null,
      tiktokEligibility: eligibility,
      activityLogs,
    };
  }

  async createAccount(actor: AuthenticatedPrincipal, dto: CreateAccountDto) {
    const existing = await this.database.client.socialAccount.findUnique({
      where: { platform_handle: { platform: "TIKTOK", handle: dto.handle } },
    });
    if (existing) {
      throw new ConflictException(`TikTok account ${dto.handle} already exists`);
    }

    const created = await this.database.client.socialAccount.create({
      data: {
        platform: "TIKTOK",
        handle: dto.handle,
        displayName: dto.displayName.trim(),
        nicheId: dto.nicheId ?? null,
        ownerId: actor.userId,
        status: dto.status,
        publishingEligibility: dto.publishingEligibility,
        internalNotes: dto.internalNotes ?? null,
        healthSummary: "Pending official TikTok OAuth connection; manual workflow ready.",
      },
      include: { niche: true },
    });

    await this.audit.record({
      actorUserId: actor.userId,
      action: "accounts.created",
      resourceType: "social_account",
      resourceId: created.id,
      metadata: { handle: created.handle, nicheId: created.nicheId },
    });

    return created;
  }

  async updateAccount(actor: AuthenticatedPrincipal, id: string, dto: UpdateAccountDto) {
    const existing = await this.database.client.socialAccount.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException("Social account not found");
    }

    const updated = await this.database.client.socialAccount.update({
      where: { id },
      data: {
        ...(dto.handle !== undefined ? { handle: dto.handle } : {}),
        ...(dto.displayName !== undefined ? { displayName: dto.displayName.trim() } : {}),
        ...(dto.nicheId !== undefined ? { nicheId: dto.nicheId } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.publishingEligibility !== undefined
          ? { publishingEligibility: dto.publishingEligibility }
          : {}),
        ...(dto.internalNotes !== undefined ? { internalNotes: dto.internalNotes } : {}),
        ...(dto.healthSummary !== undefined ? { healthSummary: dto.healthSummary } : {}),
      },
      include: { niche: true },
    });

    await this.audit.record({
      actorUserId: actor.userId,
      action: "accounts.updated",
      resourceType: "social_account",
      resourceId: id,
      metadata: { status: dto.status, nicheId: dto.nicheId },
    });

    return updated;
  }

  async archiveAccount(actor: AuthenticatedPrincipal, id: string) {
    const existing = await this.database.client.socialAccount.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException("Social account not found");
    }
    const archived = await this.database.client.socialAccount.update({
      where: { id },
      data: { archivedAt: new Date(), status: "DISABLED" },
    });

    await this.audit.record({
      actorUserId: actor.userId,
      action: "accounts.archived",
      resourceType: "social_account",
      resourceId: id,
      metadata: { handle: existing.handle },
    });

    return archived;
  }

  async bulkAction(actor: AuthenticatedPrincipal, dto: BulkAccountActionDto) {
    let affected = 0;
    if (dto.action === "ARCHIVE") {
      const res = await this.database.client.socialAccount.updateMany({
        where: { id: { in: dto.accountIds } },
        data: { archivedAt: new Date(), status: "DISABLED" },
      });
      affected = res.count;
    } else if (dto.action === "RESTORE") {
      const res = await this.database.client.socialAccount.updateMany({
        where: { id: { in: dto.accountIds } },
        data: { archivedAt: null, status: "DISCONNECTED" },
      });
      affected = res.count;
    } else if (dto.action === "ASSIGN_NICHE") {
      const res = await this.database.client.socialAccount.updateMany({
        where: { id: { in: dto.accountIds } },
        data: { nicheId: dto.nicheId ?? null },
      });
      affected = res.count;
    } else if (dto.action === "SET_STATUS" && dto.status) {
      const res = await this.database.client.socialAccount.updateMany({
        where: { id: { in: dto.accountIds } },
        data: { status: dto.status },
      });
      affected = res.count;
    }

    await this.audit.record({
      actorUserId: actor.userId,
      action: `accounts.bulk.${dto.action.toLowerCase()}`,
      resourceType: "social_account",
      metadata: { count: affected, accountIds: dto.accountIds },
    });

    return { action: dto.action, affected };
  }

  async getTikTokIntegrationStatus(id: string) {
    const account = await this.database.client.socialAccount.findUnique({ where: { id } });
    if (!account) {
      throw new NotFoundException("Social account not found");
    }
    const eligibility = await this.tiktokAdapter.validatePublishingEligibility(id);
    const oauth = this.tiktokAdapter.buildOAuthAuthorizationUrl(
      `${this.config.env.APP_URL}/accounts?oauth=tiktok`,
      crypto.randomBytes(12).toString("hex"),
    );
    return {
      accountId: id,
      handle: account.handle,
      adapter: this.tiktokAdapter.adapterName,
      oauthConfigured: oauth.configured,
      oauthUrl: oauth.url,
      eligibility,
    };
  }
}
