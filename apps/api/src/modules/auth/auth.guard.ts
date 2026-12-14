import {
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { hasPermission, type Permission, type RoleName } from "@ternak-akun/contracts";
import { AuthService } from "./auth.service";
import {
  IS_PUBLIC_KEY,
  PERMISSIONS_METADATA_KEY,
  ROLES_METADATA_KEY,
  type AuthenticatedRequest,
} from "./rbac.boundary";

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(AuthService) private readonly authService: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authHeader = request.headers.authorization;
    const queryToken =
      request.method === "GET" &&
      request.path.startsWith("/media/") &&
      request.path.endsWith("/download") &&
      typeof request.query?.token === "string"
        ? request.query.token.trim()
        : null;
    const token =
      authHeader && authHeader.startsWith("Bearer ")
        ? authHeader.slice(7).trim()
        : queryToken;

    if (!token) {
      throw new UnauthorizedException("Authentication token is required");
    }

    const principal = await this.authService.verifyBearerToken(token);
    request.user = principal;

    const requiredRoles = this.reflector.getAllAndOverride<RoleName[]>(ROLES_METADATA_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (requiredRoles && requiredRoles.length > 0) {
      const hasRole = requiredRoles.some((r) => principal.roles.includes(r));
      if (!hasRole) {
        throw new ForbiddenException("Insufficient role privileges for this operation");
      }
    }

    const requiredPermissions = this.reflector.getAllAndOverride<Permission[]>(
      PERMISSIONS_METADATA_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (requiredPermissions && requiredPermissions.length > 0) {
      const permitted = requiredPermissions.every((perm) => hasPermission(principal.roles, perm));
      if (!permitted) {
        throw new ForbiddenException("Insufficient permissions for this operation");
      }
    }

    return true;
  }
}
