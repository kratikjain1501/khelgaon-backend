import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { and, desc, eq, gt, isNull, lt, or, sql } from 'drizzle-orm';
import { DatabaseService } from '../../database/database.service';
import { paymentCheckout } from '../../database/schema';
import {
  buildPaymentCheckoutExpiresAt,
  PAYMENT_CHECKOUT_IN_PROGRESS_CODE,
  paymentCheckoutJwtExpiresIn,
} from './payment-checkout-ttl.util';
import {
  mapHdfcOrderStatusToPaymentStatus,
  normalizeHdfcOrderStatus,
} from './hdfc-payment-status.util';

export type PaymentCheckoutContext = 'enrollment' | 'booking';

export type PaymentCheckoutStatus =
  | 'initiated'
  | 'open'
  | 'completed'
  | 'expired'
  | 'cancelled'
  | 'failed';

export type PaymentFulfillmentRecoveryRow = {
  checkoutId: number;
  gatewayOrderId: string;
  context: PaymentCheckoutContext;
  mobileNo: string;
  aadharNo: string | null;
  studentName: string | null;
  amount: string;
  gatewayStatus: string | null;
  checkoutStatus: string;
  createdOn: Date | null;
};

@Injectable()
export class PaymentCheckoutService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly configService: ConfigService,
  ) {}

  buildCheckoutExpiresAt() {
    return buildPaymentCheckoutExpiresAt(this.configService);
  }

  getCheckoutJwtExpiresIn() {
    return paymentCheckoutJwtExpiresIn(this.configService);
  }

  async createInitiatedCheckout(input: {
    gatewayOrderId: string;
    context: PaymentCheckoutContext;
    amount: string;
    mobileNo: string;
    payload: Record<string, unknown>;
    expiresAt: Date;
  }) {
    const now = new Date();

    const [created] = await this.databaseService.db
      .insert(paymentCheckout)
      .values({
        gatewayOrderId: input.gatewayOrderId,
        context: input.context,
        status: 'initiated',
        amount: input.amount,
        mobileNo: input.mobileNo,
        payload: input.payload,
        expiresAt: input.expiresAt,
        isActive: 1,
        createdOn: now,
        modifiedOn: now,
      })
      .returning();

    return created;
  }

  /** @deprecated Prefer createInitiatedCheckout + markOpenAfterSession */
  async createCheckout(input: {
    gatewayOrderId: string;
    context: PaymentCheckoutContext;
    amount: string;
    mobileNo: string;
    payload: Record<string, unknown>;
    expiresAt: Date;
  }) {
    const now = new Date();

    const [created] = await this.databaseService.db
      .insert(paymentCheckout)
      .values({
        gatewayOrderId: input.gatewayOrderId,
        context: input.context,
        status: 'open',
        amount: input.amount,
        mobileNo: input.mobileNo,
        payload: input.payload,
        expiresAt: input.expiresAt,
        isActive: 1,
        createdOn: now,
        modifiedOn: now,
      })
      .returning();

    return created;
  }

  async markOpenAfterSession(
    gatewayOrderId: string,
    gatewaySession: Record<string, unknown>,
  ) {
    const now = new Date();

    const [updated] = await this.databaseService.db
      .update(paymentCheckout)
      .set({
        status: 'open',
        gatewaySessionJson: gatewaySession,
        modifiedOn: now,
      })
      .where(
        and(
          eq(paymentCheckout.gatewayOrderId, gatewayOrderId),
          or(
            eq(paymentCheckout.status, 'initiated'),
            eq(paymentCheckout.status, 'open'),
          )!,
          eq(paymentCheckout.isDeleted, 0),
        ),
      )
      .returning();

    return updated ?? null;
  }

  async markFailed(gatewayOrderId: string, failureReason: string) {
    const now = new Date();

    await this.databaseService.db
      .update(paymentCheckout)
      .set({
        status: 'failed',
        failureReason,
        modifiedOn: now,
      })
      .where(
        and(
          eq(paymentCheckout.gatewayOrderId, gatewayOrderId),
          eq(paymentCheckout.isDeleted, 0),
        ),
      );
  }

  async recordGatewayStatus(
    gatewayOrderId: string,
    orderPayload: Record<string, unknown>,
  ) {
    const now = new Date();

    await this.databaseService.db
      .update(paymentCheckout)
      .set({
        gatewayLastStatusJson: orderPayload,
        modifiedOn: now,
      })
      .where(
        and(
          eq(paymentCheckout.gatewayOrderId, gatewayOrderId),
          eq(paymentCheckout.isDeleted, 0),
        ),
      );
  }

  async recordWebhookPayload(
    gatewayOrderId: string,
    payload: Record<string, unknown>,
  ) {
    const now = new Date();

    await this.databaseService.db
      .update(paymentCheckout)
      .set({
        webhookLastPayloadJson: payload,
        modifiedOn: now,
      })
      .where(
        and(
          eq(paymentCheckout.gatewayOrderId, gatewayOrderId),
          eq(paymentCheckout.isDeleted, 0),
        ),
      );
  }

  async findActiveDuplicateCheckout(input: {
    context: PaymentCheckoutContext;
    mobileNo: string;
    aadharNo: string;
    sportsId: number;
    bookingDate?: string;
  }) {
    const now = new Date();
    const conditions = [
      eq(paymentCheckout.context, input.context),
      eq(paymentCheckout.mobileNo, input.mobileNo),
      eq(paymentCheckout.isDeleted, 0),
      or(
        eq(paymentCheckout.status, 'open'),
        eq(paymentCheckout.status, 'initiated'),
      )!,
      gt(paymentCheckout.expiresAt, now),
      sql`${paymentCheckout.payload}->>'aadharNo' = ${input.aadharNo}`,
      sql`(${paymentCheckout.payload}->>'sportsId')::int = ${input.sportsId}`,
    ];

    if (input.bookingDate) {
      conditions.push(
        sql`${paymentCheckout.payload}->>'bookingDate' = ${input.bookingDate}`,
      );
    }

    const [record] = await this.databaseService.db
      .select()
      .from(paymentCheckout)
      .where(and(...conditions))
      .limit(1);

    return record ?? null;
  }

  async findByGatewayOrderId(gatewayOrderId: string) {
    const [record] = await this.databaseService.db
      .select()
      .from(paymentCheckout)
      .where(
        and(
          eq(paymentCheckout.gatewayOrderId, gatewayOrderId),
          eq(paymentCheckout.isDeleted, 0),
        ),
      )
      .limit(1);

    return record ?? null;
  }

  async findActiveBookingCheckout(existingBookingId: number) {
    const now = new Date();

    const [record] = await this.databaseService.db
      .select()
      .from(paymentCheckout)
      .where(
        and(
          eq(paymentCheckout.context, 'booking'),
          eq(paymentCheckout.isDeleted, 0),
          or(
            eq(paymentCheckout.status, 'open'),
            eq(paymentCheckout.status, 'initiated'),
          )!,
          gt(paymentCheckout.expiresAt, now),
          sql`(${paymentCheckout.payload}->>'existingBookingId')::int = ${existingBookingId}`,
        ),
      )
      .limit(1);

    return record ?? null;
  }

  private throwCheckoutInProgress(
    duplicate: typeof paymentCheckout.$inferSelect,
    message: string,
  ) {
    throw new ConflictException({
      message,
      code: PAYMENT_CHECKOUT_IN_PROGRESS_CODE,
      gatewayOrderId: duplicate.gatewayOrderId,
      expiresAt: duplicate.expiresAt.toISOString(),
    });
  }

  async assertNoActiveDuplicate(input: {
    context: PaymentCheckoutContext;
    mobileNo: string;
    aadharNo: string;
    sportsId: number;
    bookingDate?: string;
  }) {
    const duplicate = await this.findActiveDuplicateCheckout(input);

    if (duplicate) {
      this.throwCheckoutInProgress(
        duplicate,
        'A payment is already in progress for this enrollment. Please try again after the timer below, or complete payment on the bank page you already opened.',
      );
    }
  }

  async assertNoActiveBookingCheckout(existingBookingId: number) {
    const duplicate = await this.findActiveBookingCheckout(existingBookingId);

    if (duplicate) {
      this.throwCheckoutInProgress(
        duplicate,
        'A payment is already in progress for this slot booking. Please try again after the timer below, or complete payment on the bank page you already opened.',
      );
    }
  }

  private resolvePayloadString(
    payload: unknown,
    key: string,
  ): string | null {
    if (!payload || typeof payload !== 'object') {
      return null;
    }

    const value = (payload as Record<string, unknown>)[key];
    if (typeof value !== 'string') {
      return null;
    }

    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  private gatewayPayloadIndicatesPaid(gatewayLastStatusJson: unknown): boolean {
    if (!gatewayLastStatusJson || typeof gatewayLastStatusJson !== 'object') {
      return false;
    }

    const record = gatewayLastStatusJson as Record<string, unknown>;
    const status =
      typeof record.status === 'string'
        ? record.status
        : typeof record.order_status === 'string'
          ? record.order_status
          : null;

    return mapHdfcOrderStatusToPaymentStatus(status) === 'Paid';
  }

  async listCheckoutsNeedingFulfillmentRecovery(): Promise<
    PaymentFulfillmentRecoveryRow[]
  > {
    const candidates = await this.databaseService.db
      .select()
      .from(paymentCheckout)
      .where(
        and(
          eq(paymentCheckout.isDeleted, 0),
          isNull(paymentCheckout.fulfillmentReferenceId),
          sql`${paymentCheckout.gatewayLastStatusJson} is not null`,
        ),
      )
      .orderBy(desc(paymentCheckout.createdOn));

    const rows: PaymentFulfillmentRecoveryRow[] = [];

    for (const checkout of candidates) {
      if (checkout.status === 'completed') {
        continue;
      }

      if (!this.gatewayPayloadIndicatesPaid(checkout.gatewayLastStatusJson)) {
        continue;
      }

      const gatewayStatusRaw =
        checkout.gatewayLastStatusJson &&
        typeof checkout.gatewayLastStatusJson === 'object'
          ? (checkout.gatewayLastStatusJson as Record<string, unknown>).status
          : null;

      rows.push({
        checkoutId: checkout.checkoutId,
        gatewayOrderId: checkout.gatewayOrderId,
        context: checkout.context as PaymentCheckoutContext,
        mobileNo: checkout.mobileNo,
        aadharNo: this.resolvePayloadString(checkout.payload, 'aadharNo'),
        studentName: this.resolvePayloadString(checkout.payload, 'name'),
        amount: String(checkout.amount),
        gatewayStatus:
          typeof gatewayStatusRaw === 'string'
            ? normalizeHdfcOrderStatus(gatewayStatusRaw)
            : null,
        checkoutStatus: checkout.status,
        createdOn: checkout.createdOn,
      });
    }

    return rows;
  }

  assertCheckoutOpen(
    record: typeof paymentCheckout.$inferSelect,
    expectedContext?: PaymentCheckoutContext,
    options?: { allowExpiredAfterPayment?: boolean },
  ) {
    const now = new Date();

    if (expectedContext && record.context !== expectedContext) {
      throw new BadRequestException('Payment checkout context mismatch');
    }

    if (record.status === 'completed') {
      return { alreadyCompleted: true as const };
    }

    if (record.status !== 'open') {
      throw new BadRequestException(
        `Payment checkout is not available (status: ${record.status})`,
      );
    }

    if (
      !options?.allowExpiredAfterPayment &&
      record.expiresAt.getTime() < now.getTime()
    ) {
      throw new BadRequestException('Payment checkout session has expired');
    }

    return { alreadyCompleted: false as const };
  }

  async markCompleted(
    gatewayOrderId: string,
    fulfillmentReferenceId: number,
  ) {
    const now = new Date();

    const [updated] = await this.databaseService.db
      .update(paymentCheckout)
      .set({
        status: 'completed',
        fulfillmentReferenceId,
        modifiedOn: now,
      })
      .where(
        and(
          eq(paymentCheckout.gatewayOrderId, gatewayOrderId),
          eq(paymentCheckout.status, 'open'),
          eq(paymentCheckout.isDeleted, 0),
        ),
      )
      .returning();

    if (!updated) {
      const existing = await this.findByGatewayOrderId(gatewayOrderId);

      if (existing?.status === 'completed') {
        return existing;
      }

      throw new NotFoundException('Open payment checkout not found');
    }

    return updated;
  }

  async markCompletedIfOpen(
    gatewayOrderId: string,
    fulfillmentReferenceId: number,
  ) {
    try {
      return await this.markCompleted(gatewayOrderId, fulfillmentReferenceId);
    } catch (error) {
      if (error instanceof NotFoundException) {
        return this.findByGatewayOrderId(gatewayOrderId);
      }

      throw error;
    }
  }

  assertAmountMatches(
    record: typeof paymentCheckout.$inferSelect,
    expectedAmount: string,
  ) {
    const checkoutAmount = Number(record.amount).toFixed(2);
    const expected = Number(expectedAmount).toFixed(2);

    if (checkoutAmount !== expected) {
      throw new BadRequestException(
        'Checkout amount does not match the recorded payment',
      );
    }
  }

  async withCheckoutOrderLock<T>(
    gatewayOrderId: string,
    work: () => Promise<T>,
  ): Promise<T> {
    return this.databaseService.db.transaction(async (tx) => {
      await tx
        .select({ checkoutId: paymentCheckout.checkoutId })
        .from(paymentCheckout)
        .where(
          and(
            eq(paymentCheckout.gatewayOrderId, gatewayOrderId),
            eq(paymentCheckout.isDeleted, 0),
          ),
        )
        .for('update')
        .limit(1);

      return work();
    });
  }

  async findStaleOpenCheckouts(olderThan: Date) {
    return this.databaseService.db
      .select()
      .from(paymentCheckout)
      .where(
        and(
          or(
            eq(paymentCheckout.status, 'open'),
            eq(paymentCheckout.status, 'initiated'),
          )!,
          eq(paymentCheckout.isDeleted, 0),
          lt(paymentCheckout.createdOn, olderThan),
        ),
      );
  }
}