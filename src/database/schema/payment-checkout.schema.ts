import {
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import { defaultColumns } from './default-columns';

export const paymentCheckout = pgTable('payment_checkout', {
  checkoutId: serial('checkout_id').primaryKey(),
  gatewayOrderId: text('gateway_order_id').notNull(),
  context: text('context').notNull(),
  status: text('status').notNull().default('open'),
  amount: numeric('amount', { precision: 10, scale: 2 }).notNull(),
  mobileNo: text('mobile_no').notNull(),
  payload: jsonb('payload').notNull(),
  fulfillmentReferenceId: integer('fulfillment_reference_id'),
  gatewaySessionJson: jsonb('gateway_session_json'),
  gatewayLastStatusJson: jsonb('gateway_last_status_json'),
  webhookLastPayloadJson: jsonb('webhook_last_payload_json'),
  failureReason: text('failure_reason'),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  ...defaultColumns,
});