import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { SportsModule } from '../sports/sports.module';
import { SportsSubCategoryController } from './sports-sub-category.controller';
import { SportsSubCategoryService } from './sports-sub-category.service';

@Module({
  imports: [AuthModule, SportsModule],
  controllers: [SportsSubCategoryController],
  providers: [SportsSubCategoryService],
  exports: [SportsSubCategoryService],
})
export class SportsSubCategoryModule {}
