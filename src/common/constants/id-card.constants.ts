import {
  COACH_ROLE,
  MEMBER_ROLE,
  STUDENT_ROLE,
  SUPER_ADMIN_ROLE,
} from './role.constants';

export const ID_CARD_ELIGIBLE_ROLES = [
  MEMBER_ROLE,
  STUDENT_ROLE,
  COACH_ROLE,
  SUPER_ADMIN_ROLE,
] as const;

export type IdCardEligibleRole = (typeof ID_CARD_ELIGIBLE_ROLES)[number];

export const ID_CARD_ROLE_LABELS: Record<IdCardEligibleRole, string> = {
  [MEMBER_ROLE]: 'Lifetime Member',
  [STUDENT_ROLE]: 'Player',
  [COACH_ROLE]: 'Coach',
  [SUPER_ADMIN_ROLE]: 'Admin',
};