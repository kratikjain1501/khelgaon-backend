import { Module } from '@nestjs/common';
import { BookingFeesModule } from './fees/booking-fees.module';
import { BookingsModule } from './bookings/bookings.module';
import { BookingSlotModule } from './slot/booking-slot.module';
import { BookingSportModule } from './sport/booking-sport.module';
import { BookingSportSubCategoryModule } from './sub-category/booking-sport-sub-category.module';

@Module({
  imports: [
    BookingSportModule,
    BookingSportSubCategoryModule,
    BookingSlotModule,
    BookingFeesModule,
    BookingsModule,
  ],
})
export class BookingModule {}
