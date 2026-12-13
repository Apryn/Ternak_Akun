import { Body, Controller, Delete, Get, Inject, Param, Patch, Post, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  createUserDtoSchema,
  PERMISSIONS,
  updateUserDtoSchema,
  type CreateUserDto,
  type UpdateUserDto,
} from "@ternak-akun/contracts";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import {
  CurrentUser,
  RequirePermissions,
  type AuthenticatedPrincipal,
} from "../auth/rbac.boundary";
import { UsersService } from "./users.service";

@ApiTags("Users & Roles")
@ApiBearerAuth()
@Controller("users")
export class UsersController {
  constructor(@Inject(UsersService) private readonly usersService: UsersService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.USERS_READ)
  @ApiOperation({ summary: "List users within organization scope" })
  listUsers(@CurrentUser() actor: AuthenticatedPrincipal, @Query("search") search?: string) {
    return this.usersService.listUsers(actor, search);
  }

  @Get("roles")
  @RequirePermissions(PERMISSIONS.USERS_READ)
  @ApiOperation({ summary: "List available RBAC roles" })
  listRoles() {
    return this.usersService.listRoles();
  }

  @Post()
  @RequirePermissions(PERMISSIONS.USERS_WRITE)
  @ApiOperation({ summary: "Create a new internal user with roles" })
  createUser(
    @CurrentUser() actor: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(createUserDtoSchema)) body: CreateUserDto,
  ) {
    return this.usersService.createUser(actor, body);
  }

  @Patch(":id")
  @RequirePermissions(PERMISSIONS.USERS_WRITE)
  @ApiOperation({ summary: "Update user profile, active status, or roles" })
  updateUser(
    @CurrentUser() actor: AuthenticatedPrincipal,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateUserDtoSchema)) body: UpdateUserDto,
  ) {
    return this.usersService.updateUser(actor, id, body);
  }

  @Delete(":id")
  @RequirePermissions(PERMISSIONS.USERS_WRITE)
  @ApiOperation({ summary: "Deactivate user and revoke active sessions" })
  deactivateUser(@CurrentUser() actor: AuthenticatedPrincipal, @Param("id") id: string) {
    return this.usersService.deactivateUser(actor, id);
  }
}
