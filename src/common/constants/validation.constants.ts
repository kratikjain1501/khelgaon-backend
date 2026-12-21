export const VALIDATION = {
  ROLE_NAME: { MIN: 2, MAX: 50 },
  SPORTS_NAME: { MIN: 2, MAX: 80 },
  CAPACITY: { MIN: 1, MAX: 9999 },
  CATEGORY_NAME: { MIN: 2, MAX: 80 },
  SLOT_DESCRIPTION: { MIN: 2, MAX: 120 },
  PERIOD_NAME: { MIN: 2, MAX: 80 },
  WORKFLOW_ACTION_NAME: { MIN: 2, MAX: 80 },
  MONTHS: { MIN: 1, MAX: 12 },
  AMOUNT: { MIN: 0.01, MAX: 99999999.99 },
  REGISTRATION_FEE: { MIN: 0, MAX: 99999999.99 },
  STUDENT_NAME: { MIN: 2, MAX: 80 },
  CONTENT_TITLE: { MIN: 2, MAX: 120 },
  CONTENT_DESCRIPTION: { MIN: 2, MAX: 1000 },
  POSITIVE_ID: { MIN: 1 },
} as const;

/** Indian mobile number: 10 digits, first digit 6–9. */
export const MOBILE_NO_PATTERN = /^[6-9]\d{9}$/;
export const MOBILE_NO_MESSAGE =
  'Mobile number must be 10 digits and start with 6, 7, 8 or 9';

/** Emergency contact may be a landline with STD code, so only the length is enforced. */
export const EMERGENCY_NO_PATTERN = /^\d{10}$/;
export const EMERGENCY_NO_MESSAGE = 'Emergency number must be exactly 10 digits';

export const AADHAR_NO_PATTERN = /^\d{12}$/;
export const AADHAR_NO_MESSAGE = 'Aadhar number must be exactly 12 digits';

export const PINCODE_PATTERN = /^\d{6}$/;
export const PINCODE_MESSAGE = 'Pincode must be exactly 6 digits';
