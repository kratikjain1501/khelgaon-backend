import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Permission } from '../constants/permissions.constants';
import { PERMISSIONS_ANY_KEY } from '../decorators/require-any-permissions.decorator';
import { PERMISSIONS_KEY } from '../decorators/require-permissions.decorator';
import type { JwtPayload } from '../types/jwt-payload.type';
import { AuthorizationService } from '../../modules/auth/authorization.service';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authorizationService: AuthorizationService,
  ) {}

  canActivate(context: ExecutionContext) {
    const requiredPermissions = this.reflector.getAllAndOverride<Permission[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );
    const requiredAnyPermissions = this.reflector.getAllAndOverride<Permission[]>(
      PERMISSIONS_ANY_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (
      (!requiredPermissions || requiredPermissions.length === 0) &&
      (!requiredAnyPermissions || requiredAnyPermissions.length === 0)
    ) {
      return true;
    }

    const request = context.switchToHttp().getRequest<{ user?: JwtPayload }>();
    const user = request.user;

    if (!user) {
      throw new UnauthorizedException('Missing access token');
    }

    const grantedPermissions = this.authorizationService.resolveSessionPermissions(
      user.roles ?? [],
      user.authType,
      user.mobileNo,
    );

    if (requiredAnyPermissions?.length) {
      const hasAnyPermission = requiredAnyPermissions.some((permission) =>
        grantedPermissions.includes(permission),
      );

      if (!hasAnyPermission) {
        throw new ForbiddenException('Insufficient permissions');
      }
    }

    if (requiredPermissions?.length) {
      const hasAllPermissions = requiredPermissions.every((permission) =>
        grantedPermissions.includes(permission),
      );

      if (!hasAllPermissions) {
        throw new ForbiddenException('Insufficient permissions');
      }
    }

    return true;
  }
}
