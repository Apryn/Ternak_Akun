import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { hashPassword } from "@ternak-akun/config";
import type { CreateUserDto, RoleName, UpdateUserDto } from "@ternak-akun/contracts";
import { AuditService } from "../audit/audit.service";
import type { AuthenticatedPrincipal } from "../auth/rbac.boundary";
import { DatabaseService } from "../database/database.service";

@Injectable()
export class UsersService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  private serializeUser(user: {
    id: string;
    email: string;
    fullName: string;
    organizationName: string;
    isActive: boolean;
    lastLoginAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
    roles: Array<{ role: { name: string } }>;
  }) {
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

  async listUsers(actor: AuthenticatedPrincipal, search?: string) {
    const isSuperAdmin = actor.roles.includes("SUPER_ADMIN");
    const users = await this.database.client.user.findMany({
      where: {
        ...(isSuperAdmin ? {} : { organizationName: actor.organizationName }),
        ...(search
          ? {
              OR: [
                { email: { contains: search, mode: "insensitive" } },
                { fullName: { contains: search, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      include: { roles: { include: { role: true } } },
      orderBy: { createdAt: "desc" },
    });
    return users.map((u) => this.serializeUser(u));
  }

  async listRoles() {
    const roles = await this.database.client.role.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { users: true } } },
    });
    return roles.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      userCount: r._count.users,
    }));
  }

  async createUser(actor: AuthenticatedPrincipal, dto: CreateUserDto) {
    if (dto.roles.includes("SUPER_ADMIN") && !actor.roles.includes("SUPER_ADMIN")) {
      throw new ForbiddenException("Only SUPER_ADMIN can assign the SUPER_ADMIN role");
    }

    const email = dto.email.trim().toLowerCase();
    const existing = await this.database.client.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException(`User with email ${email} already exists`);
    }

    const roleRecords = await this.database.client.role.findMany({
      where: { name: { in: dto.roles } },
    });
    if (roleRecords.length !== dto.roles.length) {
      throw new BadRequestException("One or more requested roles do not exist");
    }

    const passwordHash = await hashPassword(dto.password);
    const created = await this.database.client.user.create({
      data: {
        email,
        fullName: dto.fullName.trim(),
        organizationName: actor.roles.includes("SUPER_ADMIN")
          ? dto.organizationName
          : actor.organizationName,
        passwordHash,
        isActive: true,
        roles: {
          create: roleRecords.map((r) => ({ roleId: r.id })),
        },
        notificationPreference: {
          create: {},
        },
      },
      include: { roles: { include: { role: true } } },
    });

    await this.audit.record({
      actorUserId: actor.userId,
      action: "users.created",
      resourceType: "user",
      resourceId: created.id,
      metadata: { email: created.email, roles: dto.roles },
    });

    return this.serializeUser(created);
  }

  async updateUser(actor: AuthenticatedPrincipal, id: string, dto: UpdateUserDto) {
    const target = await this.database.client.user.findUnique({
      where: { id },
      include: { roles: { include: { role: true } } },
    });
    if (!target) {
      throw new NotFoundException("User not found");
    }
    if (!actor.roles.includes("SUPER_ADMIN") && target.organizationName !== actor.organizationName) {
      throw new ForbiddenException("Cannot manage user outside your organization");
    }
    if (dto.roles?.includes("SUPER_ADMIN") && !actor.roles.includes("SUPER_ADMIN")) {
      throw new ForbiddenException("Only SUPER_ADMIN can assign the SUPER_ADMIN role");
    }
    if (id === actor.userId && dto.isActive === false) {
      throw new BadRequestException("You cannot deactivate your own account");
    }

    const updated = await this.database.client.$transaction(async (tx) => {
      if (dto.roles) {
        const roleRecords = await tx.role.findMany({ where: { name: { in: dto.roles } } });
        if (roleRecords.length !== dto.roles.length) {
          throw new BadRequestException("Invalid role assignment");
        }
        await tx.userRole.deleteMany({ where: { userId: id } });
        await tx.userRole.createMany({
          data: roleRecords.map((r) => ({ userId: id, roleId: r.id })),
        });
      }

      if (dto.isActive === false) {
        await tx.userSession.updateMany({
          where: { userId: id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      return tx.user.update({
        where: { id },
        data: {
          ...(dto.fullName !== undefined ? { fullName: dto.fullName.trim() } : {}),
          ...(dto.organizationName !== undefined && actor.roles.includes("SUPER_ADMIN")
            ? { organizationName: dto.organizationName.trim() }
            : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
        include: { roles: { include: { role: true } } },
      });
    });

    await this.audit.record({
      actorUserId: actor.userId,
      action: "users.updated",
      resourceType: "user",
      resourceId: id,
      metadata: { isActive: dto.isActive, roles: dto.roles },
    });

    return this.serializeUser(updated);
  }

  async deactivateUser(actor: AuthenticatedPrincipal, id: string) {
    return this.updateUser(actor, id, { isActive: false });
  }
}
