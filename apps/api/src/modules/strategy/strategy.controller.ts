import { Body, Controller, Delete, Get, Inject, Param, Patch, Post, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  createNicheDtoSchema,
  createPillarDtoSchema,
  createStrategyDtoSchema,
  PERMISSIONS,
  type CreateNicheDto,
  type CreatePillarDto,
  type CreateStrategyDto,
} from "@ternak-akun/contracts";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import {
  CurrentUser,
  RequirePermissions,
  type AuthenticatedPrincipal,
} from "../auth/rbac.boundary";
import { StrategyService } from "./strategy.service";

@ApiTags("Niche & Content Strategy")
@ApiBearerAuth()
@Controller()
export class StrategyController {
  constructor(@Inject(StrategyService) private readonly strategyService: StrategyService) {}

  @Get("niches")
  @RequirePermissions(PERMISSIONS.NICHES_READ)
  @ApiOperation({ summary: "List niches with their content pillars and account counts" })
  listNiches() {
    return this.strategyService.listNiches();
  }

  @Post("niches")
  @RequirePermissions(PERMISSIONS.NICHES_WRITE)
  @ApiOperation({ summary: "Create a new content niche" })
  createNiche(
    @CurrentUser() actor: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(createNicheDtoSchema)) body: CreateNicheDto,
  ) {
    return this.strategyService.createNiche(actor, body);
  }

  @Patch("niches/:id")
  @RequirePermissions(PERMISSIONS.NICHES_WRITE)
  @ApiOperation({ summary: "Update a niche" })
  updateNiche(
    @CurrentUser() actor: AuthenticatedPrincipal,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(createNicheDtoSchema.partial())) body: Partial<CreateNicheDto>,
  ) {
    return this.strategyService.updateNiche(actor, id, body);
  }

  @Delete("niches/:id")
  @RequirePermissions(PERMISSIONS.NICHES_WRITE)
  @ApiOperation({ summary: "Deactivate a niche" })
  deleteNiche(@CurrentUser() actor: AuthenticatedPrincipal, @Param("id") id: string) {
    return this.strategyService.deleteNiche(actor, id);
  }

  @Get("pillars")
  @RequirePermissions(PERMISSIONS.NICHES_READ)
  @ApiOperation({ summary: "List content pillars optionally filtered by nicheId" })
  listPillars(@Query("nicheId") nicheId?: string) {
    return this.strategyService.listPillars(nicheId);
  }

  @Post("pillars")
  @RequirePermissions(PERMISSIONS.NICHES_WRITE)
  @ApiOperation({ summary: "Create a new content pillar under a niche" })
  createPillar(
    @CurrentUser() actor: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(createPillarDtoSchema)) body: CreatePillarDto,
  ) {
    return this.strategyService.createPillar(actor, body);
  }

  @Delete("pillars/:id")
  @RequirePermissions(PERMISSIONS.NICHES_WRITE)
  @ApiOperation({ summary: "Deactivate a content pillar" })
  deletePillar(@CurrentUser() actor: AuthenticatedPrincipal, @Param("id") id: string) {
    return this.strategyService.deletePillar(actor, id);
  }

  @Get("strategies")
  @RequirePermissions(PERMISSIONS.STRATEGIES_READ)
  @ApiOperation({ summary: "List content strategies and reusable templates" })
  listStrategies(
    @Query("socialAccountId") socialAccountId?: string,
    @Query("isTemplate") isTemplate?: string,
  ) {
    return this.strategyService.listStrategies({
      socialAccountId,
      isTemplate: isTemplate === undefined ? undefined : isTemplate === "true",
    });
  }

  @Post("strategies")
  @RequirePermissions(PERMISSIONS.STRATEGIES_WRITE)
  @ApiOperation({ summary: "Create an account content strategy or reusable template" })
  createStrategy(
    @CurrentUser() actor: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(createStrategyDtoSchema)) body: CreateStrategyDto,
  ) {
    return this.strategyService.createStrategy(actor, body);
  }

  @Delete("strategies/:id")
  @RequirePermissions(PERMISSIONS.STRATEGIES_WRITE)
  @ApiOperation({ summary: "Delete a content strategy" })
  deleteStrategy(@CurrentUser() actor: AuthenticatedPrincipal, @Param("id") id: string) {
    return this.strategyService.deleteStrategy(actor, id);
  }

  @Get("strategies/relationships")
  @RequirePermissions(PERMISSIONS.STRATEGIES_READ)
  @ApiOperation({ summary: "View relationships across niches, content pillars, accounts, and strategies" })
  relationships() {
    return this.strategyService.getRelationshipMap();
  }
}
