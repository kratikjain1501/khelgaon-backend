import { Module, forwardRef } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthModule } from '../../auth/auth.module';
import { OtpModule } from '../../otp/otp.module';
import { PaymentsModule } from '../../payments/payments.module';
import { BookingSlotModule } from '../slot/booking-slot.module';
import { BookingSportModule } from '../sport/booking-sport.module';
import { BookingSportSubCategoryModule } from '../sub-category/booking-sport-sub-category.module';
import { WorkflowActionModule } from '../../workflow-action/workflow-action.module';
import { UserModule } from '../../user/user.module';
import { BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';

@Module({
  imports: [
    UserModule,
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
    AuthModule,
    OtpModule,
    forwardRef(() => PaymentsModule),
    BookingSportModule,
    BookingSportSubCategoryModule,
    BookingSlotModule,
    WorkflowActionModule,
  ],
  controllers: [BookingsController],
  providers: [BookingsService],
  exports: [BookingsService],
})
export class BookingsModule {}