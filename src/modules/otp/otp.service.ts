import {
  BadRequestException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { and, count, desc, eq, gte, gt, isNull } from 'drizzle-orm';
import {
  OTP_VERIFICATION_TOKEN_TYPE,
  OtpPurpose,
} from '../../common/constants/otp.constants';
import { DatabaseService } from '../../database/database.service';
import { otpSession } from '../../database/schema';
import { isUatTestLoginEnabled } from '../../common/utils/uat-test-login.util';
import { SendOtpDto } from './dto/send-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { OTP_DELIVERY_PROVIDER } from './providers/otp-delivery.provider';
import type { OtpDeliveryProvider } from './providers/otp-delivery.provider';

export type OtpVerificationPayload = {
  type: typeof OTP_VERIFICATION_TOKEN_TYPE;
  otpSessionId: number;
  mobileNo: string;
  purpose: OtpPurpose;
};

@Injectable()
export class OtpService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
    @Inject(OTP_DELIVERY_PROVIDER)
    private readonly otpDeliveryProvider: OtpDeliveryProvider,
  ) {}

  private getExpirySeconds() {
    return this.configService.get<number>('otp.expirySeconds', 300);
  }

  private getMaxAttempts() {
    return this.configService.get<number>('otp.maxAttempts', 5);
  }

  private getResendCooldownSeconds() {
    return this.configService.get<number>('otp.resendCooldownSeconds', 30);
  }

  private getVerificationTokenExpiresIn() {
    return this.configService.get<string>(
      'otp.verificationTokenExpiresIn',
      '15m',
    );
  }

  private getFixedOtpCode() {
    return this.configService.get<string>('otp.fixedCode', '1234').trim();
  }

  /** Dev / UAT: accept OTP_FIXED_CODE even when MSG91 is the delivery provider. */
  private shouldAcceptFixedOtpBypass() {
    const provider = this.configService.get<string>('otp.provider', 'fixed');
    if (provider === 'fixed') {
      return true;
    }

    const nodeEnv = this.configService.get<string>('nodeEnv');
    if (nodeEnv !== 'production') {
      return true;
    }

    return isUatTestLoginEnabled();
  }

  private matchesFixedOtpCode(otp: string) {
    return otp.trim() === this.getFixedOtpCode();
  }

  private async getLatestOpenSession(mobileNo: string, purpose: OtpPurpose) {
    const now = new Date();

    const [session] = await this.databaseService.db
      .select()
      .from(otpSession)
      .where(
        and(
          eq(otpSession.mobileNo, mobileNo),
          eq(otpSession.purpose, purpose),
          isNull(otpSession.consumedAt),
          gt(otpSession.expiresAt, now),
        ),
      )
      .orderBy(desc(otpSession.otpSessionId))
      .limit(1);

    return session;
  }

  private getDailySendCapPerMobile() {
    return this.configService.get<number>('otp.dailySendCapPerMobile', 20);
  }

  private startOfUtcDay(date: Date) {
    return new Date(
      Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
    );
  }

  private async assertOtpSendQuota(mobileNo: string) {
    const since = this.startOfUtcDay(new Date());

    const [{ value: mobileCount }] = await this.databaseService.db
      .select({ value: count() })
      .from(otpSession)
      .where(
        and(
          eq(otpSession.mobileNo, mobileNo),
          gte(otpSession.createdOn, since),
        ),
      );

    if (Number(mobileCount) >= this.getDailySendCapPerMobile()) {
      throw new BadRequestException(
        'Daily OTP limit reached for this mobile number. Try again tomorrow.',
      );
    }
  }

  async sendOtp(dto: SendOtpDto) {
    const now = new Date();
    await this.assertOtpSendQuota(dto.mobileNo);

    const latestSession = await this.getLatestOpenSession(
      dto.mobileNo,
      dto.purpose,
    );

    if (latestSession?.createdOn) {
      const elapsedSeconds =
        (now.getTime() - latestSession.createdOn.getTime()) / 1000;

      if (elapsedSeconds < this.getResendCooldownSeconds()) {
        throw new BadRequestException(
          `Please wait ${Math.ceil(
            this.getResendCooldownSeconds() - elapsedSeconds,
          )} seconds before requesting another OTP`,
        );
      }
    }

    const expiresAt = new Date(now.getTime() + this.getExpirySeconds() * 1000);

    const sendResult = await this.otpDeliveryProvider.sendOtp(
      dto.mobileNo,
      dto.purpose,
    );

    await this.databaseService.db.insert(otpSession).values({
      mobileNo: dto.mobileNo,
      purpose: dto.purpose,
      expiresAt,
      providerRequestId: sendResult.providerRequestId ?? null,
      createdOn: now,
    });

    return {
      message: 'OTP sent successfully',
      expiresInSeconds: this.getExpirySeconds(),
      provider: this.otpDeliveryProvider.providerName,
    };
  }

  async verifyOtp(dto: VerifyOtpDto) {
    const session = await this.getLatestOpenSession(dto.mobileNo, dto.purpose);

    if (!session) {
      throw new UnauthorizedException('OTP expired or not found. Please request a new OTP.');
    }

    if (session.verifiedAt) {
      throw new BadRequestException('OTP already verified. Please request a new OTP.');
    }

    const nextAttemptCount = session.attemptCount + 1;

    if (nextAttemptCount > this.getMaxAttempts()) {
      throw new UnauthorizedException(
        'Maximum OTP attempts exceeded. Please request a new OTP.',
      );
    }

    let isValid = await this.otpDeliveryProvider.verifyOtp({
      mobileNo: dto.mobileNo,
      otp: dto.otp,
      providerRequestId: session.providerRequestId,
    });

    if (
      !isValid &&
      this.shouldAcceptFixedOtpBypass() &&
      this.matchesFixedOtpCode(dto.otp)
    ) {
      isValid = true;
    }

    const now = new Date();

    await this.databaseService.db
      .update(otpSession)
      .set({
        attemptCount: nextAttemptCount,
        ...(isValid ? { verifiedAt: now } : {}),
      })
      .where(eq(otpSession.otpSessionId, session.otpSessionId));

    if (!isValid) {
      throw new UnauthorizedException('Incorrect OTP');
    }

    const verificationToken = await this.jwtService.signAsync(
      {
        type: OTP_VERIFICATION_TOKEN_TYPE,
        otpSessionId: session.otpSessionId,
        mobileNo: dto.mobileNo,
        purpose: dto.purpose,
      } satisfies OtpVerificationPayload,
      {
        expiresIn: this.getVerificationTokenExpiresIn() as `${number}m`,
      },
    );

    return {
      verificationToken,
      mobileNo: dto.mobileNo,
      purpose: dto.purpose,
    };
  }

  async validateVerificationToken(
    verificationToken: string,
    purpose: OtpPurpose,
    expectedMobileNo?: string,
  ) {
    let payload: OtpVerificationPayload;

    try {
      payload = await this.jwtService.verifyAsync<OtpVerificationPayload>(
        verificationToken,
      );
    } catch {
      throw new UnauthorizedException('OTP verification expired or invalid');
    }

    if (
      payload.type !== OTP_VERIFICATION_TOKEN_TYPE ||
      payload.purpose !== purpose
    ) {
      throw new UnauthorizedException('Invalid OTP verification token');
    }

    if (expectedMobileNo && payload.mobileNo !== expectedMobileNo) {
      throw new UnauthorizedException(
        'OTP verification does not match the submitted mobile number',
      );
    }

    const [session] = await this.databaseService.db
      .select()
      .from(otpSession)
      .where(eq(otpSession.otpSessionId, payload.otpSessionId))
      .limit(1);

    if (!session) {
      throw new UnauthorizedException('OTP session not found');
    }

    if (!session.verifiedAt) {
      throw new UnauthorizedException('OTP has not been verified');
    }

    if (session.consumedAt) {
      throw new UnauthorizedException('OTP verification already used');
    }

    if (session.expiresAt <= new Date()) {
      throw new UnauthorizedException('OTP session expired');
    }

    return {
      mobileNo: payload.mobileNo,
      purpose: payload.purpose,
      otpSessionId: payload.otpSessionId,
    };
  }

  /** Validates OTP JWT without consuming it (e.g. Aadhar prefill after OTP step). */
  async assertActiveVerificationToken(
    verificationToken: string,
    purpose: OtpPurpose,
    expectedMobileNo?: string,
  ) {
    return this.validateVerificationToken(
      verificationToken,
      purpose,
      expectedMobileNo,
    );
  }

  async consumeVerificationToken(
    verificationToken: string,
    purpose: OtpPurpose,
    expectedMobileNo?: string,
  ) {
    const verification = await this.validateVerificationToken(
      verificationToken,
      purpose,
      expectedMobileNo,
    );

    await this.databaseService.db
      .update(otpSession)
      .set({ consumedAt: new Date() })
      .where(eq(otpSession.otpSessionId, verification.otpSessionId));

    return verification;
  }
}
