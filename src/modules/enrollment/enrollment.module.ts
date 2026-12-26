import { Module, forwardRef } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthModule } from '../auth/auth.module';
import { FeePeriodModule } from '../fee-period/fee-period.module';
import { OtpModule } from '../otp/otp.module';
import { SportsModule } from '../sports/sports.module';
import { SportsSubCategoryModule } from '../sports-sub-category/sports-sub-category.module';
import { UserModule } from '../user/user.module';
import { UserDetailModule } from '../user-detail/user-detail.module';
import { PaymentsModule } from '../payments/payments.module';
import { EnrollmentController } from './enrollment.controller';
import { SuperAdminGuard } from '../../common/guards/super-admin.guard';
import { EnrollmentService } from './enrollment.service';

@Module({
  imports: [
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>(
          'jwt.secret',
          'khelgaon-dev-secret-change-in-production',
        ),
      }),
    }),
    AuthModule,
    forwardRef(() => PaymentsModule),
    OtpModule,
    UserModule,
    UserDetailModule,
    SportsModule,
    FeePeriodModule,
    SportsSubCategoryModule,
  ],
  controllers: [EnrollmentController],
  providers: [EnrollmentService, SuperAdminGuard],
  exports: [EnrollmentService],
})
export class EnrollmentModule {}
