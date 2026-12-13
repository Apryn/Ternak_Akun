import { createParamDecorator, SetMetadata, type ExecutionContext } from "@nestjs/common";
import type { Permission, RoleName } from "@ternak-akun/contracts";
import type { Request } from "express";

export const ROLES_METADATA_KEY = "ternak_akun:roles";
export const PERMISSIONS_METADATA_KEY = "ternak_akun:permissions";
export const IS_PUBLIC_KEY = "ternak_akun:public";

export const Roles = (...roles: RoleName[]) => SetMetadata(ROLES_METADATA_KEY, roles);
export const RequirePermissions = (...permissions: Permission[]) =>
  SetMetadata(PERMISSIONS_METADATA_KEY, permissions);
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export interface AuthenticatedPrincipal {
  userId: string;
  email: string;
  fullName: string;
  organizationName: string;
  roles: RoleName[];
  sessionId: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedPrincipal;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedPrincipal => {
    const req = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    return req.user!;
  },
);
