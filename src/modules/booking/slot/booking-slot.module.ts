import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module';
import { BookingSportModule } from '../sport/booking-sport.module';
import { BookingSportSubCategoryModule } from '../sub-category/booking-sport-sub-category.module';
import { WorkflowActionModule } from '../../workflow-action/workflow-action.module';
import { BookingSlotController } from './booking-slot.controller';
import { BookingSlotService } from './booking-slot.service';

@Module({
  imports: [
    AuthModule,
    BookingSportModule,
    BookingSportSubCategoryModule,
    WorkflowActionModule,
  ],
  controllers: [BookingSlotController],
  providers: [BookingSlotService],
  exports: [BookingSlotService],
})
export class BookingSlotModule {}
