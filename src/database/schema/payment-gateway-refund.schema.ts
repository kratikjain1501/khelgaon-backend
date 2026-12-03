import {
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const paymentGatewayRefund = pgTable('payment_gateway_refund', {
  refundRecordId: serial('refund_record_id').primaryKey(),
  gatewayOrderId: text('gateway_order_id').notNull(),
  uniqueRequestId: text('unique_request_id').notNull(),
  amount: numeric('amount', { precision: 10, scale: 2 }),
  status: text('status').notNull(),
  gatewayRef: text('gateway_ref'),
  errorMessage: text('error_message'),
  eventId: text('event_id'),
  payload: jsonb('payload'),
  isActive: integer('is_active').notNull().default(1),
  isDeleted: integer('is_deleted').notNull().default(0),
  createdOn: timestamp('created_on', { withTimezone: true }),
  modifiedOn: timestamp('modified_on', { withTimezone: true }),
});