export const OTP_PURPOSES = ['login', 'enrollment', 'booking'] as const;

export type OtpPurpose = (typeof OTP_PURPOSES)[number];

export const OTP_VERIFICATION_TOKEN_TYPE = 'otp_verification';
