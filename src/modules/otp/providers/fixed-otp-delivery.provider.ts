import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  OtpDeliveryProvider,
  SendOtpResult,
  VerifyOtpInput,
} from './otp-delivery.provider';

@Injectable()
export class FixedOtpDeliveryProvider implements OtpDeliveryProvider {
  readonly providerName = 'fixed';

  private readonly logger = new Logger(FixedOtpDeliveryProvider.name);

  constructor(private readonly configService: ConfigService) {}

  private getFixedCode() {
    return this.configService.get<string>('otp.fixedCode', '123456');
  }

  async sendOtp(mobileNo: string, purpose: string): Promise<SendOtpResult> {
    const code = this.getFixedCode();
    this.logger.log(
      `[Fixed OTP] purpose=${purpose} mobile=${mobileNo} code=${code}`,
    );
    return {};
  }

  async verifyOtp(input: VerifyOtpInput): Promise<boolean> {
    return input.otp.trim() === this.getFixedCode().trim();
  }
}