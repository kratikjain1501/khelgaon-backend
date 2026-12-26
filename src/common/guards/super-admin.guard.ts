import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import {
  hasAnyRole,
  hasPermission,
  PERMISSIONS,
} from '../constants/permissions.constants';
import { SUPER_ADMIN_ROLE } from '../constants/role.constants';
import type { JwtPayload } from '../types/jwt-payload.type';

@Injectable()
export class SuperAdminGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<{ user?: JwtPayload }>();
    const user = request.user;

    if (!user) {
      throw new UnauthorizedException('Missing access token');
    }

    if (hasAnyRole(user.roles, [SUPER_ADMIN_ROLE])) {
      return true;
    }

    const hasFullAdminPermissions =
      hasPermission(user.permissions, PERMISSIONS.ROLES_MANAGE) &&
      hasPermission(user.permissions, PERMISSIONS.USERS_MANAGE) &&
      hasPermission(user.permissions, PERMISSIONS.ENROLLMENTS_MANAGE) &&
      hasPermission(user.permissions, PERMISSIONS.PAYMENTS_MANAGE);

    if (!hasFullAdminPermissions) {
      throw new ForbiddenException('Super Admin access required');
    }

    return true;
  }
}
