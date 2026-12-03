import { jsonb, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const paymentWebhookEvent = pgTable('payment_webhook_events', {
  webhookEventId: serial('webhook_event_id').primaryKey(),
  eventId: text('event_id').notNull(),
  eventName: text('event_name').notNull(),
  gatewayOrderId: text('gateway_order_id'),
  rawPayload: jsonb('raw_payload').notNull(),
  receivedAt: timestamp('received_at', { withTimezone: true }).notNull(),
  processedAt: timestamp('processed_at', { withTimezone: true }),
  processingStatus: text('processing_status').notNull(),
  error: text('error'),
  gatewayDateCreated: timestamp('gateway_date_created', { withTimezone: true }),
});