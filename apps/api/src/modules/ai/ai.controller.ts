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
