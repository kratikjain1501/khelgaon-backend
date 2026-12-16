export const SUPER_ADMIN_ROLE = 'Super Admin';
export const COACH_ROLE = 'Coach';
export const STUDENT_ROLE = 'Student';
export const MEMBER_ROLE = 'Member';
export const MEMBER_FAMILY_MEMBER_ROLE = 'Member Family Member';
export const EXTERNAL_USER_ROLE = 'External User';
export const EXTERNAL_USER_ROLE_ID = 7;

/** Roles that may appear in user_role.sports_id (Coach only). */
export const USER_ROLE_SPORTS_SCOPED_ROLES = [COACH_ROLE] as const;
