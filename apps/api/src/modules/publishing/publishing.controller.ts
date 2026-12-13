import { Body, Controller, Get, Inject, Param, Post, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  PERMISSIONS,
  recordManualPublishDtoSchema,
  schedulePublishingDtoSchema,
  type RecordManualPublishDto,
  type SchedulePublishingDto,
} from "@ternak-akun/contracts";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import {
  CurrentUser,
  RequirePermissions,
  type AuthenticatedPrincipal,
} from "../auth/rbac.boundary";
import { PublishingService } from "./publishing.service";

@ApiTags("Scheduling & Publishing Queue")
@ApiBearerAuth()
@Controller("publishing")
export class PublishingController {
  constructor(
    @Inject(PublishingService) private readonly publishingService: PublishingService,
  ) {}

  @Get("jobs")
  @RequirePermissions(PERMISSIONS.PUBLISHING_READ)
  @ApiOperation({ summary: "List publishing jobs, logs, and BullMQ queue health" })
  listJobs(
    @Query("status") status?: string,
    @Query("socialAccountId") socialAccountId?: string,
  ) {
    return this.publishingService.listJobs({ status, socialAccountId });
  }

  @Get("jobs/:id")
  @RequirePermissions(PERMISSIONS.PUBLISHING_READ)
  @ApiOperation({ summary: "Get publishing job detail, logs, and export-ready manual package" })
  getJob(@Param("id") id: string) {
    return this.publishingService.getJobDetail(id);
  }

  @Post("schedule")
  @RequirePermissions(PERMISSIONS.PUBLISHING_WRITE)
  @ApiOperation({ summary: "Validate and schedule a content post with idempotency protection" })
  schedule(
    @CurrentUser() actor: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(schedulePublishingDtoSchema)) body: SchedulePublishingDto,
  ) {
    return this.publishingService.schedulePublishing(actor, body);
  }

  @Post("jobs/:id/cancel")
  @RequirePermissions(PERMISSIONS.PUBLISHING_WRITE)
  @ApiOperation({ summary: "Safely cancel a pending scheduled publishing job" })
  cancel(@CurrentUser() actor: AuthenticatedPrincipal, @Param("id") id: string) {
    return this.publishingService.cancelJob(actor, id);
  }

  @Post("jobs/:id/mark-manual-published")
  @RequirePermissions(PERMISSIONS.PUBLISHING_WRITE)
  @ApiOperation({ summary: "Confirm manual TikTok publication and record audit trail" })
  markManualPublished(
    @CurrentUser() actor: AuthenticatedPrincipal,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(recordManualPublishDtoSchema)) body: RecordManualPublishDto,
  ) {
    return this.publishingService.markManualPublished(actor, id, body);
  }
}
