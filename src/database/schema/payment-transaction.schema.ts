import {
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import { defaultColumns } from './default-columns';
import { sports } from './sports.schema';
import { user } from './user.schema';

export const paymentTransaction = pgTable('payment_transaction', {
  transactionId: serial('transaction_id').primaryKey(),
  transDate: timestamp('trans_date', { withTimezone: true }).notNull(),
  userId: integer('user_id')
    .notNull()
    .references(() => user.userId),
  status: text('status').notNull(),
  response: text('response').notNull(),
  gatewayOrderId: text('gateway_order_id'),
  amount: numeric('amount', { precision: 10, scale: 2 }),
  sportsId: integer('sports_id').references(() => sports.sportsId),
  ...defaultColumns,
});
