import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module';
import { BookingSportModule } from '../sport/booking-sport.module';
import { BookingSportSubCategoryModule } from '../sub-category/booking-sport-sub-category.module';
import { BookingFeesController } from './booking-fees.controller';
import { BookingFeesService } from './booking-fees.service';

@Module({
  imports: [
    AuthModule,
    BookingSportModule,
    BookingSportSubCategoryModule,
  ],
  controllers: [BookingFeesController],
  providers: [BookingFeesService],
  exports: [BookingFeesService],
})
export class BookingFeesModule {}
