import { Body, Controller, Delete, Get, Inject, Param, Post, Req } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  changePasswordDtoSchema,
  loginDtoSchema,
  type ChangePasswordDto,
  type LoginDto,
} from "@ternak-akun/contracts";
import type { Request } from "express";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import { AuthService } from "./auth.service";
import { CurrentUser, Public, type AuthenticatedPrincipal } from "./rbac.boundary";

@ApiTags("Authentication")
@Controller("auth")
export class AuthController {
  constructor(@Inject(AuthService) private readonly authService: AuthService) {}

  @Public()
  @Post("login")
  @ApiOperation({ summary: "Authenticate with email and password" })
  async login(
    @Body(new ZodValidationPipe(loginDtoSchema)) body: LoginDto,
    @Req() req: Request,
  ) {
    return this.authService.login(body, {
      ipAddress: req.ip || req.socket.remoteAddress,
      userAgent: req.headers["user-agent"],
    });
  }

  @ApiBearerAuth()
  @Post("logout")
  @ApiOperation({ summary: "Revoke current session" })
  async logout(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.authService.logout(user);
  }

  @ApiBearerAuth()
  @Get("me")
  @ApiOperation({ summary: "Get authenticated user profile and roles" })
  async me(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.authService.getProfile(user);
  }

  @ApiBearerAuth()
  @Post("change-password")
  @ApiOperation({ summary: "Change current user password and revoke other sessions" })
  async changePassword(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(changePasswordDtoSchema)) body: ChangePasswordDto,
  ) {
    return this.authService.changePassword(user, body);
  }

  @ApiBearerAuth()
  @Get("sessions")
  @ApiOperation({ summary: "List active sessions for current user" })
  async sessions(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.authService.listSessions(user);
  }

  @ApiBearerAuth()
  @Delete("sessions/:id")
  @ApiOperation({ summary: "Revoke a specific session" })
  async revokeSession(@CurrentUser() user: AuthenticatedPrincipal, @Param("id") id: string) {
    return this.authService.revokeSession(user, id);
  }
}
