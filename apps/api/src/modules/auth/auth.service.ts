import {
  BadRequestException,
  Inject,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import {
  hashPassword,
  sha256Hex,
  signJwt,
  verifyJwt,
  verifyPassword,
} from "@ternak-akun/config";
import type { ChangePasswordDto, LoginDto, RoleName } from "@ternak-akun/contracts";
import crypto from "node:crypto";
import { AuditService } from "../audit/audit.service";
import { AppConfigService } from "../config/config.service";
import { DatabaseService } from "../database/database.service";
import type { AuthenticatedPrincipal } from "./rbac.boundary";

const DEV_JWT_FALLBACK = "ternak-akun-local-dev-jwt-secret-change-in-production-32chars";
const DEV_ENC_FALLBACK = "ternak-akun-local-dev-enc-secret-change-in-production-32chars";

@Injectable()
export class AuthService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AppConfigService) private readonly config: AppConfigService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  public getJwtSecret(): string {
    if (this.config.env.JWT_SECRET && this.config.env.JWT_SECRET.length >= 16) {
      return this.config.env.JWT_SECRET;
    }
    if (this.config.env.NODE_ENV === "production") {
      throw new Error("JWT_SECRET must be configured in production");
    }
    return DEV_JWT_FALLBACK;
  }

  public getEncryptionKey(): string {
    if (this.config.env.ENCRYPTION_KEY && this.config.env.ENCRYPTION_KEY.length >= 32) {
      return this.config.env.ENCRYPTION_KEY;
    }
    if (this.config.env.NODE_ENV === "production") {
      throw new Error("ENCRYPTION_KEY must be configured in production");
    }
    return DEV_ENC_FALLBACK;
  }

  async login(
    dto: LoginDto,
    meta: { ipAddress?: string; userAgent?: string },
  ): Promise<{
    accessToken: string;
    expiresAt: string;
    user: {
      id: string;
      email: string;
      fullName: string;
      organizationName: string;
      roles: RoleName[];
      isActive: boolean;
    };
  }> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user = await this.database.client.user.findUnique({
      where: { email: normalizedEmail },
      include: { roles: { include: { role: true } } },
    });

    if (!user || !user.isActive) {
      await this.audit.record({
        action: "auth.login.failed",
        resourceType: "user",
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { email: normalizedEmail, reason: "invalid_credentials_or_inactive" },
      });
      throw new UnauthorizedException("Invalid email or password");
    }

    const valid = await verifyPassword(dto.password, user.passwordHash);
    if (!valid) {
      await this.audit.record({
        actorUserId: user.id,
        action: "auth.login.failed",
        resourceType: "user",
        resourceId: user.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { reason: "wrong_password" },
      });
      throw new UnauthorizedException("Invalid email or password");
    }

    const roles = user.roles.map((r) => r.role.name as RoleName);
    const sessionId = crypto.randomUUID();
    const { token, expiresAt } = signJwt(
      {
        sub: user.id,
        email: user.email,
        roles,
        sid: sessionId,
      },
      this.getJwtSecret(),
      60 * 60 * 12,
    );

    await this.database.client.$transaction([
      this.database.client.userSession.create({
        data: {
          id: sessionId,
          userId: user.id,
          tokenHash: sha256Hex(token),
          ipAddress: meta.ipAddress ?? null,
          userAgent: meta.userAgent?.slice(0, 255) ?? null,
          expiresAt,
        },
      }),
      this.database.client.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      }),
    ]);

    await this.audit.record({
      actorUserId: user.id,
      action: "auth.login.success",
      resourceType: "user_session",
      resourceId: sessionId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { roles },
    });

    return {
      accessToken: token,
      expiresAt: expiresAt.toISOString(),
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        organizationName: user.organizationName,
        roles,
        isActive: user.isActive,
      },
    };
  }

  async verifyBearerToken(token: string): Promise<AuthenticatedPrincipal> {
    const payload = verifyJwt(token, this.getJwtSecret());
    if (!payload) {
      throw new UnauthorizedException("Session token is invalid or expired");
    }

    const tokenHash = sha256Hex(token);
    const session = await this.database.client.userSession.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            roles: { include: { role: true } },
          },
        },
      },
    });

    if (!session || session.revokedAt || session.expiresAt <= new Date() || !session.user.isActive) {
      throw new UnauthorizedException("Session has expired or been revoked");
    }

    return {
      userId: session.user.id,
      email: session.user.email,
      fullName: session.user.fullName,
      organizationName: session.user.organizationName,
      roles: session.user.roles.map((r) => r.role.name as RoleName),
      sessionId: session.id,
    };
  }

  async logout(principal: AuthenticatedPrincipal): Promise<{ loggedOut: boolean }> {
    await this.database.client.userSession.updateMany({
      where: { id: principal.sessionId, userId: principal.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    await this.audit.record({
      actorUserId: principal.userId,
      action: "auth.logout",
      resourceType: "user_session",
      resourceId: principal.sessionId,
    });

    return { loggedOut: true };
  }

  async getProfile(principal: AuthenticatedPrincipal) {
    const user = await this.database.client.user.findUniqueOrThrow({
      where: { id: principal.userId },
      include: { roles: { include: { role: true } } },
    });
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      organizationName: user.organizationName,
      isActive: user.isActive,
      roles: user.roles.map((r) => r.role.name as RoleName),
      lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    };
  }

  async changePassword(
    principal: AuthenticatedPrincipal,
    dto: ChangePasswordDto,
  ): Promise<{ changed: boolean }> {
    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException("New password must differ from current password");
    }

    const user = await this.database.client.user.findUniqueOrThrow({
      where: { id: principal.userId },
    });

    const matches = await verifyPassword(dto.currentPassword, user.passwordHash);
    if (!matches) {
      throw new UnauthorizedException("Current password is incorrect");
    }

    const newHash = await hashPassword(dto.newPassword);
    await this.database.client.$transaction([
      this.database.client.user.update({
        where: { id: user.id },
        data: { passwordHash: newHash },
      }),
      // Revoke all other sessions on password change
      this.database.client.userSession.updateMany({
        where: { userId: user.id, id: { not: principal.sessionId }, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    await this.audit.record({
      actorUserId: principal.userId,
      action: "auth.password.changed",
      resourceType: "user",
      resourceId: user.id,
    });

    return { changed: true };
  }

  async listSessions(principal: AuthenticatedPrincipal) {
    const sessions = await this.database.client.userSession.findMany({
      where: { userId: principal.userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        ipAddress: true,
        userAgent: true,
        expiresAt: true,
        createdAt: true,
      },
    });
    return sessions.map((s) => ({
      ...s,
      isCurrent: s.id === principal.sessionId,
      expiresAt: s.expiresAt.toISOString(),
      createdAt: s.createdAt.toISOString(),
    }));
  }

  async revokeSession(principal: AuthenticatedPrincipal, sessionId: string) {
    await this.database.client.userSession.updateMany({
      where: { id: sessionId, userId: principal.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { revoked: true };
  }
}
