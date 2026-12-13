import { ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type {
  CreateNicheDto,
  CreatePillarDto,
  CreateStrategyDto,
} from "@ternak-akun/contracts";
import { AuditService } from "../audit/audit.service";
import type { AuthenticatedPrincipal } from "../auth/rbac.boundary";
import { DatabaseService } from "../database/database.service";

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

@Injectable()
export class StrategyService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  async listNiches() {
    return this.database.client.niche.findMany({
      include: {
        contentPillars: { orderBy: { name: "asc" } },
        _count: { select: { accounts: true, contentPillars: true, contentPosts: true } },
      },
      orderBy: { name: "asc" },
    });
  }

  async createNiche(actor: AuthenticatedPrincipal, dto: CreateNicheDto) {
    const slug = dto.slug ? slugify(dto.slug) : slugify(dto.name);
    const existing = await this.database.client.niche.findFirst({
      where: { OR: [{ name: dto.name.trim() }, { slug }] },
    });
    if (existing) {
      throw new ConflictException(`Niche "${dto.name}" already exists`);
    }
    const created = await this.database.client.niche.create({
      data: {
        name: dto.name.trim(),
        slug,
        description: dto.description ?? null,
        isActive: dto.isActive,
      },
    });
    await this.audit.record({
      actorUserId: actor.userId,
      action: "niches.created",
      resourceType: "niche",
      resourceId: created.id,
      metadata: { name: created.name, slug: created.slug },
    });
    return created;
  }

  async updateNiche(actor: AuthenticatedPrincipal, id: string, dto: Partial<CreateNicheDto>) {
    const existing = await this.database.client.niche.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("Niche not found");

    const updated = await this.database.client.niche.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.slug !== undefined ? { slug: slugify(dto.slug) } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
    await this.audit.record({
      actorUserId: actor.userId,
      action: "niches.updated",
      resourceType: "niche",
      resourceId: id,
    });
    return updated;
  }

  async deleteNiche(actor: AuthenticatedPrincipal, id: string) {
    const existing = await this.database.client.niche.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("Niche not found");
    const updated = await this.database.client.niche.update({
      where: { id },
      data: { isActive: false },
    });
    await this.audit.record({
      actorUserId: actor.userId,
      action: "niches.deactivated",
      resourceType: "niche",
      resourceId: id,
    });
    return updated;
  }

  async listPillars(nicheId?: string) {
    return this.database.client.contentPillar.findMany({
      where: nicheId ? { nicheId } : undefined,
      include: {
        niche: { select: { id: true, name: true, slug: true } },
        _count: { select: { contentPosts: true } },
      },
      orderBy: [{ niche: { name: "asc" } }, { name: "asc" }],
    });
  }

  async createPillar(actor: AuthenticatedPrincipal, dto: CreatePillarDto) {
    const niche = await this.database.client.niche.findUnique({ where: { id: dto.nicheId } });
    if (!niche) throw new NotFoundException("Parent niche not found");

    const existing = await this.database.client.contentPillar.findUnique({
      where: { nicheId_name: { nicheId: dto.nicheId, name: dto.name.trim() } },
    });
    if (existing) {
      throw new ConflictException(`Pillar "${dto.name}" already exists in niche "${niche.name}"`);
    }

    const created = await this.database.client.contentPillar.create({
      data: {
        nicheId: dto.nicheId,
        name: dto.name.trim(),
        description: dto.description ?? null,
        isActive: dto.isActive,
      },
      include: { niche: { select: { id: true, name: true } } },
    });
    await this.audit.record({
      actorUserId: actor.userId,
      action: "pillars.created",
      resourceType: "content_pillar",
      resourceId: created.id,
      metadata: { nicheId: dto.nicheId, name: created.name },
    });
    return created;
  }

  async deletePillar(actor: AuthenticatedPrincipal, id: string) {
    const existing = await this.database.client.contentPillar.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("Content pillar not found");
    const updated = await this.database.client.contentPillar.update({
      where: { id },
      data: { isActive: false },
    });
    await this.audit.record({
      actorUserId: actor.userId,
      action: "pillars.deactivated",
      resourceType: "content_pillar",
      resourceId: id,
    });
    return updated;
  }

  async listStrategies(params: { socialAccountId?: string; isTemplate?: boolean }) {
    return this.database.client.contentStrategy.findMany({
      where: {
        ...(params.socialAccountId ? { socialAccountId: params.socialAccountId } : {}),
        ...(params.isTemplate !== undefined ? { isTemplate: params.isTemplate } : {}),
      },
      include: {
        socialAccount: { select: { id: true, handle: true, displayName: true } },
        niche: { select: { id: true, name: true } },
        contentPillar: { select: { id: true, name: true } },
      },
      orderBy: { updatedAt: "desc" },
    });
  }

  async createStrategy(actor: AuthenticatedPrincipal, dto: CreateStrategyDto) {
    const created = await this.database.client.contentStrategy.create({
      data: {
        name: dto.name.trim(),
        isTemplate: dto.isTemplate,
        socialAccountId: dto.socialAccountId ?? null,
        nicheId: dto.nicheId ?? null,
        contentPillarId: dto.contentPillarId ?? null,
        targetAudience: dto.targetAudience,
        toneOfVoice: dto.toneOfVoice,
        brandGuidelines: dto.brandGuidelines ?? null,
        contentObjectives: dto.contentObjectives ?? null,
        contentFormats: dto.contentFormats,
        keywords: dto.keywords,
        hashtags: dto.hashtags,
        language: dto.language,
        createdById: actor.userId,
      },
      include: {
        socialAccount: { select: { id: true, handle: true, displayName: true } },
        niche: { select: { id: true, name: true } },
        contentPillar: { select: { id: true, name: true } },
      },
    });
    await this.audit.record({
      actorUserId: actor.userId,
      action: "strategies.created",
      resourceType: "content_strategy",
      resourceId: created.id,
      metadata: { isTemplate: created.isTemplate, socialAccountId: created.socialAccountId },
    });
    return created;
  }

  async deleteStrategy(actor: AuthenticatedPrincipal, id: string) {
    const existing = await this.database.client.contentStrategy.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("Content strategy not found");
    await this.database.client.contentStrategy.delete({ where: { id } });
    await this.audit.record({
      actorUserId: actor.userId,
      action: "strategies.deleted",
      resourceType: "content_strategy",
      resourceId: id,
    });
    return { deleted: true };
  }

  async getRelationshipMap() {
    const niches = await this.database.client.niche.findMany({
      where: { isActive: true },
      include: {
        contentPillars: { where: { isActive: true }, orderBy: { name: "asc" } },
        accounts: {
          where: { archivedAt: null },
          select: { id: true, handle: true, displayName: true, status: true, publishingEligibility: true },
        },
        contentStrategies: {
          select: { id: true, name: true, isTemplate: true, toneOfVoice: true },
        },
      },
      orderBy: { name: "asc" },
    });
    return { niches };
  }
}
