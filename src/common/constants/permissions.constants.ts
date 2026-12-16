import {
  COACH_ROLE,
  EXTERNAL_USER_ROLE,
  MEMBER_FAMILY_MEMBER_ROLE,
  MEMBER_ROLE,
  STUDENT_ROLE,
  SUPER_ADMIN_ROLE,
} from './role.constants';

export const PERMISSIONS = {
  ENROLLMENTS_READ_OWN: 'enrollments:read:own',
  ENROLLMENTS_READ_ASSIGNED_SPORT: 'enrollments:read:assigned-sport',
  ENROLLMENTS_MANAGE: 'enrollments:manage',
  MASTER_DATA_MANAGE: 'master-data:manage',
  ROLES_MANAGE: 'roles:manage',
  USERS_MANAGE: 'users:manage',
  PAYMENTS_MANAGE: 'payments:manage',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ALL_PERMISSIONS: Permission[] = Object.values(PERMISSIONS);

export const ROLE_PERMISSIONS: Record<string, readonly Permission[]> = {
  [SUPER_ADMIN_ROLE]: ALL_PERMISSIONS,
  [STUDENT_ROLE]: [PERMISSIONS.ENROLLMENTS_READ_OWN],
  [COACH_ROLE]: [PERMISSIONS.ENROLLMENTS_READ_ASSIGNED_SPORT],
  [MEMBER_ROLE]: [PERMISSIONS.ENROLLMENTS_READ_OWN],
  [MEMBER_FAMILY_MEMBER_ROLE]: [PERMISSIONS.ENROLLMENTS_READ_OWN],
  [EXTERNAL_USER_ROLE]: [PERMISSIONS.ENROLLMENTS_READ_OWN],
};

export function resolvePermissions(
  roles: Array<{ roleName: string }>,
): Permission[] {
  const permissionSet = new Set<Permission>();

  for (const role of roles) {
    const rolePermissions = ROLE_PERMISSIONS[role.roleName] ?? [];

    for (const permission of rolePermissions) {
      permissionSet.add(permission);
    }
  }

  return [...permissionSet];
}

export function hasPermission(
  permissions: readonly string[] | undefined,
  permission: Permission,
) {
  return permissions?.includes(permission) ?? false;
}

export function hasRole(
  roles: Array<{ roleName: string }> | undefined,
  roleName: string,
) {
  return roles?.some((role) => role.roleName === roleName) ?? false;
}

export function hasAnyRole(
  roles: Array<{ roleName: string }> | undefined,
  roleNames: readonly string[],
) {
  return roleNames.some((roleName) => hasRole(roles, roleName));
}
