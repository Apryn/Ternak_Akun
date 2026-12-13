import { Body, Controller, Delete, Get, Inject, Param, Patch, Post, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  bulkAccountActionDtoSchema,
  createAccountDtoSchema,
  PERMISSIONS,
  updateAccountDtoSchema,
  type BulkAccountActionDto,
  type CreateAccountDto,
  type UpdateAccountDto,
} from "@ternak-akun/contracts";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import {
  CurrentUser,
  RequirePermissions,
  type AuthenticatedPrincipal,
} from "../auth/rbac.boundary";
import { AccountsService } from "./accounts.service";

@ApiTags("Social Accounts")
@ApiBearerAuth()
@Controller("accounts")
export class AccountsController {
  constructor(@Inject(AccountsService) private readonly accountsService: AccountsService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.ACCOUNTS_READ)
  @ApiOperation({ summary: "List TikTok accounts with search, filter, sort, and pagination" })
  list(
    @Query("search") search?: string,
    @Query("status") status?: string,
    @Query("nicheId") nicheId?: string,
    @Query("includeArchived") includeArchived?: string,
    @Query("sortBy") sortBy?: string,
    @Query("sortDir") sortDir?: "asc" | "desc",
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
  ) {
    return this.accountsService.listAccounts({
      search,
      status,
      nicheId,
      includeArchived: includeArchived === "true",
      sortBy,
      sortDir,
      page: page ? Number(page) : 1,
      pageSize: pageSize ? Number(pageSize) : 20,
    });
  }

  @Get(":id")
  @RequirePermissions(PERMISSIONS.ACCOUNTS_READ)
  @ApiOperation({ summary: "Get detailed account profile, health, and TikTok eligibility" })
  detail(@Param("id") id: string) {
    return this.accountsService.getAccountDetail(id);
  }

  @Get(":id/tiktok-eligibility")
  @RequirePermissions(PERMISSIONS.ACCOUNTS_READ)
  @ApiOperation({ summary: "Check official TikTok API eligibility and OAuth readiness" })
  tiktokEligibility(@Param("id") id: string) {
    return this.accountsService.getTikTokIntegrationStatus(id);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.ACCOUNTS_WRITE)
  @ApiOperation({ summary: "Register a new internal TikTok account" })
  create(
    @CurrentUser() actor: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(createAccountDtoSchema)) body: CreateAccountDto,
  ) {
    return this.accountsService.createAccount(actor, body);
  }

  @Patch(":id")
  @RequirePermissions(PERMISSIONS.ACCOUNTS_WRITE)
  @ApiOperation({ summary: "Update TikTok account metadata, niche, or notes" })
  update(
    @CurrentUser() actor: AuthenticatedPrincipal,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateAccountDtoSchema)) body: UpdateAccountDto,
  ) {
    return this.accountsService.updateAccount(actor, id, body);
  }

  @Delete(":id")
  @RequirePermissions(PERMISSIONS.ACCOUNTS_WRITE)
  @ApiOperation({ summary: "Archive a TikTok account (non-destructive soft delete)" })
  archive(@CurrentUser() actor: AuthenticatedPrincipal, @Param("id") id: string) {
    return this.accountsService.archiveAccount(actor, id);
  }

  @Post("bulk")
  @RequirePermissions(PERMISSIONS.ACCOUNTS_WRITE)
  @ApiOperation({ summary: "Execute safe bulk actions on selected accounts" })
  bulk(
    @CurrentUser() actor: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(bulkAccountActionDtoSchema)) body: BulkAccountActionDto,
  ) {
    return this.accountsService.bulkAction(actor, body);
  }
}
