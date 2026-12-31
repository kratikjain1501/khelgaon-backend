import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { JwtPayload } from '../types/jwt-payload.type';
import { hasSuperAdminAccess } from '../utils/super-admin-access.util';

@Injectable()
export class SuperAdminGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<{ user?: JwtPayload }>();
    const user = request.user;

    if (!user) {
      throw new UnauthorizedException('Missing access token');
    }

    if (!hasSuperAdminAccess(user)) {
      throw new ForbiddenException('Super Admin access required');
    }

    return true;
  }
}
