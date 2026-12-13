import { Body, Controller, Get, Inject, Post, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  PERMISSIONS,
  recordAnalyticsDtoSchema,
  type RecordAnalyticsDto,
} from "@ternak-akun/contracts";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import {
  CurrentUser,
  RequirePermissions,
  type AuthenticatedPrincipal,
} from "../auth/rbac.boundary";
import { AnalyticsService } from "./analytics.service";

@ApiTags("Analytics & Account Health")
@ApiBearerAuth()
@Controller("analytics")
export class AnalyticsController {
  constructor(
    @Inject(AnalyticsService) private readonly analyticsService: AnalyticsService,
  ) {}

  @Get("overview")
  @RequirePermissions(PERMISSIONS.ANALYTICS_READ)
  @ApiOperation({ summary: "Get source-tagged analytics overview and publishing history" })
  overview(@Query("socialAccountId") socialAccountId?: string) {
    return this.analyticsService.getOverview(socialAccountId);
  }

  @Post("snapshots")
  @RequirePermissions(PERMISSIONS.ANALYTICS_WRITE)
  @ApiOperation({ summary: "Record manual or internal analytics snapshot" })
  record(
    @CurrentUser() actor: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(recordAnalyticsDtoSchema)) body: RecordAnalyticsDto,
  ) {
    return this.analyticsService.recordSnapshot(actor, body);
  }

  @Get("account-health")
  @RequirePermissions(PERMISSIONS.ANALYTICS_READ)
  @ApiOperation({ summary: "Get observable account health overview (no shadowban claims)" })
  accountHealth() {
    return this.analyticsService.getAccountHealthOverview();
  }
}
