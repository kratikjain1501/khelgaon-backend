import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { FeePeriodModule } from '../fee-period/fee-period.module';
import { SportsModule } from '../sports/sports.module';
import { SportsSubCategoryModule } from '../sports-sub-category/sports-sub-category.module';
import { FeesController } from './fees.controller';
import { FeesService } from './fees.service';

@Module({
  imports: [
    AuthModule,
    FeePeriodModule,
    SportsModule,
    SportsSubCategoryModule,
  ],
  controllers: [FeesController],
  providers: [FeesService],
  exports: [FeesService],
})
export class FeesModule {}
