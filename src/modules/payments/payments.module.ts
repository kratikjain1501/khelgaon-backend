import { Module, forwardRef } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { BookingsModule } from '../booking/bookings/bookings.module';
import { EnrollmentModule } from '../enrollment/enrollment.module';
import { HdfcGatewayWebhookService } from './hdfc-gateway-webhook.service';
import { HdfcSmartGatewayClient } from './hdfc-smartgateway.client';
import { PaymentCheckoutService } from './payment-checkout.service';
import { PaymentWebhookEventService } from './payment-webhook-event.service';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';

@Module({
  imports: [
    AuthModule,
    forwardRef(() => EnrollmentModule),
    forwardRef(() => BookingsModule),
  ],
  controllers: [PaymentsController],
  providers: [
    PaymentsService,
    PaymentCheckoutService,
    PaymentWebhookEventService,
    HdfcGatewayWebhookService,
    HdfcSmartGatewayClient,
  ],
  exports: [
    PaymentsService,
    PaymentCheckoutService,
    PaymentWebhookEventService,
    HdfcSmartGatewayClient,
  ],
})
export class PaymentsModule {}