import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { SportsModule } from '../sports/sports.module';
import { SportsSubCategoryModule } from '../sports-sub-category/sports-sub-category.module';
import { SlotController } from './slot.controller';
import { SlotService } from './slot.service';

@Module({
  imports: [AuthModule, SportsModule, SportsSubCategoryModule],
  controllers: [SlotController],
  providers: [SlotService],
  exports: [SlotService],
})
export class SlotModule {}
