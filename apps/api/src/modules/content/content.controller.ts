import { Body, Controller, Delete, Get, Inject, Param, Patch, Post, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  createContentPostDtoSchema,
  PERMISSIONS,
  updateContentPostDtoSchema,
  type CreateContentPostDto,
  type UpdateContentPostDto,
} from "@ternak-akun/contracts";
import { z } from "zod";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import {
  CurrentUser,
  RequirePermissions,
  type AuthenticatedPrincipal,
} from "../auth/rbac.boundary";
import { ContentService } from "./content.service";

const rejectSchema = z.object({ reason: z.string().max(500).optional() });
const variationSchema = z.object({
  variationLabel: z.string().min(1).max(80),
  hookText: z.string().max(2000).optional(),
  caption: z.string().max(4000).optional(),
  ctaText: z.string().max(1000).optional(),
});

@ApiTags("Content Management & Calendar")
@ApiBearerAuth()
@Controller("content")
export class ContentController {
  constructor(@Inject(ContentService) private readonly contentService: ContentService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.CONTENT_READ)
  @ApiOperation({ summary: "List content posts with search, filters, and pagination" })
  list(
    @Query("search") search?: string,
    @Query("status") status?: string,
    @Query("socialAccountId") socialAccountId?: string,
    @Query("nicheId") nicheId?: string,
    @Query("contentPillarId") contentPillarId?: string,
    @Query("includeArchived") includeArchived?: string,
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
  ) {
    return this.contentService.listPosts({
      search,
      status,
      socialAccountId,
      nicheId,
      contentPillarId,
      includeArchived: includeArchived === "true",
      page: page ? Number(page) : 1,
      pageSize: pageSize ? Number(pageSize) : 20,
    });
  }

  @Get("calendar")
  @RequirePermissions(PERMISSIONS.CONTENT_READ)
  @ApiOperation({ summary: "Get Daily, Weekly, or Monthly content calendar (Asia/Jakarta)" })
  calendar(
    @Query("view") view?: "daily" | "weekly" | "monthly",
    @Query("date") date?: string,
    @Query("socialAccountId") socialAccountId?: string,
  ) {
    return this.contentService.getCalendar({ view, date, socialAccountId });
  }

  @Get(":id")
  @RequirePermissions(PERMISSIONS.CONTENT_READ)
  @ApiOperation({ summary: "Get content post detail including revisions, variations, and media" })
  detail(@Param("id") id: string) {
    return this.contentService.getPostDetail(id);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.CONTENT_WRITE)
  @ApiOperation({ summary: "Create a new content post with duplicate detection" })
  create(
    @CurrentUser() actor: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(createContentPostDtoSchema)) body: CreateContentPostDto,
  ) {
    return this.contentService.createPost(actor, body);
  }

  @Patch(":id")
  @RequirePermissions(PERMISSIONS.CONTENT_WRITE)
  @ApiOperation({ summary: "Edit content post and record immutable revision snapshot" })
  update(
    @CurrentUser() actor: AuthenticatedPrincipal,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateContentPostDtoSchema)) body: UpdateContentPostDto,
  ) {
    return this.contentService.updatePost(actor, id, body);
  }

  @Post(":id/submit-approval")
  @RequirePermissions(PERMISSIONS.CONTENT_WRITE)
  @ApiOperation({ summary: "Submit content post for editorial approval" })
  submitApproval(@CurrentUser() actor: AuthenticatedPrincipal, @Param("id") id: string) {
    return this.contentService.submitForApproval(actor, id);
  }

  @Post(":id/approve")
  @RequirePermissions(PERMISSIONS.CONTENT_APPROVE)
  @ApiOperation({ summary: "Approve content post for scheduling/publishing" })
  approve(@CurrentUser() actor: AuthenticatedPrincipal, @Param("id") id: string) {
    return this.contentService.approvePost(actor, id);
  }

  @Post(":id/reject")
  @RequirePermissions(PERMISSIONS.CONTENT_APPROVE)
  @ApiOperation({ summary: "Reject content post with revision reason" })
  reject(
    @CurrentUser() actor: AuthenticatedPrincipal,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(rejectSchema)) body: z.infer<typeof rejectSchema>,
  ) {
    return this.contentService.rejectPost(actor, id, body.reason);
  }

  @Post(":id/variations")
  @RequirePermissions(PERMISSIONS.CONTENT_WRITE)
  @ApiOperation({ summary: "Create a separate managed variation linked to this post" })
  variation(
    @CurrentUser() actor: AuthenticatedPrincipal,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(variationSchema)) body: z.infer<typeof variationSchema>,
  ) {
    return this.contentService.createVariation(actor, id, body);
  }

  @Delete(":id")
  @RequirePermissions(PERMISSIONS.CONTENT_WRITE)
  @ApiOperation({ summary: "Archive content post" })
  archive(@CurrentUser() actor: AuthenticatedPrincipal, @Param("id") id: string) {
    return this.contentService.archivePost(actor, id);
  }
}
