export interface OtpDeliveryProvider {
  generateCode(): string;
  verifyCode(inputCode: string, expectedCode: string): boolean;
  sendOtp(mobileNo: string, code: string, purpose: string): Promise<void>;
}
