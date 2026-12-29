export const ALREADY_ENROLLED_IN_SPORT_MESSAGE =
  'This student is already enrolled in the selected sport with an active paid membership. Use another sport, renew after expiry, or enroll a different family member with their own Aadhar on the same mobile number.';

export function alreadyEnrolledInSportMessage(sportName?: string | null) {
  if (sportName?.trim()) {
    return `This student already has an active paid enrollment in ${sportName.trim()}. Choose another sport, renew after validity ends, or enroll another family member (unique Aadhar) using the same contact mobile.`;
  }

  return ALREADY_ENROLLED_IN_SPORT_MESSAGE;
}

export const ALREADY_REGISTERED_USER_MESSAGE =
  'You are already a registered user. Please login with your account to enroll.';

export const AADHAR_NOT_LINKED_TO_MOBILE_MESSAGE =
  'This Aadhar number is linked to a different account. Please login with the correct account.';

export const AADHAR_LINKED_TO_OTHER_MOBILE_MESSAGE =
  'This Aadhar is linked to another mobile number.';

export const OTP_SENT_TO_MOBILE_MESSAGE = 'OTP sent to your mobile number';

export const MOBILE_ALREADY_REGISTERED_MESSAGE =
  'This mobile is already used on Khelgaon. After OTP, you can enroll any family member — same mobile, unique Aadhar per student. Enrollment is blocked only when the same Aadhar already has an active paid seat in the same sport.';

export const MOBILE_NEW_REGISTRATION_MESSAGE =
  'OTP sent to your mobile number. After verification, enter student Aadhar and other details.';

export const ENROLLMENT_BLOCKED_SESSION_DEACTIVATED_MESSAGE =
  'Your account has been deactivated. You cannot enroll until an admin reactivates your account. Please contact Khelgaon admin.';

export const ENROLLMENT_BLOCKED_MOBILE_DEACTIVATED_MESSAGE =
  'This mobile number is linked to deactivated account(s). Enrollment is not allowed until an admin reactivates the account. Please contact Khelgaon admin.';

export const ENROLLMENT_BLOCKED_STUDENT_DEACTIVATED_MESSAGE =
  'This student account is deactivated. An admin must reactivate the account before enrollment.';

export const ENROLLMENT_EXTEND_INACTIVE_MESSAGE =
  'Cannot extend an inactive enrollment. Use the student’s current active enrollment instead.';

export const ENROLLMENT_ACTIVATE_BLOCKED_ACTIVE_SEAT_MESSAGE =
  'This student already has an active enrollment in this sport. Older records cannot be re-activated.';

export const SLOT_ENROLLMENT_CAPACITY_FULL_MESSAGE =
  'This slot is full for the selected sport. Please choose another slot or contact Khelgaon admin.';

export const ENROLLMENT_ACTIVATE_SLOT_CAPACITY_FULL_MESSAGE =
  'Cannot activate: this slot is already at full capacity for the sport. Another student took the seat while this enrollment was inactive.';

export const ENROLLMENT_CHECKOUT_ALREADY_FULFILLED_MESSAGE =
  'This payment order was already fulfilled. Resync cannot create another enrollment for the same gateway order.';

export const ENROLLMENT_GATEWAY_PAYMENT_WITHOUT_ENROLLMENT_MESSAGE =
  'This payment order is already marked paid but no enrollment is linked. Contact Super Admin — do not run resync again without fixing data.';

export const MEMBER_FEE_DISCOUNT_PERCENT = 50;

export const ENROLLMENT_CHECKOUT_TOKEN_TYPE = 'enrollment_checkout';
