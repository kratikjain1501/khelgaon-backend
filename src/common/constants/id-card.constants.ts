import {
  MEMBER_FAMILY_MEMBER_ROLE,
  MEMBER_ROLE,
  STUDENT_ROLE,
  SUPER_ADMIN_ROLE,
} from './role.constants';

export const ID_CARD_ELIGIBLE_ROLES = [
  MEMBER_ROLE,
  STUDENT_ROLE,
  MEMBER_FAMILY_MEMBER_ROLE,
  SUPER_ADMIN_ROLE,
] as const;

export type IdCardEligibleRole = (typeof ID_CARD_ELIGIBLE_ROLES)[number];

export const ID_CARD_ROLE_LABELS: Record<IdCardEligibleRole, string> = {
  [MEMBER_ROLE]: 'Member',
  [STUDENT_ROLE]: 'Student',
  [MEMBER_FAMILY_MEMBER_ROLE]: 'Family Member',
  [SUPER_ADMIN_ROLE]: 'Admin',
};