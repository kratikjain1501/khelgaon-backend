import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { FeePeriodController } from './fee-period.controller';
import { FeePeriodService } from './fee-period.service';

@Module({
  imports: [AuthModule],
  controllers: [FeePeriodController],
  providers: [FeePeriodService],
  exports: [FeePeriodService],
})
export class FeePeriodModule {}
