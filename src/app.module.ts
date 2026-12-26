import { Module } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import configuration from './config/configuration';
import { SessionCookieInterceptor } from './common/interceptors/session-cookie.interceptor';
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
import { MediaModule } from './modules/media/media.module';
import { MembersModule } from './modules/members/members.module';
import { PublicProfileModule } from './modules/public-profile/public-profile.module';
import { PaymentTransactionModule } from './modules/payment-transaction/payment-transaction.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { RoleModule } from './modules/role/role.module';
import { SiteContentModule } from './modules/site-content/site-content.module';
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
    MembersModule,
    MediaModule,
    PublicProfileModule,
    SiteContentModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: SessionCookieInterceptor,
    },
  ],
})
export class AppModule {}
