import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OtpDeliveryProvider } from './otp-delivery.provider';

@Injectable()
export class FixedOtpDeliveryProvider implements OtpDeliveryProvider {
  private readonly logger = new Logger(FixedOtpDeliveryProvider.name);

  constructor(private readonly configService: ConfigService) {}

  generateCode() {
    return this.configService.get<string>('otp.fixedCode', '123456');
  }

  verifyCode(inputCode: string, expectedCode: string) {
    return inputCode.trim() === expectedCode.trim();
  }

  async sendOtp(mobileNo: string, code: string, purpose: string) {
    this.logger.log(
      `[Fixed OTP] purpose=${purpose} mobile=${mobileNo} code=${code}`,
    );
  }
}
