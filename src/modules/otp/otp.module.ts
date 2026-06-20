import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { OtpController } from './otp.controller';
import { OtpService } from './otp.service';
import { FixedOtpDeliveryProvider } from './providers/fixed-otp-delivery.provider';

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
  providers: [OtpService, FixedOtpDeliveryProvider],
  exports: [OtpService],
})
export class OtpModule {}
