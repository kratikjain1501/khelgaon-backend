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
  'This Aadhar number is already linked to another mobile number. Use that mobile for OTP verification, or enroll a different student with a new Aadhar on this mobile.';

export const USER_INACTIVE_ENROLLMENT_MESSAGE =
  'This student account is inactive. Ask admin to reactivate the user before enrolling.';

/** Same Aadhar + same contact mobile = one user; same mobile + different Aadhar = another user under that mobile. */
export const ENROLLMENT_IDENTITY_HINT =
  'One person is identified by Aadhar. The contact mobile can be shared by multiple family members (unique Aadhar each).';

export const OTP_SENT_TO_MOBILE_MESSAGE = 'OTP sent to your mobile number';

export const MOBILE_ALREADY_REGISTERED_MESSAGE =
  'This mobile is already used on Khelgaon. After OTP, you can enroll any family member — same mobile, unique Aadhar per student. Enrollment is blocked only when the same Aadhar already has an active paid seat in the same sport.';

export const MOBILE_NEW_REGISTRATION_MESSAGE =
  'OTP sent to your mobile number. After verification, enter student Aadhar and other details.';

export const MEMBER_FEE_DISCOUNT_PERCENT = 50;

/** Shown on renewal UX — continuous chain vs admin reset via deactivate/activate. */
export const RENEWAL_CONTINUOUS_START_MESSAGE =
  'After payment, your new period starts the day after your previous validity ended (even if you pay later).';

export const RENEWAL_PAYMENT_DATE_START_MESSAGE =
  'After coach/admin has re-activated this sport enrollment, your next paid period will start on the payment date.';

export const ENROLLMENT_CHECKOUT_TOKEN_TYPE = 'enrollment_checkout';
