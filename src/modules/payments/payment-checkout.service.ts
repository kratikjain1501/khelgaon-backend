import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq, gt, lt, or, sql } from 'drizzle-orm';
import { DatabaseService } from '../../database/database.service';
import { paymentCheckout } from '../../database/schema';

export type PaymentCheckoutContext = 'enrollment' | 'booking';

export type PaymentCheckoutStatus =
  | 'initiated'
  | 'open'
  | 'completed'
  | 'expired'
  | 'cancelled'
  | 'failed';

@Injectable()
export class PaymentCheckoutService {
  constructor(private readonly databaseService: DatabaseService) {}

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

  async assertNoActiveDuplicate(input: {
    context: PaymentCheckoutContext;
    mobileNo: string;
    aadharNo: string;
    sportsId: number;
    bookingDate?: string;
  }) {
    const duplicate = await this.findActiveDuplicateCheckout(input);

    if (duplicate) {
      throw new ConflictException(
        `A payment is already in progress (order ${duplicate.gatewayOrderId}). Complete or wait for it to expire before starting again.`,
      );
    }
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