import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { OtpController } from './otp.controller';
import { OtpService } from './otp.service';
import { FixedOtpDeliveryProvider } from './providers/fixed-otp-delivery.provider';
import { Msg91OtpDeliveryProvider } from './providers/msg91-otp-delivery.provider';
import {
  OTP_DELIVERY_PROVIDER,
  OtpDeliveryProvider,
} from './providers/otp-delivery.provider';

@Module({
  imports: [
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>(
          'jwt.secret',
          'khelgaon-dev-secret-change-in-production',
        ),
      }),
    }),
  ],
  controllers: [OtpController],
  providers: [
    OtpService,
    FixedOtpDeliveryProvider,
    Msg91OtpDeliveryProvider,
    {
      provide: OTP_DELIVERY_PROVIDER,
      inject: [ConfigService, FixedOtpDeliveryProvider, Msg91OtpDeliveryProvider],
      useFactory: (
        configService: ConfigService,
        fixedProvider: FixedOtpDeliveryProvider,
        msg91Provider: Msg91OtpDeliveryProvider,
      ): OtpDeliveryProvider => {
        const provider = configService.get<string>('otp.provider', 'fixed');
        return provider === 'msg91' ? msg91Provider : fixedProvider;
      },
    },
  ],
  exports: [OtpService],
})
export class OtpModule {}