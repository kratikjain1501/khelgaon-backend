import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { maskMobileNo } from '../../../common/utils/mask-mobile.util';
import { isUatTestLoginEnabled } from '../../../common/utils/uat-test-login.util';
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
    return this.configService.get<string>('otp.fixedCode', '1234');
  }

  private isFixedOtpAllowed() {
    const nodeEnv = this.configService.get<string>('nodeEnv');
    if (nodeEnv !== 'production') {
      return true;
    }

    return isUatTestLoginEnabled();
  }

  async sendOtp(mobileNo: string, purpose: string): Promise<SendOtpResult> {
    if (!this.isFixedOtpAllowed()) {
      throw new ServiceUnavailableException(
        'Fixed OTP provider cannot run in production',
      );
    }

    this.logger.log(
      `[Fixed OTP] purpose=${purpose} mobile=${maskMobileNo(mobileNo)} (see OTP_FIXED_CODE in env)`,
    );
    return {};
  }

  async verifyOtp(input: VerifyOtpInput): Promise<boolean> {
    return input.otp.trim() === this.getFixedCode().trim();
  }
}