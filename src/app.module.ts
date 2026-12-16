import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import configuration from './config/configuration';
import { DatabaseModule } from './database/database.module';
import { BookingModule } from './modules/booking/booking.module';
import { EnrollmentModule } from './modules/enrollment/enrollment.module';
import { AuthModule } from './modules/auth/auth.module';
import { OtpModule } from './modules/otp/otp.module';
import { FeePeriodModule } from './modules/fee-period/fee-period.module';
import { FeesModule } from './modules/fees/fees.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { HealthModule } from './modules/health/health.module';
import { IdCardsModule } from './modules/id-cards/id-cards.module';
import { PaymentTransactionModule } from './modules/payment-transaction/payment-transaction.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { RoleModule } from './modules/role/role.module';
import { SlotModule } from './modules/slot/slot.module';
import { SportsModule } from './modules/sports/sports.module';
import { SportsSubCategoryModule } from './modules/sports-sub-category/sports-sub-category.module';
import { UserModule } from './modules/user/user.module';
import { WorkflowActionModule } from './modules/workflow-action/workflow-action.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),
    ThrottlerModule.forRoot({
      throttlers: [{ name: 'default', ttl: 60_000, limit: 200 }],
    }),
    DatabaseModule,
    HealthModule,
    DashboardModule,
    AuthModule,
    OtpModule,
    RoleModule,
    SportsModule,
    SportsSubCategoryModule,
    SlotModule,
    FeePeriodModule,
    FeesModule,
    UserModule,
    PaymentTransactionModule,
    PaymentsModule,
    EnrollmentModule,
    BookingModule,
    WorkflowActionModule,
    IdCardsModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
