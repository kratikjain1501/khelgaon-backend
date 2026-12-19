import {
  BadRequestException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import {
  HDFC_ORDER_WEBHOOK_EVENTS,
  HDFC_TXN_WEBHOOK_EVENTS,
  formatHdfcAmount,
  resolveBusinessStatusFromRefundAmounts,
} from './hdfc-payment-status.util';
import {
  getClientIp,
  isIpAllowed,
} from './hdfc-webhook-client-ip.util';
import {
  parseBasicAuthHeader,
  verifyBasicAuthCredentials,
} from './hdfc-webhook-basic-auth.util';
import {
  extractTxnFromOrderContent,
  parseHdfcWebhookBody,
} from './hdfc-webhook-payload.util';
import { PaymentCheckoutService } from './payment-checkout.service';
import { PaymentWebhookEventService } from './payment-webhook-event.service';
import { PaymentsService } from './payments.service';

@Injectable()
export class HdfcGatewayWebhookService {
  private readonly logger = new Logger(HdfcGatewayWebhookService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly paymentWebhookEventService: PaymentWebhookEventService,
    private readonly paymentCheckoutService: PaymentCheckoutService,
    private readonly paymentsService: PaymentsService,
  ) {}

  assertAuthenticated(request: Request) {
    const allowedIps = this.configService
      .get<string>('hdfcSmartGateway.webhookAllowedIps', '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean);

    const clientIp = getClientIp(request);

    const requireAllowlist = this.configService.get<boolean>(
      'hdfcSmartGateway.webhookRequireIpAllowlist',
      false,
    );

    if (
      !isIpAllowed(clientIp, allowedIps, {
        requireAllowlist,
      })
    ) {
      this.logger.warn(
        `HDFC webhook rejected IP clientIp=${clientIp || 'unknown'}`,
      );
      throw new UnauthorizedException('Webhook source not allowed');
    }

    const expectedUser = this.configService.get<string>(
      'hdfcSmartGateway.webhookUsername',
    );
    const expectedPass = this.configService.get<string>(
      'hdfcSmartGateway.webhookPassword',
    );

    if (!expectedUser?.trim() || !expectedPass?.trim()) {
      throw new UnauthorizedException('Webhook credentials are not configured');
    }

    const credentials = parseBasicAuthHeader(request.headers.authorization);

    if (!credentials) {
      this.logger.warn('HDFC webhook missing Basic auth header');
      throw new UnauthorizedException('Missing webhook credentials');
    }

    const valid = verifyBasicAuthCredentials({
      providedUsername: credentials.username,
      providedPassword: credentials.password,
      expectedUsername: expectedUser,
      expectedPassword: expectedPass,
    });

    if (!valid) {
      this.logger.warn(
        `HDFC webhook auth failed user=${credentials.username} ip=${clientIp || 'unknown'}`,
      );
      throw new UnauthorizedException('Invalid webhook credentials');
    }
  }

  async handle(request: Request, body: unknown) {
    this.assertAuthenticated(request);

    const parsed = parseHdfcWebhookBody(body);

    if (!parsed) {
      throw new BadRequestException('Invalid webhook payload');
    }

    const { created, duplicate } =
      await this.paymentWebhookEventService.insertReceivedEvent({
        eventId: parsed.eventId,
        eventName: parsed.eventName,
        gatewayOrderId: parsed.gatewayOrderId,
        rawPayload: parsed.raw,
        gatewayDateCreated: parsed.dateCreated,
      });

    if (
      duplicate &&
      (created.processingStatus === 'processed' ||
        created.processingStatus === 'skipped_duplicate')
    ) {
      return {
        received: true,
        eventId: parsed.eventId,
        duplicate: true,
        processingStatus: 'skipped_duplicate',
      };
    }

    if (duplicate && created.processingStatus === 'failed') {
      this.logger.log(
        `Retrying previously failed webhook eventId=${parsed.eventId}`,
      );
    }

    if (parsed.mandateEvent) {
      await this.paymentWebhookEventService.markProcessed(
        created.webhookEventId,
        'ignored',
      );

      this.logger.log(
        `HDFC mandate/notification webhook stored eventId=${parsed.eventId} event=${parsed.eventName}`,
      );

      return {
        received: true,
        eventId: parsed.eventId,
        processingStatus: 'ignored',
      };
    }

    try {
      const result = await this.processBusinessEvent(parsed, created.webhookEventId);

      await this.paymentWebhookEventService.markProcessed(
        created.webhookEventId,
        result.processingStatus,
        result.error,
      );

      this.logger.log(
        `HDFC webhook eventId=${parsed.eventId} event=${parsed.eventName} order=${parsed.gatewayOrderId ?? 'n/a'} status=${result.processingStatus}`,
      );

      return {
        received: true,
        eventId: parsed.eventId,
        ...result,
      };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : String(error);

      await this.paymentWebhookEventService.markProcessed(
        created.webhookEventId,
        'failed',
        message,
      );

      this.logger.error(
        `HDFC webhook processing failed eventId=${parsed.eventId}: ${message}`,
      );

      return {
        received: true,
        eventId: parsed.eventId,
        processingStatus: 'failed' as const,
        error: message,
      };
    }
  }

  private async processBusinessEvent(
    parsed: NonNullable<ReturnType<typeof parseHdfcWebhookBody>>,
    webhookEventId: number,
  ) {
    const orderId = parsed.gatewayOrderId;

    if (!orderId) {
      return {
        processingStatus: 'ignored' as const,
        error: undefined,
      };
    }

    const checkout = await this.paymentCheckoutService.findByGatewayOrderId(
      orderId,
    );

    const transaction =
      await this.paymentsService.findTransactionByGatewayOrderId(orderId);

    if (!checkout && !transaction) {
      this.logger.warn(
        `HDFC webhook unknown order_id=${orderId} event=${parsed.eventName}`,
      );

      return {
        processingStatus: 'no_local_payment' as const,
        orderId,
      };
    }

    if (parsed.eventName.startsWith('MANDATE_') || parsed.eventName.startsWith('NOTIFICATION_')) {
      return { processingStatus: 'ignored' as const, orderId };
    }

    if (
      !HDFC_ORDER_WEBHOOK_EVENTS.has(parsed.eventName) &&
      !HDFC_TXN_WEBHOOK_EVENTS.has(parsed.eventName)
    ) {
      this.logger.warn(
        `Unknown HDFC webhook event_name=${parsed.eventName} eventId=${parsed.eventId}`,
      );

      return { processingStatus: 'processed' as const, orderId, unknownEvent: true };
    }

    const reconcileRequired =
      HDFC_ORDER_WEBHOOK_EVENTS.has(parsed.eventName) ||
      HDFC_TXN_WEBHOOK_EVENTS.has(parsed.eventName);

    const txnMeta = extractTxnFromOrderContent(parsed.order);
    const mobileNo =
      checkout?.mobileNo ??
      (await this.paymentsService.getMobileForGatewayOrder(orderId)) ??
      undefined;

    if (!mobileNo) {
      return {
        processingStatus: 'failed' as const,
        orderId,
        error: 'Could not resolve mobile for order',
      };
    }

    await this.paymentCheckoutService.recordWebhookPayload(orderId, parsed.raw);

    if (txnMeta) {
      await this.paymentsService.recordTxnAttemptMeta(orderId, txnMeta);
    }

    if (parsed.eventName === 'TXN_CREATED' && checkout?.status === 'initiated') {
      await this.paymentCheckoutService.markOpenAfterSession(orderId, {
        txn_created: true,
        webhook_event_id: parsed.eventId,
      });
    }

    if (this.isRefundEvent(parsed.eventName)) {
      await this.processRefundEvent(parsed, orderId, mobileNo);
    }

    if (!reconcileRequired) {
      return { processingStatus: 'processed' as const, orderId };
    }

    const reconcileResult =
      await this.paymentCheckoutService.withCheckoutOrderLock(orderId, () =>
        this.paymentsService.reconcileGatewayOrderFromWebhook(
          orderId,
          mobileNo,
          {
            eventName: parsed.eventName,
            webhookEventId,
            webhookPayload: parsed.raw,
          },
        ),
      );

    if (reconcileResult.transitionedToSuccess) {
      this.paymentsService.schedulePaymentSuccessNotification({
        orderId: reconcileResult.orderId ?? orderId,
        referenceId: reconcileResult.referenceId,
        context: reconcileResult.context,
      });
    }

    return {
      processingStatus: 'processed' as const,
      orderId,
      paymentStatus: reconcileResult.paymentStatus,
      fulfillmentCompleted: reconcileResult.fulfillmentCompleted,
    };
  }

  private isRefundEvent(eventName: string) {
    return (
      eventName === 'ORDER_REFUNDED' ||
      eventName === 'ORDER_REFUND_FAILED' ||
      eventName === 'REFUND_INITIATED' ||
      eventName === 'REFUND_MANUAL_REVIEW_NEEDED' ||
      eventName === 'AUTO_REFUND_SUCCEEDED' ||
      eventName === 'AUTO_REFUND_FAILED'
    );
  }

  private async processRefundEvent(
    parsed: NonNullable<ReturnType<typeof parseHdfcWebhookBody>>,
    orderId: string,
    mobileNo: string,
  ) {
    const order = parsed.order ?? {};
    const refunds = Array.isArray(order.refunds) ? order.refunds : [];

    for (const entry of refunds) {
      if (!entry || typeof entry !== 'object') {
        continue;
      }

      const refund = entry as Record<string, unknown>;
      const uniqueRequestId =
        typeof refund.unique_request_id === 'string'
          ? refund.unique_request_id
          : typeof refund.id === 'string'
            ? refund.id
            : `${parsed.eventId}-refund`;

      await this.paymentWebhookEventService.upsertRefundRecord({
        gatewayOrderId: orderId,
        uniqueRequestId,
        amount:
          refund.amount != null
            ? formatHdfcAmount(refund.amount as string | number)
            : null,
        status:
          typeof refund.status === 'string' ? refund.status : parsed.eventName,
        gatewayRef:
          typeof refund.ref === 'string'
            ? refund.ref
            : typeof refund.arn === 'string'
              ? refund.arn
              : null,
        errorMessage:
          typeof refund.error_message === 'string'
            ? refund.error_message
            : null,
        eventId: parsed.eventId,
        payload: refund,
      });
    }

    if (parsed.eventName === 'REFUND_MANUAL_REVIEW_NEEDED') {
      this.logger.warn(
        `Refund manual review needed order=${orderId} eventId=${parsed.eventId}`,
      );
    }

    const orderPayload = await this.paymentsService.fetchGatewayOrderStatus(
      orderId,
      mobileNo,
    );

    const amount =
      orderPayload.amount != null
        ? formatHdfcAmount(orderPayload.amount as string | number)
        : null;
    const amountRefunded =
      orderPayload.amount_refunded != null
        ? formatHdfcAmount(orderPayload.amount_refunded as string | number)
        : '0.00';

    if (amount) {
      const business = resolveBusinessStatusFromRefundAmounts({
        orderAmount: amount,
        amountRefunded,
      });

      if (business === 'REFUNDED' || business === 'PARTIALLY_REFUNDED') {
        await this.paymentsService.applyRefundBusinessStatus(
          orderId,
          business,
          orderPayload,
        );
      }
    }
  }

  async reprocessFailedEvent(eventId: string) {
    const event = await this.paymentWebhookEventService.findByEventId(eventId);

    if (!event) {
      throw new BadRequestException('Webhook event not found');
    }

    const parsed = parseHdfcWebhookBody(event.rawPayload);

    if (!parsed) {
      throw new BadRequestException('Stored webhook payload is invalid');
    }

    const result = await this.processBusinessEvent(parsed, event.webhookEventId);

    await this.paymentWebhookEventService.markProcessed(
      event.webhookEventId,
      result.processingStatus,
      result.error,
    );

    return result;
  }
}