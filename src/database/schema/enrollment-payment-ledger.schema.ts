import {
  date,
  integer,
  numeric,
  pgTable,
  serial,
  timestamp,
} from 'drizzle-orm/pg-core';
import { defaultColumns } from './default-columns';
import { enrollment } from './enrollment.schema';
import { paymentTransaction } from './payment-transaction.schema';

export const enrollmentPaymentLedger = pgTable('enrollment_payment_ledger', {
  ledgerId: serial('ledger_id').primaryKey(),
  enrollmentId: integer('enrollment_id')
    .notNull()
    .references(() => enrollment.enrollmentId),
  transactionId: integer('transaction_id').references(
    () => paymentTransaction.transactionId,
  ),
  amount: numeric('amount', { precision: 10, scale: 2 }).notNull(),
  paidAt: timestamp('paid_at', { withTimezone: true }).notNull(),
  coverageStart: date('coverage_start').notNull(),
  coverageEnd: date('coverage_end').notNull(),
  ...defaultColumns,
});