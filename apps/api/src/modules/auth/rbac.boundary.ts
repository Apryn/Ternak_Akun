import { SetMetadata } from "@nestjs/common";
import type { RoleName } from "@ternak-akun/contracts";

/**
 * Auth & RBAC-ready module boundary (Sprint 0).
 * Sprint 1 will bind JWT verification and database-backed role guards to these contracts.
 */

export const ROLES_METADATA_KEY = "ternak_akun:roles";

export const Roles = (...roles: RoleName[]) => SetMetadata(ROLES_METADATA_KEY, roles);

export interface AuthenticatedPrincipal {
  userId: string;
  email: string;
  roles: RoleName[];
}
