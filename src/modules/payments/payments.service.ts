import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
  forwardRef,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { eq } from 'drizzle-orm';
import { DatabaseService } from '../../database/database.service';
import {
  bookings,
  enrollment,
  paymentTransaction,
} from '../../database/schema';
import { BookingsService } from '../booking/bookings/bookings.service';
import { EnrollmentService } from '../enrollment/enrollment.service';
import { CreateHdfcPaymentSessionDto } from './dto/create-hdfc-payment-session.dto';
import { verifyHdfcWebhookSignature } from './hdfc-webhook-signature.util';
import { HdfcSmartGatewayClient } from './hdfc-smartgateway.client';
import { PaymentCheckoutService } from './payment-checkout.service';
import {
  buildCustomerEmail,
  buildGatewayOrderId,
  buildCheckoutGatewayOrderId,
  formatHdfcAmount,
  extractGatewayTransactionId,
  mapHdfcOrderStatusToPaymentStatus,
  mapHdfcOrderStatusToUiPaymentStatus,
  mapStoredStatusToBusinessStatus,
  mapBusinessStatusToStoredStatus,
  shouldApplyBusinessStatusTransition,
  type HdfcBusinessStatus,
  type HdfcStoredPaymentStatus,
  paymentAmountsEqual,
  splitCustomerName,
} from './hdfc-payment-status.util';
import {
  normalizeGatewayReconcileResult,
  type GatewayReconcileWebhookResult,
} from './payment-reconcile-result.util';

