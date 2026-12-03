export const OTP_DELIVERY_PROVIDER = Symbol('OTP_DELIVERY_PROVIDER');

export type SendOtpResult = {
  providerRequestId?: string;
};

export type VerifyOtpInput = {
  mobileNo: string;
  otp: string;
  providerRequestId?: string | null;
};

export interface OtpDeliveryProvider {
  readonly providerName: string;
  sendOtp(mobileNo: string, purpose: string): Promise<SendOtpResult>;
  verifyOtp(input: VerifyOtpInput): Promise<boolean>;
}