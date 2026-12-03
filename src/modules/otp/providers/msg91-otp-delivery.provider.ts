import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  OtpDeliveryProvider,
  SendOtpResult,
  VerifyOtpInput,
} from './otp-delivery.provider';
import { postJsonHttps } from './msg91-http.util';

const MSG91_SEND_OTP_URL = 'https://api.msg91.com/api/v5/widget/sendOtp';
const MSG91_VERIFY_OTP_URL = 'https://api.msg91.com/api/v5/widget/verifyOtp';

type Msg91ApiResponse = {
  message: string;
  type: 'success' | 'error';
  code?: number;
};

@Injectable()
export class Msg91OtpDeliveryProvider implements OtpDeliveryProvider {
  readonly providerName = 'msg91';

  private readonly logger = new Logger(Msg91OtpDeliveryProvider.name);

  constructor(private readonly configService: ConfigService) {}

  private getFetchTimeoutMs() {
    return this.configService.get<number>('otp.msg91.fetchTimeoutMs', 30000);
  }

  private getWidgetId() {
    const widgetId = this.configService.get<string>('otp.msg91.widgetId');

    if (!widgetId) {
      throw new ServiceUnavailableException(
        'MSG91 widget id is not configured',
      );
    }

    return widgetId;
  }

  private getAuthKey() {
    const authKey = this.configService.get<string>('otp.msg91.authKey');

    if (!authKey) {
      throw new ServiceUnavailableException(
        'MSG91 auth key is not configured',
      );
    }

    return authKey;
  }

  private toIdentifier(mobileNo: string) {
    const digits = mobileNo.replace(/\D/g, '');

    if (/^\d{10}$/.test(digits)) {
      return `91${digits}`;
    }

    if (/^91\d{10}$/.test(digits)) {
      return digits;
    }

    throw new BadGatewayException('Invalid mobile number for MSG91');
  }

  private networkErrorMessage(action: 'send' | 'verify') {
    return action === 'send'
      ? 'Could not reach MSG91 to send OTP. Check your internet connection or try again.'
      : 'Could not reach MSG91 to verify OTP. Check your internet connection or try again.';
  }

  private formatNetworkError(error: unknown) {
    if (error instanceof Error && error.cause instanceof Error) {
      return `${error.message} (cause: ${error.cause.message})`;
    }

    return error instanceof Error ? error.message : String(error);
  }

  private async callMsg91(
    url: string,
    body: Record<string, string>,
    action: 'send' | 'verify',
  ): Promise<Msg91ApiResponse> {
    const timeoutMs = this.getFetchTimeoutMs();

    let status: number;
    let payload: Msg91ApiResponse;

    try {
      const response = await postJsonHttps<Msg91ApiResponse>(
        url,
        {
          'Content-Type': 'application/json',
          authkey: this.getAuthKey(),
        },
        body,
        timeoutMs,
      );
      status = response.status;
      payload = response.data;
    } catch (error) {
      this.logger.error(
        `MSG91 ${action} network error: ${this.formatNetworkError(error)}`,
        error instanceof Error ? error.stack : undefined,
      );

      throw new BadGatewayException(this.networkErrorMessage(action));
    }

    if (status < 200 || status >= 300) {
      this.logger.error(
        `MSG91 HTTP ${status}: ${JSON.stringify(payload)}`,
      );
      throw new BadGatewayException(
        action === 'send'
          ? 'Failed to send OTP. Please try again.'
          : 'Failed to verify OTP. Please try again.',
      );
    }

    return payload;
  }

  async sendOtp(mobileNo: string, purpose: string): Promise<SendOtpResult> {
    const widgetId = this.getWidgetId();
    const identifier = this.toIdentifier(mobileNo);

    const payload = await this.callMsg91(
      MSG91_SEND_OTP_URL,
      {
        widgetId,
        identifier,
      },
      'send',
    );

    if (payload.type !== 'success' || !payload.message) {
      this.logger.error(
        `MSG91 sendOtp failed purpose=${purpose} identifier=${identifier}: ${JSON.stringify(payload)}`,
      );
      throw new BadGatewayException('Failed to send OTP. Please try again.');
    }

    return { providerRequestId: payload.message };
  }

  async verifyOtp(input: VerifyOtpInput): Promise<boolean> {
    const reqId = input.providerRequestId?.trim();

    if (!reqId) {
      return false;
    }

    const payload = await this.callMsg91(
      MSG91_VERIFY_OTP_URL,
      {
        widgetId: this.getWidgetId(),
        reqId,
        otp: input.otp.trim(),
      },
      'verify',
    );

    if (payload.type === 'success') {
      return true;
    }

    if (payload.code === 705 || payload.message?.toLowerCase() === 'invalid otp') {
      return false;
    }

    this.logger.error(`MSG91 verifyOtp failed: ${JSON.stringify(payload)}`);
    throw new BadGatewayException('Failed to verify OTP. Please try again.');
  }
}