import {
  hasAnyRole,
  hasPermission,
  PERMISSIONS,
} from '../constants/permissions.constants';
import { SUPER_ADMIN_ROLE } from '../constants/role.constants';
import type { JwtPayload } from '../types/jwt-payload.type';

/** Super Admin role, or full admin permission set (legacy sessions). */
export function hasSuperAdminAccess(user: JwtPayload | undefined): boolean {
  if (!user) {
    return false;
  }

  if (hasAnyRole(user.roles, [SUPER_ADMIN_ROLE])) {
    return true;
  }

  return (
    hasPermission(user.permissions, PERMISSIONS.ROLES_MANAGE) &&
    hasPermission(user.permissions, PERMISSIONS.USERS_MANAGE) &&
    hasPermission(user.permissions, PERMISSIONS.ENROLLMENTS_MANAGE) &&
    hasPermission(user.permissions, PERMISSIONS.PAYMENTS_MANAGE)
  );
}