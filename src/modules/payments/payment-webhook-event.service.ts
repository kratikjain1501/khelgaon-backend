import { Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DatabaseService } from '../../database/database.service';
import {
  paymentGatewayRefund,
  paymentWebhookEvent,
} from '../../database/schema';

export type WebhookProcessingStatus =
  | 'received'
  | 'processed'
  | 'failed'
  | 'skipped_duplicate'
  | 'ignored'
  | 'no_local_payment';

@Injectable()
export class PaymentWebhookEventService {
  constructor(private readonly databaseService: DatabaseService) {}

  async findByEventId(eventId: string) {
    const [row] = await this.databaseService.db
      .select()
      .from(paymentWebhookEvent)
      .where(eq(paymentWebhookEvent.eventId, eventId))
      .limit(1);

    return row ?? null;
  }

  async insertReceivedEvent(input: {
    eventId: string;
    eventName: string;
    gatewayOrderId: string | null;
    rawPayload: Record<string, unknown>;
    gatewayDateCreated: string | null;
  }) {
    const now = new Date();

    const existing = await this.findByEventId(input.eventId);

    if (existing) {
      return { created: existing, duplicate: true as const };
    }

    const [created] = await this.databaseService.db
      .insert(paymentWebhookEvent)
      .values({
        eventId: input.eventId,
        eventName: input.eventName,
        gatewayOrderId: input.gatewayOrderId,
        rawPayload: input.rawPayload,
        receivedAt: now,
        processingStatus: 'received',
        gatewayDateCreated: input.gatewayDateCreated
          ? new Date(input.gatewayDateCreated)
          : null,
      })
      .returning();

    return { created, duplicate: false as const };
  }

  async markProcessed(
    webhookEventId: number,
    status: WebhookProcessingStatus,
    error?: string,
  ) {
    const now = new Date();

    await this.databaseService.db
      .update(paymentWebhookEvent)
      .set({
        processingStatus: status,
        processedAt: now,
        error: error ?? null,
      })
      .where(eq(paymentWebhookEvent.webhookEventId, webhookEventId));
  }

  async upsertRefundRecord(input: {
    gatewayOrderId: string;
    uniqueRequestId: string;
    amount: string | null;
    status: string;
    gatewayRef?: string | null;
    errorMessage?: string | null;
    eventId?: string | null;
    payload?: Record<string, unknown>;
  }) {
    const now = new Date();

    const [existing] = await this.databaseService.db
      .select()
      .from(paymentGatewayRefund)
      .where(
        and(
          eq(paymentGatewayRefund.uniqueRequestId, input.uniqueRequestId),
          eq(paymentGatewayRefund.isDeleted, 0),
        ),
      )
      .limit(1);

    if (existing) {
      const [updated] = await this.databaseService.db
        .update(paymentGatewayRefund)
        .set({
          status: input.status,
          amount: input.amount,
          gatewayRef: input.gatewayRef ?? null,
          errorMessage: input.errorMessage ?? null,
          eventId: input.eventId ?? null,
          payload: input.payload ?? null,
          modifiedOn: now,
        })
        .where(eq(paymentGatewayRefund.refundRecordId, existing.refundRecordId))
        .returning();

      return updated;
    }

    const [created] = await this.databaseService.db
      .insert(paymentGatewayRefund)
      .values({
        gatewayOrderId: input.gatewayOrderId,
        uniqueRequestId: input.uniqueRequestId,
        amount: input.amount,
        status: input.status,
        gatewayRef: input.gatewayRef ?? null,
        errorMessage: input.errorMessage ?? null,
        eventId: input.eventId ?? null,
        payload: input.payload ?? null,
        isActive: 1,
        isDeleted: 0,
        createdOn: now,
        modifiedOn: now,
      })
      .returning();

    return created;
  }

  async findFailedEvents(limit = 50) {
    return this.databaseService.db
      .select()
      .from(paymentWebhookEvent)
      .where(eq(paymentWebhookEvent.processingStatus, 'failed'))
      .limit(limit);
  }
}