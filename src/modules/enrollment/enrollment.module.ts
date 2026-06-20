import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { FeePeriodModule } from '../fee-period/fee-period.module';
import { OtpModule } from '../otp/otp.module';
import { SportsModule } from '../sports/sports.module';
import { SportsSubCategoryModule } from '../sports-sub-category/sports-sub-category.module';
import { UserModule } from '../user/user.module';
import { UserDetailModule } from '../user-detail/user-detail.module';
import { EnrollmentController } from './enrollment.controller';
import { EnrollmentService } from './enrollment.service';

@Module({
  imports: [
    AuthModule,
    OtpModule,
    UserModule,
    UserDetailModule,
    SportsModule,
    FeePeriodModule,
    SportsSubCategoryModule,
  ],
  controllers: [EnrollmentController],
  providers: [EnrollmentService],
})
export class EnrollmentModule {}
