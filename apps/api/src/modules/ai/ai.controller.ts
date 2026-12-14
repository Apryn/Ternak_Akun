import { Body, Controller, Get, Inject, Param, Patch, Post, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  aiGenerateRequestDtoSchema,
  PERMISSIONS,
  type AiGenerateRequestDto,
} from "@ternak-akun/contracts";
import { z } from "zod";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import {
  CurrentUser,
  RequirePermissions,
  type AuthenticatedPrincipal,
} from "../auth/rbac.boundary";
import { AiService } from "./ai.service";

const updateGenSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]).optional(),
  outputData: z.record(z.unknown()).optional(),
});

const convertPostSchema = z.object({
  socialAccountId: z.string().uuid().optional(),
  title: z.string().min(2).max(255).optional(),
});

const oneClickVideoSchema = z.object({
  topicTitle: z.string().min(3).max(220),
  nicheName: z.string().min(2).max(120).optional(),
  pillarName: z.string().min(2).max(120).optional(),
  socialAccountId: z.string().uuid().optional(),
  videoStyle: z.enum(["story", "infographic"]).default("story"),
  voiceGender: z.enum(["male", "female"]).default("male"),
  enableBgm: z.boolean().default(true),
  customNotes: z.string().max(2000).optional(),
});

const batchTradingVideoSchema = z.object({
  topics: z.array(z.string().min(3).max(220)).min(2).max(5),
  socialAccountId: z.string().uuid().optional(),
  enableBgm: z.boolean().default(true),
});

@ApiTags("AI Content Engine")
@ApiBearerAuth()
@Controller("ai")
export class AiController {
  constructor(@Inject(AiService) private readonly aiService: AiService) {}

  @Get("status")
  @RequirePermissions(PERMISSIONS.CONTENT_READ)
  @ApiOperation({ summary: "Get active AI provider status, mock indicator, and usage stats" })
  status() {
    return this.aiService.getStatus();
  }

  @Get("generations")
  @RequirePermissions(PERMISSIONS.CONTENT_READ)
  @ApiOperation({ summary: "List saved AI content generations" })
  list(
    @Query("type") type?: string,
    @Query("status") status?: string,
    @Query("socialAccountId") socialAccountId?: string,
  ) {
    return this.aiService.listGenerations({ type, status, socialAccountId });
  }

  @Post("generate")
  @RequirePermissions(PERMISSIONS.AI_GENERATE)
  @ApiOperation({ summary: "Run any of the 10 AI content generation/review capabilities" })
  generate(
    @CurrentUser() actor: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(aiGenerateRequestDtoSchema)) body: AiGenerateRequestDto,
  ) {
    return this.aiService.generate(actor, body);
  }

  @Post("create-trading-video")
  @RequirePermissions(PERMISSIONS.AI_GENERATE, PERMISSIONS.MEDIA_WRITE)
  @ApiOperation({ summary: "1-Click Trading Educational Video: generates script, caption, hashtags, and queues Remotion MP4 render" })
  createTradingVideo(
    @CurrentUser() actor: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(oneClickVideoSchema)) body: z.infer<typeof oneClickVideoSchema>,
  ) {
    return this.aiService.createOneClickVideo(actor, body);
  }

  @Post("create-trading-batch")
  @RequirePermissions(PERMISSIONS.AI_GENERATE, PERMISSIONS.MEDIA_WRITE)
  @ApiOperation({ summary: "Queue 2-5 varied Trading Educational Videos (alternating Story/Infographic & Male/Female voices)" })
  createTradingBatch(
    @CurrentUser() actor: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(batchTradingVideoSchema)) body: z.infer<typeof batchTradingVideoSchema>,
  ) {
    return this.aiService.createBatchVideos(actor, body);
  }

  @Patch("generations/:id")
  @RequirePermissions(PERMISSIONS.AI_GENERATE)
  @ApiOperation({ summary: "Edit AI generation output or mark approval status" })
  update(
    @CurrentUser() actor: AuthenticatedPrincipal,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateGenSchema)) body: z.infer<typeof updateGenSchema>,
  ) {
    return this.aiService.updateGeneration(actor, id, body);
  }

  @Post("generations/:id/convert-to-post")
  @RequirePermissions(PERMISSIONS.CONTENT_WRITE)
  @ApiOperation({ summary: "Convert saved AI generation into a Content Post draft" })
  convertToPost(
    @CurrentUser() actor: AuthenticatedPrincipal,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(convertPostSchema)) body: z.infer<typeof convertPostSchema>,
  ) {
    return this.aiService.convertToContentPost(actor, id, body);
  }
}