type PaymentContext = {
  context: 'enrollment' | 'booking';
  mobileNo: string;
  referenceId: number;
  totalFee: string;
};

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly databaseService: DatabaseService,
    private readonly configService: ConfigService,
    private readonly hdfcClient: HdfcSmartGatewayClient,
    private readonly paymentCheckoutService: PaymentCheckoutService,
    @Inject(forwardRef(() => EnrollmentService))
    private readonly enrollmentService: EnrollmentService,
    @Inject(forwardRef(() => BookingsService))
    private readonly bookingsService: BookingsService,
  ) {}

  isHdfcEnabled() {
    return this.hdfcClient.isEnabled();
  }

  private async findTransaction(transactionId: number) {
    const [transaction] = await this.databaseService.db
      .select()
      .from(paymentTransaction)
      .where(eq(paymentTransaction.transactionId, transactionId))
      .limit(1);

    if (!transaction) {
      throw new NotFoundException(
        `Payment transaction with id ${transactionId} not found`,
      );
    }

    return transaction;
  }

  private async resolvePaymentContext(
    transactionId: number,
  ): Promise<PaymentContext | null> {
    const [enrollmentRecord] = await this.databaseService.db
      .select({
        enrollmentId: enrollment.enrollmentId,
        mobileNo: enrollment.mobileNo,
        totalFee: enrollment.totalFee,
      })
      .from(enrollment)
      .where(eq(enrollment.transactionId, transactionId))
      .limit(1);

    if (enrollmentRecord) {
      return {
        context: 'enrollment',
        mobileNo: enrollmentRecord.mobileNo,
        referenceId: enrollmentRecord.enrollmentId,
        totalFee: enrollmentRecord.totalFee ?? '0.00',
      };
    }

    const [bookingRecord] = await this.databaseService.db
      .select({
        bookingId: bookings.bookingId,
        mobileNo: bookings.mobileNo,
        totalFee: bookings.totalFee,
      })
      .from(bookings)
      .where(eq(bookings.transactionId, transactionId))
      .limit(1);

    if (bookingRecord) {
      return {
        context: 'booking',
        mobileNo: bookingRecord.mobileNo,
        referenceId: bookingRecord.bookingId,
        totalFee: bookingRecord.totalFee ?? '0.00',
      };
    }

    return null;
  }

  private parseTransactionMeta(response: string) {
    try {
      return JSON.parse(response) as Record<string, unknown>;
    } catch {
      return {};
    }
  }

  private customerIdForMobile(mobileNo: string) {
    return `cust${mobileNo}`;
  }

  private extractAmountFromTransaction(
    transaction: typeof paymentTransaction.$inferSelect,
    paymentContext: PaymentContext,
  ) {
    if (transaction.amount != null) {
      return formatHdfcAmount(String(transaction.amount));
    }

    const meta = this.parseTransactionMeta(transaction.response);
    if (typeof meta.totalFee === 'string' || typeof meta.totalFee === 'number') {
      return formatHdfcAmount(meta.totalFee);
    }

    return formatHdfcAmount(paymentContext.totalFee);
  }

  private mustVerifyWebhookSignature() {
    const nodeEnv = this.configService.get<string>('nodeEnv', 'development');
    const requireExplicit = this.configService.get<boolean>(
      'hdfcSmartGateway.requireWebhookSignature',
      false,
    );

    return (
      this.isHdfcEnabled() &&
      (nodeEnv === 'production' || requireExplicit)
    );
  }

  private extractGatewayAmount(orderPayload: Record<string, unknown>) {
    if (orderPayload.amount == null) {
      return null;
    }

    try {
      return formatHdfcAmount(orderPayload.amount as string | number);
    } catch {
      return null;
    }
  }

  private async validatePaidAmountOrThrow(input: {
    expectedAmount: string;
    orderPayload: Record<string, unknown>;
    gatewayOrderId: string;
  }) {
    const gatewayAmount = this.extractGatewayAmount(input.orderPayload);

    if (
      gatewayAmount != null &&
      !paymentAmountsEqual(gatewayAmount, input.expectedAmount)
    ) {
      this.logger.error(
        `HDFC amount mismatch for order ${input.gatewayOrderId}: gateway=${gatewayAmount} expected=${input.expectedAmount}`,
      );

      throw new BadRequestException(
        'Paid amount does not match the expected fee. Payment was not marked successful.',
      );
    }
  }

  private buildReconcileExtras(
    orderPayload: Record<string, unknown>,
    gatewayOrderId: string,
    gatewayStatus: string | null,
  ) {
    const uiStatus = mapHdfcOrderStatusToUiPaymentStatus(gatewayStatus);
    const storedStatus = mapHdfcOrderStatusToPaymentStatus(gatewayStatus);
    const gatewayAmount = this.extractGatewayAmount(orderPayload);

    return {
      paymentStatus: uiStatus,
      storedPaymentStatus: storedStatus,
      gatewayStatus,
      orderId: gatewayOrderId,
      amount: gatewayAmount,
      txnId: extractGatewayTransactionId(orderPayload),
    };
  }

  private async applyGatewayStatus(
    transaction: typeof paymentTransaction.$inferSelect,
    orderPayload: Record<string, unknown>,
  ) {
    const gatewayStatus =
      typeof orderPayload.status === 'string' ? orderPayload.status : null;
    let mappedStatus = mapHdfcOrderStatusToPaymentStatus(gatewayStatus);
    const now = new Date();
    const currentBusiness = mapStoredStatusToBusinessStatus(
      transaction.status as HdfcStoredPaymentStatus,
    );
    const nextBusiness = mapStoredStatusToBusinessStatus(mappedStatus);

    if (!shouldApplyBusinessStatusTransition(currentBusiness, nextBusiness)) {
      this.logger.warn(
        `Ignoring out-of-order HDFC status for transaction ${transaction.transactionId} (${currentBusiness} -> ${nextBusiness}, gateway=${gatewayStatus})`,
      );

      const paymentContext = await this.resolvePaymentContext(
        transaction.transactionId,
      );
      const extras = this.buildReconcileExtras(
        orderPayload,
        transaction.gatewayOrderId ?? '',
        gatewayStatus,
      );

      return {
        transaction,
        gatewayStatus,
        paymentStatus: extras.paymentStatus,
        storedPaymentStatus: transaction.status as HdfcStoredPaymentStatus,
        context: paymentContext?.context ?? null,
        referenceId: paymentContext?.referenceId ?? null,
        orderId: transaction.gatewayOrderId ?? null,
        amount: extras.amount,
        txnId: extras.txnId,
      };
    }

    if (transaction.status === 'Paid' && mappedStatus !== 'Paid') {
      this.logger.warn(
        `Ignoring HDFC status downgrade for transaction ${transaction.transactionId} (stays Paid, gateway=${gatewayStatus})`,
      );

      const paymentContext = await this.resolvePaymentContext(
        transaction.transactionId,
      );

      const extras = this.buildReconcileExtras(
        orderPayload,
        transaction.gatewayOrderId ?? '',
        gatewayStatus,
      );

      return {
        transaction,
        gatewayStatus,
        paymentStatus: 'Paid' as const,
        storedPaymentStatus: 'Paid' as const,
        context: paymentContext?.context ?? null,
        referenceId: paymentContext?.referenceId ?? null,
        orderId: transaction.gatewayOrderId ?? null,
        amount: extras.amount,
        txnId: extras.txnId,
      };
    }

    if (mappedStatus === 'Paid') {
      const paymentContext = await this.resolvePaymentContext(
        transaction.transactionId,
      );
      const expectedAmount = this.extractAmountFromTransaction(
        transaction,
        paymentContext ?? {
          context: 'enrollment',
          mobileNo: '',
          referenceId: 0,
          totalFee: '0.00',
        },
      );

      try {
        await this.validatePaidAmountOrThrow({
          expectedAmount,
          orderPayload,
          gatewayOrderId: transaction.gatewayOrderId ?? 'unknown',
        });
      } catch (error) {
        mappedStatus = 'Pending';
        if (error instanceof BadRequestException) {
          this.logger.error(error.message);
        } else {
          throw error;
        }
      }
    }

    const existingMeta = this.parseTransactionMeta(transaction.response);
    const mergedResponse = JSON.stringify({
      ...existingMeta,
      gateway: orderPayload,
      gatewayStatus,
      syncedAt: now.toISOString(),
    });

    const [updatedTransaction] = await this.databaseService.db
      .update(paymentTransaction)
      .set({
        status: mappedStatus,
        response: mergedResponse,
        modifiedOn: now,
      })
      .where(eq(paymentTransaction.transactionId, transaction.transactionId))
      .returning();

    await this.databaseService.db
      .update(enrollment)
      .set({
        transactionStatus: mappedStatus,
        modifiedOn: now,
      })
      .where(eq(enrollment.transactionId, transaction.transactionId));

    await this.databaseService.db
      .update(bookings)
      .set({
        transactionStatus: mappedStatus,
        modifiedOn: now,
      })
      .where(eq(bookings.transactionId, transaction.transactionId));

    const paymentContext = await this.resolvePaymentContext(
      transaction.transactionId,
    );
    const extras = this.buildReconcileExtras(
      orderPayload,
      transaction.gatewayOrderId ?? '',
      gatewayStatus,
    );

    return {
      transaction: updatedTransaction,
      gatewayStatus,
      paymentStatus: extras.paymentStatus,
      storedPaymentStatus: mappedStatus,
      context: paymentContext?.context ?? null,
      referenceId: paymentContext?.referenceId ?? null,
      orderId:
        (typeof orderPayload.order_id === 'string'
          ? orderPayload.order_id
          : transaction.gatewayOrderId) ?? null,
      amount: extras.amount,
      txnId: extras.txnId,
    };
  }

  async getMobileForGatewayOrder(gatewayOrderId: string) {
    return this.resolveMobileForGatewayOrder(gatewayOrderId);
  }

  private async resolveMobileForGatewayOrder(gatewayOrderId: string) {
    const checkout =
      await this.paymentCheckoutService.findByGatewayOrderId(gatewayOrderId);

    if (checkout?.mobileNo) {
      return checkout.mobileNo;
    }

    const [transaction] = await this.databaseService.db
      .select()
      .from(paymentTransaction)
      .where(eq(paymentTransaction.gatewayOrderId, gatewayOrderId))
      .limit(1);

    if (!transaction) {
      return null;
    }

    const paymentContext = await this.resolvePaymentContext(
      transaction.transactionId,
    );

    return paymentContext?.mobileNo ?? null;
  }

  async reconcileGatewayOrder(
    gatewayOrderId: string,
    options?: {
      mobileNo?: string;
      webhookPayload?: Record<string, unknown>;
    },
  ) {
    const mobileNo =
      options?.mobileNo?.trim() ||
      (await this.resolveMobileForGatewayOrder(gatewayOrderId));

    if (!mobileNo) {
      throw new BadRequestException(
        'Unable to resolve customer mobile for this payment order',
      );
    }

    if (options?.webhookPayload) {
      await this.paymentCheckoutService.recordWebhookPayload(
        gatewayOrderId,
        options.webhookPayload,
      );
    }

    const orderPayload = await this.hdfcClient.getOrderStatus(
      gatewayOrderId,
      this.customerIdForMobile(mobileNo),
    );

    const apiOrderId =
      typeof orderPayload.order_id === 'string'
        ? orderPayload.order_id.trim()
        : null;

    if (apiOrderId && apiOrderId !== gatewayOrderId) {
      this.logger.error(
        `HDFC order_id mismatch expected=${gatewayOrderId} api=${apiOrderId}`,
      );

      throw new BadRequestException(
        'Gateway order id mismatch — payment not updated',
      );
    }

    await this.paymentCheckoutService.recordGatewayStatus(
      gatewayOrderId,
      orderPayload,
    );

    const gatewayStatus =
      typeof orderPayload.status === 'string' ? orderPayload.status : null;
    const storedStatus = mapHdfcOrderStatusToPaymentStatus(gatewayStatus);

    const [transaction] = await this.databaseService.db
      .select()
      .from(paymentTransaction)
      .where(eq(paymentTransaction.gatewayOrderId, gatewayOrderId))
      .limit(1);

    if (transaction) {
      if (
        options?.mobileNo?.trim() &&
        (await this.resolvePaymentContext(transaction.transactionId))
          ?.mobileNo !== options.mobileNo.trim()
      ) {
        throw new BadRequestException(
          'Mobile number does not match the payment record',
        );
      }

      const result = await this.applyGatewayStatus(transaction, orderPayload);
      const enriched = await this.enrichWithCheckoutFulfillment(
        gatewayOrderId,
        result as Record<string, unknown>,
        orderPayload,
      );

      return enriched;
    }

    const checkout =
      await this.paymentCheckoutService.findByGatewayOrderId(gatewayOrderId);

    if (checkout && options?.mobileNo?.trim()) {
      if (checkout.mobileNo !== options.mobileNo.trim()) {
        throw new BadRequestException(
          'Mobile number does not match the payment checkout',
        );
      }
    }

    const base = {
      checkoutOnly: true as const,
      ...this.buildReconcileExtras(
        orderPayload,
        gatewayOrderId,
        gatewayStatus,
      ),
      context: null,
      referenceId: null,
    };

    if (storedStatus === 'Paid') {
      const checkoutRow =
        checkout ??
        (await this.paymentCheckoutService.findByGatewayOrderId(
          gatewayOrderId,
        ));

      if (checkoutRow) {
        try {
          await this.validatePaidAmountOrThrow({
            expectedAmount: formatHdfcAmount(String(checkoutRow.amount)),
            orderPayload,
            gatewayOrderId,
          });
        } catch (error) {
          if (error instanceof BadRequestException) {
            return {
              ...base,
              paymentStatus: 'Pending' as const,
              amountMismatch: true,
            };
          }

          throw error;
        }
      }

      const fulfilled = await this.tryFulfillCheckoutOrder(
        gatewayOrderId,
        orderPayload,
      );

      return this.enrichWithCheckoutFulfillment(
        gatewayOrderId,
        {
          ...base,
          paymentStatus: 'Paid' as const,
          fulfillmentCompleted: Boolean(fulfilled),
          referenceId: fulfilled?.referenceId ?? null,
          context: fulfilled?.context ?? null,
        },
        orderPayload,
      );
    }

    if (storedStatus === 'Failed') {
      const checkoutRow =
        checkout ??
        (await this.paymentCheckoutService.findByGatewayOrderId(
          gatewayOrderId,
        ));

      if (
        checkoutRow &&
        (checkoutRow.status === 'open' || checkoutRow.status === 'initiated')
      ) {
        await this.paymentCheckoutService.markFailed(
          gatewayOrderId,
          `HDFC status: ${gatewayStatus ?? 'FAILED'}`,
        );
      }
    }

    const enriched = await this.enrichWithCheckoutFulfillment(
      gatewayOrderId,
      base as Record<string, unknown>,
      orderPayload,
    );

    return enriched;
  }

  async createHdfcSession(dto: CreateHdfcPaymentSessionDto) {
    if (!this.isHdfcEnabled()) {
      throw new ServiceUnavailableException(
        'HDFC SmartGateway payments are not enabled',
      );
    }

    const transaction = await this.findTransaction(dto.transactionId);
    const paymentContext = await this.resolvePaymentContext(dto.transactionId);

    if (!paymentContext) {
      throw new NotFoundException(
        'No enrollment or booking is linked to this transaction',
      );
    }

    if (paymentContext.context !== dto.context) {
      throw new BadRequestException('Payment context does not match transaction');
    }

    if (paymentContext.mobileNo !== dto.mobileNo) {
      throw new BadRequestException(
        'Mobile number does not match the payment record',
      );
    }

    if (transaction.status === 'Paid') {
      throw new BadRequestException('Payment is already completed');
    }

    const amount = this.extractAmountFromTransaction(transaction, paymentContext);
    const payableAmount = Number(amount);

    if (payableAmount <= 0) {
      return {
        skipped: true as const,
        reason: 'zero_amount',
        amount,
        paymentStatus: transaction.status,
      };
    }

    const orderId = buildGatewayOrderId(transaction.transactionId);
    const customerId = this.customerIdForMobile(dto.mobileNo);
    const { firstName, lastName } = splitCustomerName(dto.customerName);
    const returnUrl = this.configService.get<string>(
      'hdfcSmartGateway.returnUrl',
    )!;
    const now = new Date();

    const session = await this.hdfcClient.createPaymentSession({
      orderId,
      amount,
      customerId,
      customerEmail: buildCustomerEmail(dto.mobileNo),
      customerPhone: dto.mobileNo,
      firstName,
      lastName,
      description:
        dto.description ??
        (dto.context === 'enrollment'
          ? 'Khelgaon enrollment fee'
          : 'Khelgaon booking fee'),
      returnUrl,
      udf1: `${dto.context}:${paymentContext.referenceId}`,
    });

    const existingMeta = this.parseTransactionMeta(transaction.response);

    await this.databaseService.db
      .update(paymentTransaction)
      .set({
        gatewayOrderId: orderId,
        amount,
        status: 'Pending',
        response: JSON.stringify({
          ...existingMeta,
          gatewayOrderId: orderId,
          gatewaySession: session.raw,
          context: dto.context,
          referenceId: paymentContext.referenceId,
        }),
        modifiedOn: now,
      })
      .where(eq(paymentTransaction.transactionId, transaction.transactionId));

    await this.databaseService.db
      .update(enrollment)
      .set({ transactionStatus: 'Pending', modifiedOn: now })
      .where(eq(enrollment.transactionId, transaction.transactionId));

    await this.databaseService.db
      .update(bookings)
      .set({ transactionStatus: 'Pending', modifiedOn: now })
      .where(eq(bookings.transactionId, transaction.transactionId));

    return {
      skipped: false as const,
      orderId: session.orderId,
      paymentUrl: session.paymentUrl,
      amount,
      transactionId: transaction.transactionId,
      context: dto.context,
      referenceId: paymentContext.referenceId,
    };
  }

  async createDirectHdfcSession(input: {
    mobileNo: string;
    customerName: string;
    amount: string;
    description: string;
    orderId?: string;
    udf1?: string;
  }) {
    if (!this.isHdfcEnabled()) {
      throw new ServiceUnavailableException(
        'HDFC SmartGateway payments are not enabled',
      );
    }

    const orderId = input.orderId ?? buildCheckoutGatewayOrderId();
    const customerId = this.customerIdForMobile(input.mobileNo);
    const { firstName, lastName } = splitCustomerName(input.customerName);
    const returnUrl = this.configService.get<string>(
      'hdfcSmartGateway.returnUrl',
    )!;

    const session = await this.hdfcClient.createPaymentSession({
      orderId,
      amount: formatHdfcAmount(input.amount),
      customerId,
      customerEmail: buildCustomerEmail(input.mobileNo),
      customerPhone: input.mobileNo,
      firstName,
      lastName,
      description: input.description,
      returnUrl,
      udf1: input.udf1 ?? 'checkout',
    });

    return {
      orderId: session.orderId,
      paymentUrl: session.paymentUrl,
      amount: formatHdfcAmount(input.amount),
      raw: session.raw,
    };
  }

  async getGatewayOrderPaymentStatus(gatewayOrderId: string, mobileNo: string) {
    const orderPayload = await this.hdfcClient.getOrderStatus(
      gatewayOrderId,
      this.customerIdForMobile(mobileNo),
    );

    await this.paymentCheckoutService.recordGatewayStatus(
      gatewayOrderId,
      orderPayload,
    );

    const gatewayStatus =
      typeof orderPayload.status === 'string' ? orderPayload.status : null;
    const extras = this.buildReconcileExtras(
      orderPayload,
      gatewayOrderId,
      gatewayStatus,
    );

    return {
      checkoutOnly: true as const,
      paymentStatus: extras.paymentStatus,
      storedPaymentStatus: extras.storedPaymentStatus,
      gatewayStatus,
      orderId: gatewayOrderId,
      amount: extras.amount,
      txnId: extras.txnId,
      context: null,
      referenceId: null,
      gateway: orderPayload,
    };
  }

  async assertOrderChargedWithAmount(
    gatewayOrderId: string,
    mobileNo: string,
    expectedAmount: string,
  ) {
    const result = await this.getGatewayOrderPaymentStatus(
      gatewayOrderId,
      mobileNo,
    );

    if (result.paymentStatus !== 'Paid') {
      throw new BadRequestException(
        'Payment is not completed yet. Please finish payment before enrollment.',
      );
    }

    if (
      result.amount != null &&
      !paymentAmountsEqual(result.amount, expectedAmount)
    ) {
      throw new BadRequestException(
        'Paid amount does not match the enrollment fee.',
      );
    }

    return result;
  }

  async syncByGatewayOrderId(gatewayOrderId: string) {
    const mobileNo = await this.resolveMobileForGatewayOrder(gatewayOrderId);

    if (!mobileNo) {
      throw new NotFoundException(
        `Payment record for gateway order ${gatewayOrderId} not found`,
      );
    }

    return this.reconcileGatewayOrder(gatewayOrderId, { mobileNo });
  }

  async reconcileStaleOpenCheckouts(
    maxAgeMinutes = this.configService.get<number>(
      'hdfcSmartGateway.webhookReconcileStaleMinutes',
      15,
    ),
  ) {
    const olderThan = new Date(Date.now() - maxAgeMinutes * 60 * 1000);
    const stale =
      await this.paymentCheckoutService.findStaleOpenCheckouts(olderThan);
    const results: Array<{ orderId: string; paymentStatus: string | null }> =
      [];

    for (const checkout of stale) {
      try {
        const result = await this.reconcileGatewayOrder(
          checkout.gatewayOrderId,
          { mobileNo: checkout.mobileNo },
        );
        const status =
          result &&
          typeof result === 'object' &&
          'paymentStatus' in result
            ? (result as { paymentStatus?: unknown }).paymentStatus
            : undefined;

        results.push({
          orderId: checkout.gatewayOrderId,
          paymentStatus: typeof status === 'string' ? status : null,
        });
      } catch (error) {
        this.logger.warn(
          `Reconcile failed for ${checkout.gatewayOrderId}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }

    return { checked: stale.length, results };
  }

  buildFrontendReturnRedirectUrl(params: Record<string, string | undefined>) {
    const frontendUrl = this.configService.get<string>(
      'frontendUrl',
      'http://localhost:5173',
    );
    const base = frontendUrl.split(',')[0]?.trim() ?? frontendUrl;
    const search = new URLSearchParams();

    const orderId = params.orderId ?? params.order_id;

    if (orderId) {
      search.set('orderId', orderId);
    }

    if (params.mobileNo?.trim()) {
      search.set('mobileNo', params.mobileNo.trim());
    }

    const query = search.toString();
    return `${base.replace(/\/$/, '')}/payment/return${query ? `?${query}` : ''}`;
  }

  async syncByTransactionId(transactionId: number, mobileNo: string) {
    const transaction = await this.findTransaction(transactionId);
    const paymentContext = await this.resolvePaymentContext(transactionId);

    if (!paymentContext || paymentContext.mobileNo !== mobileNo) {
      throw new BadRequestException(
        'Mobile number does not match the payment record',
      );
    }

    const gatewayOrderId = transaction.gatewayOrderId;

    if (!gatewayOrderId) {
      throw new BadRequestException(
        'Payment session has not been created for this transaction',
      );
    }

    return this.syncByGatewayOrderId(gatewayOrderId);
  }

  private async enrichWithCheckoutFulfillment(
    gatewayOrderId: string,
    base: Record<string, unknown>,
    gatewayResponse?: unknown,
  ) {
    const checkout =
      await this.paymentCheckoutService.findByGatewayOrderId(gatewayOrderId);

    if (!checkout) {
      return base;
    }

    const baseWithCheckout = {
      ...base,
      checkoutContext: checkout.context as 'enrollment' | 'booking',
    };

    if (
      base.paymentStatus === 'Paid' &&
      checkout.status === 'completed' &&
      checkout.fulfillmentReferenceId != null
    ) {
      return {
        ...baseWithCheckout,
        context: checkout.context as 'enrollment' | 'booking',
        referenceId: checkout.fulfillmentReferenceId,
        fulfillmentCompleted: true,
      };
    }

    if (base.paymentStatus !== 'Paid') {
      return baseWithCheckout;
    }

    const fulfilled = await this.tryFulfillCheckoutOrder(
      gatewayOrderId,
      gatewayResponse,
    );

    if (!fulfilled) {
      const stillOpen =
        checkout.status === 'open' && base.paymentStatus === 'Paid';

      if (stillOpen) {
        return {
          ...baseWithCheckout,
          context: checkout.context as 'enrollment' | 'booking',
          fulfillmentPending: true,
        };
      }

      return baseWithCheckout;
    }

    return {
      ...baseWithCheckout,
      context: fulfilled.context,
      referenceId: fulfilled.referenceId,
      fulfillmentCompleted: true,
    };
  }

  private isGatewayPaymentIncompleteError(error: unknown) {
    return (
      error instanceof BadRequestException &&
      error.message.includes('Payment is not completed yet')
    );
  }

  private async tryFulfillCheckoutOrder(
    gatewayOrderId: string,
    gatewayResponse?: unknown,
  ): Promise<{
    context: 'enrollment' | 'booking';
    referenceId: number;
  } | null> {
    const checkout =
      await this.paymentCheckoutService.findByGatewayOrderId(gatewayOrderId);

    if (!checkout) {
      return null;
    }

    if (checkout.status === 'completed') {
      return null;
    }

    try {
      if (checkout.context === 'enrollment') {
        const fulfilled =
          await this.enrollmentService.fulfillEnrollmentFromCheckout(
            gatewayOrderId,
            gatewayResponse,
          );

        return {
          context: 'enrollment',
          referenceId: fulfilled.enrollment.enrollmentId,
        };
      }

      if (checkout.context === 'booking') {
        const fulfilled = await this.bookingsService.fulfillBookingFromCheckout(
          gatewayOrderId,
          gatewayResponse,
        );

        return {
          context: 'booking',
          referenceId: fulfilled.booking.bookingId,
        };
      }

      return null;
    } catch (error) {
      if (this.isGatewayPaymentIncompleteError(error)) {
        return null;
      }

      throw error;
    }
  }

  async confirmFromReturn(query: {
    orderId?: string;
    order_id?: string;
    mobileNo?: string;
  }) {
    const gatewayOrderId = (query.orderId ?? query.order_id)?.trim();
    let mobileNo = query.mobileNo?.trim();

    if (!gatewayOrderId) {
      throw new BadRequestException('orderId is required');
    }

    if (!mobileNo) {
      mobileNo =
        (await this.resolveMobileForGatewayOrder(gatewayOrderId)) ?? undefined;
    }

    if (!mobileNo) {
      throw new BadRequestException(
        'Unable to verify this payment order. Use the same browser you started payment from, or contact support with your order reference.',
      );
    }

    return this.reconcileGatewayOrder(gatewayOrderId, { mobileNo });
  }

  async handleWebhook(
    payload: Record<string, unknown>,
    signatureHeader: string | undefined,
    rawBody: string,
  ) {
    const responseKey = this.configService.get<string>(
      'hdfcSmartGateway.responseKey',
    );

    if (this.mustVerifyWebhookSignature() && !responseKey?.trim()) {
      throw new ServiceUnavailableException(
        'HDFC SmartGateway response key is required for webhooks',
      );
    }

    if (responseKey?.trim()) {
      if (!signatureHeader?.trim()) {
        if (this.mustVerifyWebhookSignature()) {
          throw new UnauthorizedException('Missing HDFC webhook signature');
        }
      } else if (
        !verifyHdfcWebhookSignature({
          responseKey,
          rawBody,
          signatureHeader,
        })
      ) {
        throw new UnauthorizedException('Invalid HDFC webhook signature');
      }
    }

    const gatewayOrderId =
      typeof payload.order_id === 'string'
        ? payload.order_id
        : typeof payload.orderId === 'string'
          ? payload.orderId
          : null;

    if (!gatewayOrderId) {
      return { acknowledged: true, synced: false };
    }

    try {
      const result = await this.reconcileGatewayOrder(gatewayOrderId, {
        webhookPayload: payload,
      });

      return { acknowledged: true, synced: true, ...result };
    } catch (error) {
      this.logger.warn(
        `Webhook reconcile for ${gatewayOrderId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );

      return {
        acknowledged: true,
        synced: false,
        orderId: gatewayOrderId,
      };
    }
  }

  async findTransactionByGatewayOrderId(gatewayOrderId: string) {
    const [transaction] = await this.databaseService.db
      .select()
      .from(paymentTransaction)
      .where(eq(paymentTransaction.gatewayOrderId, gatewayOrderId))
      .limit(1);

    return transaction ?? null;
  }

  async fetchGatewayOrderStatus(gatewayOrderId: string, mobileNo: string) {
    return this.hdfcClient.getOrderStatus(
      gatewayOrderId,
      this.customerIdForMobile(mobileNo),
    );
  }

  async recordTxnAttemptMeta(
    gatewayOrderId: string,
    txnMeta: Record<string, unknown>,
  ) {
    const checkout =
      await this.paymentCheckoutService.findByGatewayOrderId(gatewayOrderId);

    if (!checkout) {
      return;
    }

    const existing =
      (checkout.gatewayLastStatusJson as Record<string, unknown> | null) ?? {};

    await this.paymentCheckoutService.recordGatewayStatus(gatewayOrderId, {
      ...existing,
      last_txn_attempt: txnMeta,
      last_txn_recorded_at: new Date().toISOString(),
    });
  }

  async applyRefundBusinessStatus(
    gatewayOrderId: string,
    business: HdfcBusinessStatus,
    orderPayload: Record<string, unknown>,
  ) {
    const stored = mapBusinessStatusToStoredStatus(business);
    const transaction = await this.findTransactionByGatewayOrderId(gatewayOrderId);
    const now = new Date();

    if (transaction) {
      const currentBusiness = mapStoredStatusToBusinessStatus(
        transaction.status as HdfcStoredPaymentStatus,
      );

      if (!shouldApplyBusinessStatusTransition(currentBusiness, business)) {
        return;
      }

      const existingMeta = this.parseTransactionMeta(transaction.response);

      await this.databaseService.db
        .update(paymentTransaction)
        .set({
          status: stored,
          response: JSON.stringify({
            ...existingMeta,
            gateway: orderPayload,
            refundAppliedAt: now.toISOString(),
          }),
          modifiedOn: now,
        })
        .where(eq(paymentTransaction.transactionId, transaction.transactionId));
    }
  }

  async reconcileGatewayOrderFromWebhook(
    gatewayOrderId: string,
    mobileNo: string,
    context: {
      eventName: string;
      webhookEventId: number;
      webhookPayload: Record<string, unknown>;
    },
  ): Promise<GatewayReconcileWebhookResult> {
    const checkout =
      await this.paymentCheckoutService.findByGatewayOrderId(gatewayOrderId);
    const transaction = await this.findTransactionByGatewayOrderId(gatewayOrderId);

    const previousStored: HdfcStoredPaymentStatus =
      (transaction?.status as HdfcStoredPaymentStatus | undefined) ??
      (checkout?.status === 'completed'
        ? 'Paid'
        : checkout?.status === 'failed'
          ? 'Failed'
          : 'Pending');

    const previousBusiness = mapStoredStatusToBusinessStatus(previousStored);

    const raw = await this.reconcileGatewayOrder(gatewayOrderId, {
      mobileNo,
      webhookPayload: context.webhookPayload,
    });

    const result = normalizeGatewayReconcileResult(raw);

    const nextBusiness = mapStoredStatusToBusinessStatus(
      result.storedPaymentStatus,
    );
    const transitionedToSuccess =
      previousBusiness !== 'SUCCESS' && nextBusiness === 'SUCCESS';

    return {
      ...result,
      orderId: result.orderId ?? gatewayOrderId,
      transitionedToSuccess,
    };
  }

  schedulePaymentSuccessNotification(result: {
    orderId?: string | null;
    referenceId?: number | null;
    context?: string | null;
  }) {
    this.logger.log(
      `Payment success notification queued order=${result.orderId ?? 'n/a'} context=${result.context ?? 'n/a'} reference=${result.referenceId ?? 'n/a'}`,
    );
  }
}