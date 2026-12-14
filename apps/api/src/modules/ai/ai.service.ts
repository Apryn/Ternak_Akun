import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  AI_PROMPT_VERSION,
  createAiContentProvider,
  type AiContentProvider,
  type AiContextInput,
  type AiUnifiedOutput,
} from "@ternak-akun/ai-engine";
import { QUEUE_NAMES, type AiGenerateRequestDto } from "@ternak-akun/contracts";
import type { Prisma } from "@ternak-akun/database";
import { AuditService } from "../audit/audit.service";
import type { AuthenticatedPrincipal } from "../auth/rbac.boundary";
import { AppConfigService } from "../config/config.service";
import { DatabaseService } from "../database/database.service";
import { MediaService } from "../media/media.service";
import { QueueService } from "../queue/queue.service";

@Injectable()
export class AiService {
  private readonly provider: AiContentProvider;

  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AppConfigService) private readonly config: AppConfigService,
    @Inject(QueueService) private readonly queueService: QueueService,
    @Inject(MediaService) private readonly mediaService: MediaService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {
    this.provider = createAiContentProvider(this.config.env.GEMINI_API_KEY);
  }

  async getStatus() {
    const [totalGenerations, mockCount, tokenAgg] = await Promise.all([
      this.database.client.aiGeneration.count(),
      this.database.client.aiGeneration.count({ where: { isMock: true } }),
      this.database.client.aiGeneration.aggregate({
        _sum: { promptTokens: true, completionTokens: true, estimatedCostUsd: true },
      }),
    ]);

    return {
      provider: this.provider.providerName,
      model: this.provider.modelName,
      promptVersion: AI_PROMPT_VERSION,
      isMock: this.provider.isMock,
      geminiConfigured: Boolean(this.config.env.GEMINI_API_KEY),
      usage: {
        totalGenerations,
        mockGenerations: mockCount,
        realGenerations: totalGenerations - mockCount,
        promptTokens: tokenAgg._sum.promptTokens ?? 0,
        completionTokens: tokenAgg._sum.completionTokens ?? 0,
        estimatedCostUsd: Number((tokenAgg._sum.estimatedCostUsd ?? 0).toFixed(6)),
      },
    };
  }

  async listGenerations(query: { type?: string; status?: string; socialAccountId?: string }) {
    return this.database.client.aiGeneration.findMany({
      where: {
        ...(query.type ? { type: query.type as never } : {}),
        ...(query.status ? { status: query.status as never } : {}),
        ...(query.socialAccountId ? { socialAccountId: query.socialAccountId } : {}),
      },
      include: {
        socialAccount: { select: { id: true, handle: true, displayName: true } },
        niche: { select: { id: true, name: true } },
        contentPillar: { select: { id: true, name: true } },
        createdBy: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
  }

  async generate(actor: AuthenticatedPrincipal, dto: AiGenerateRequestDto) {
    // Enrich context from linked account, niche, pillar, and strategy if provided
    let nicheName = dto.nicheName;
    let pillarName = dto.pillarName;
    let targetAudience = dto.targetAudience;
    let toneOfVoice = dto.toneOfVoice;
    let contentObjective = dto.contentObjective;
    let brandReference = dto.brandReference;

    if (dto.socialAccountId) {
      const account = await this.database.client.socialAccount.findUnique({
        where: { id: dto.socialAccountId },
        include: {
          niche: true,
          strategies: { take: 1, orderBy: { updatedAt: "desc" } },
        },
      });
      if (account) {
        nicheName = nicheName ?? account.niche?.name;
        const strat = account.strategies[0];
        if (strat) {
          targetAudience = targetAudience ?? strat.targetAudience;
          toneOfVoice = toneOfVoice ?? strat.toneOfVoice;
          contentObjective = contentObjective ?? strat.contentObjectives ?? undefined;
          brandReference = brandReference ?? strat.brandGuidelines ?? undefined;
        }
      }
    }

    if (dto.nicheId && !nicheName) {
      const niche = await this.database.client.niche.findUnique({ where: { id: dto.nicheId } });
      nicheName = niche?.name;
    }
    if (dto.contentPillarId && !pillarName) {
      const pillar = await this.database.client.contentPillar.findUnique({
        where: { id: dto.contentPillarId },
      });
      pillarName = pillar?.name;
    }

    const context: AiContextInput = {
      type: dto.type,
      nicheName,
      pillarName,
      targetAudience,
      toneOfVoice,
      contentObjective,
      videoFormat: dto.videoFormat,
      language: dto.language,
      brandReference,
      topicTitle: dto.topicTitle,
      scriptText: dto.scriptText,
      caption: dto.caption,
      durationSeconds: dto.durationSeconds,
      variationCount: dto.variationCount,
      calendarDays: dto.calendarDays,
    };

    const record = await this.database.client.aiGeneration.create({
      data: {
        type: dto.type,
        status: dto.async ? "PENDING" : "PROCESSING",
        provider: this.provider.providerName,
        model: this.provider.modelName,
        promptVersion: AI_PROMPT_VERSION,
        isMock: this.provider.isMock,
        socialAccountId: dto.socialAccountId ?? null,
        nicheId: dto.nicheId ?? null,
        contentPillarId: dto.contentPillarId ?? null,
        contentPostId: dto.contentPostId ?? null,
        createdById: actor.userId,
        inputContext: context as unknown as Prisma.InputJsonValue,
      },
    });

    if (dto.async) {
      const queue = this.queueService.getQueue(QUEUE_NAMES.AI_GENERATION);
      const job = await queue.add(
        "ai.generate",
        { generationId: record.id, context },
        { jobId: `ai-gen__${record.id}` },
      );
      const queued = await this.database.client.aiGeneration.update({
        where: { id: record.id },
        data: { queueJobId: job.id ?? null },
      });
      await this.audit.record({
        actorUserId: actor.userId,
        action: "ai.generation.queued",
        resourceType: "ai_generation",
        resourceId: record.id,
        metadata: { type: dto.type, provider: this.provider.providerName, isMock: this.provider.isMock },
      });
      return queued;
    }

    try {
      const result = await this.provider.executeTask(context);
      const completed = await this.database.client.aiGeneration.update({
        where: { id: record.id },
        data: {
          status: "COMPLETED",
          provider: result.provider,
          model: result.model,
          promptVersion: result.promptVersion,
          isMock: result.isMock,
          outputData: result.output as unknown as Prisma.InputJsonValue,
          promptTokens: result.promptTokens,
          completionTokens: result.completionTokens,
          estimatedCostUsd: result.estimatedCostUsd,
          latencyMs: result.latencyMs,
        },
      });
      await this.audit.record({
        actorUserId: actor.userId,
        action: "ai.generation.completed",
        resourceType: "ai_generation",
        resourceId: record.id,
        metadata: {
          type: dto.type,
          provider: result.provider,
          isMock: result.isMock,
          latencyMs: result.latencyMs,
        },
      });
      return completed;
    } catch (error) {
      const msg = error instanceof Error ? error.message : "AI generation failed";
      await this.database.client.aiGeneration.update({
        where: { id: record.id },
        data: { status: "FAILED", errorMessage: msg },
      });
      throw new BadRequestException(`AI generation failed: ${msg}`);
    }
  }

  async updateGeneration(
    actor: AuthenticatedPrincipal,
    id: string,
    patch: { status?: "APPROVED" | "REJECTED"; outputData?: Record<string, unknown> },
  ) {
    const existing = await this.database.client.aiGeneration.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("AI generation not found");

    const updated = await this.database.client.aiGeneration.update({
      where: { id },
      data: {
        ...(patch.status ? { status: patch.status } : {}),
        ...(patch.status === "APPROVED" ? { approvedAt: new Date() } : {}),
        ...(patch.outputData ? { outputData: patch.outputData as Prisma.InputJsonValue } : {}),
      },
    });
    await this.audit.record({
      actorUserId: actor.userId,
      action: "ai.generation.updated",
      resourceType: "ai_generation",
      resourceId: id,
      metadata: { status: patch.status },
    });
    return updated;
  }

  async convertToContentPost(
    actor: AuthenticatedPrincipal,
    id: string,
    override?: { socialAccountId?: string; title?: string },
  ) {
    const gen = await this.database.client.aiGeneration.findUnique({ where: { id } });
    if (!gen) throw new NotFoundException("AI generation not found");

    const socialAccountId = override?.socialAccountId ?? gen.socialAccountId;
    if (!socialAccountId) {
      throw new BadRequestException("socialAccountId is required to convert AI output to a content post");
    }

    const out = (gen.outputData ?? {}) as Partial<AiUnifiedOutput>;
    const firstIdea = out.ideas?.[0];
    const title = override?.title || out.title || firstIdea?.title || out.summary || `AI ${gen.type} Draft`;

    const post = await this.database.client.contentPost.create({
      data: {
        socialAccountId,
        nicheId: gen.nicheId,
        contentPillarId: gen.contentPillarId,
        createdById: actor.userId,
        title: title.slice(0, 255),
        hookText: out.hook || firstIdea?.hookIdea || out.hooks?.[0] || null,
        scriptText: out.script || null,
        ctaText: out.cta || out.ctas?.[0] || null,
        caption: out.caption || null,
        hashtags: out.hashtags ?? [],
        isAiGenerated: true,
        status: "AI_GENERATED",
        revisions: {
          create: {
            version: 1,
            changedById: actor.userId,
            changeSummary: `Created from AI generation (${gen.type}, mock=${gen.isMock})`,
            snapshot: { title, hook: out.hook, script: out.script, caption: out.caption },
          },
        },
      },
    });

    await this.database.client.aiGeneration.update({
      where: { id: gen.id },
      data: { contentPostId: post.id },
    });

    await this.audit.record({
      actorUserId: actor.userId,
      action: "ai.generation.converted_to_post",
      resourceType: "content_post",
      resourceId: post.id,
      metadata: { generationId: gen.id, isMock: gen.isMock },
    });

    return post;
  }

  /**
   * 1-Click Trading Educational Video Flow:
   * Generates compliant educational trading script + caption + hashtags, optionally saves ContentPost,
   * and immediately queues a Remotion MotionFormat 9:16 explainer video render.
   */
  async createOneClickVideo(
    actor: AuthenticatedPrincipal,
    input: {
      topicTitle: string;
      nicheName?: string;
      pillarName?: string;
      socialAccountId?: string;
      videoStyle?: "story" | "infographic";
      voiceGender?: "male" | "female";
      enableBgm?: boolean;
      customNotes?: string;
    },
  ) {
    const nicheName = input.nicheName || "Edukasi Trading & Manajemen Risiko";
    const pillarName = input.pillarName || "Edukasi Pemula";

    let genId = "fallback-direct";
    let genIsMock = false;
    let genProvider = this.provider.providerName;
    let out: Partial<AiUnifiedOutput> = {};

    try {
      const gen = await this.generate(actor, {
        type: "SCRIPT",
        socialAccountId: input.socialAccountId,
        nicheName,
        pillarName,
        topicTitle: input.topicTitle,
        scriptText: input.customNotes,
        targetAudience: "Trader pemula hingga menengah di Indonesia usia 20-40",
        toneOfVoice: "edukatif, objektif, disiplin manajemen risiko, tanpa janji pasti profit",
        videoFormat: "MotionFormat 9:16 Editorial Explainer",
        language: "id",
        durationSeconds: 30,
        variationCount: 1,
        calendarDays: 7,
        async: false,
      });
      genId = gen.id;
      genIsMock = gen.isMock;
      genProvider = gen.provider;
      out = (gen.outputData ?? {}) as Partial<AiUnifiedOutput>;
    } catch {
      // Never block video creation if Gemini HTTP briefly times out — worker will retry Gemini storyboard!
      genProvider = "fallback-resilient";
    }
    const title = (out.title || input.topicTitle).slice(0, 200);
    const hook = out.hook || input.topicTitle;
    const scriptText = input.customNotes
      ? `${input.customNotes}\n\n${out.script || out.summary || ""}`.trim()
      : out.script || out.summary || input.topicTitle;
    const cta = out.cta || "Simpan video ini & follow untuk edukasi trading harian! *Disclaimer: konten edukasi, bukan ajakan beli/jual.*";
    const hashtags =
      out.hashtags && out.hashtags.length > 0
        ? out.hashtags
        : ["#edukasitrading", "#belajartrading", "#riskmanagement", "#psikologitrading", "#tradingindonesia"];
    const caption =
      out.caption ||
      `${title}\n\n${hook}\n\nDisclaimer: Konten ini bersifat edukasi, bukan rekomendasi finansial.\n\n${hashtags.join(" ")}`;

    let contentPostId: string | undefined;
    if (input.socialAccountId) {
      const post = await this.database.client.contentPost.create({
        data: {
          socialAccountId: input.socialAccountId,
          createdById: actor.userId,
          title,
          hookText: hook,
          scriptText,
          ctaText: cta,
          caption,
          hashtags,
          isAiGenerated: true,
          status: "AI_GENERATED",
          revisions: {
            create: {
              version: 1,
              changedById: actor.userId,
              changeSummary: "Created via 1-Click Trading Video Studio",
              snapshot: { title, hook, scriptText, caption, hashtags },
            },
          },
        },
      });
      contentPostId = post.id;
    }

    const mediaAsset = await this.mediaService.queueRenderVideo(actor, {
      title,
      hook,
      scriptText,
      cta,
      durationSeconds: 20,
      contentPostId,
      videoStyle: input.videoStyle ?? "story",
      voiceGender: input.voiceGender ?? "male",
      enableBgm: input.enableBgm ?? true,
    });

    return {
      generationId: genId,
      contentPostId: contentPostId ?? null,
      mediaAssetId: mediaAsset.id,
      title,
      hook,
      scriptText,
      caption,
      hashtags,
      isMock: genIsMock,
      provider: genProvider,
    };
  }

  async createBatchVideos(
    actor: AuthenticatedPrincipal,
    input: { topics: string[]; socialAccountId?: string; enableBgm?: boolean },
  ) {
    const items = [];
    for (let i = 0; i < input.topics.length; i++) {
      const topic = input.topics[i]!;
      const res = await this.createOneClickVideo(actor, {
        topicTitle: topic,
        socialAccountId: input.socialAccountId,
        videoStyle: i % 2 === 0 ? "story" : "infographic",
        voiceGender: i % 2 === 0 ? "male" : "female",
        enableBgm: input.enableBgm ?? true,
      });
      items.push(res);
    }
    return { queuedCount: items.length, items };
  }
}
