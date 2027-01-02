export const SUPER_ADMIN_ROLE = 'Super Admin';
export const COACH_ROLE = 'Coach';
export const STUDENT_ROLE = 'Student';
export const MEMBER_ROLE = 'Member';
/** @deprecated Removed from product; kept for historical migrations only. */
export const MEMBER_FAMILY_MEMBER_ROLE = 'Member Family Member';
export const STAFF_ROLE = 'Staff';
export const EXTERNAL_USER_ROLE = 'External User';
export const EXTERNAL_USER_ROLE_ID = 7;

/** Seeded via npm run db:seed only; cannot be deleted from the roles API. */
export const SYSTEM_SEEDED_ROLE_NAMES = [
  SUPER_ADMIN_ROLE,
  COACH_ROLE,
  STUDENT_ROLE,
  MEMBER_ROLE,
  STAFF_ROLE,
  EXTERNAL_USER_ROLE,
] as const;

export type SystemSeededRoleName =
  (typeof SYSTEM_SEEDED_ROLE_NAMES)[number];

export function isSystemSeededRole(roleName: string) {
  return (SYSTEM_SEEDED_ROLE_NAMES as readonly string[]).includes(roleName);
}

/** Roles that may appear in user_role.sports_id (Coach only). */
export const USER_ROLE_SPORTS_SCOPED_ROLES = [COACH_ROLE] as const;
