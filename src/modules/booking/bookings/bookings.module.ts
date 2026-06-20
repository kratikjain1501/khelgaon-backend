import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module';
import { OtpModule } from '../../otp/otp.module';
import { BookingSlotModule } from '../slot/booking-slot.module';
import { BookingSportModule } from '../sport/booking-sport.module';
import { BookingSportSubCategoryModule } from '../sub-category/booking-sport-sub-category.module';
import { WorkflowActionModule } from '../../workflow-action/workflow-action.module';
import { BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';

@Module({
  imports: [
    AuthModule,
    OtpModule,
    BookingSportModule,
    BookingSportSubCategoryModule,
    BookingSlotModule,
    WorkflowActionModule,
  ],
  controllers: [BookingsController],
  providers: [BookingsService],
})
export class BookingsModule {}
