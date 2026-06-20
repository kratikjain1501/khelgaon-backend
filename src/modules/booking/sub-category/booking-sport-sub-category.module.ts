import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module';
import { BookingSportModule } from '../sport/booking-sport.module';
import { BookingSportSubCategoryController } from './booking-sport-sub-category.controller';
import { BookingSportSubCategoryService } from './booking-sport-sub-category.service';

@Module({
  imports: [AuthModule, BookingSportModule],
  controllers: [BookingSportSubCategoryController],
  providers: [BookingSportSubCategoryService],
  exports: [BookingSportSubCategoryService],
})
export class BookingSportSubCategoryModule {}
