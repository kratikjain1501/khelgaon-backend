import { date, integer, numeric, pgTable, serial, text } from 'drizzle-orm/pg-core';
import { defaultColumns } from './default-columns';
import { feePeriod } from './fee-period.schema';
import { paymentTransaction } from './payment-transaction.schema';
import { slot } from './slot.schema';
import { sports } from './sports.schema';
import { sportsSubCategory } from './sports-sub-category.schema';
import { user } from './user.schema';

export const enrollment = pgTable('enrollment', {
  enrollmentId: serial('enrollment_id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => user.userId),
  mobileNo: text('mobile_no').notNull(),
  studentName: text('student_name').notNull(),
  slotId: integer('slot_id')
    .notNull()
    .references(() => slot.slotId),
  periodId: integer('period_id')
    .notNull()
    .references(() => feePeriod.periodId),
  sportsId: integer('sports_id')
    .notNull()
    .references(() => sports.sportsId),
  categoryId: integer('category_id').references(() => sportsSubCategory.categoryId),
  transactionId: integer('transaction_id').references(
    () => paymentTransaction.transactionId,
  ),
  transactionStatus: text('transaction_status'),
  remarks: text('remarks'),
  registrationFee: numeric('registration_fee', { precision: 10, scale: 2 }),
  enrollmentFee: numeric('enrollment_fee', { precision: 10, scale: 2 }),
  totalFee: numeric('total_fee', { precision: 10, scale: 2 }),
  registrationDate: date('registration_date').notNull(),
  startDate: date('start_date').notNull(),
  endDate: date('end_date').notNull(),
  /** Next renewal starts on payment date when 1 (after coach/admin re-activate). */
  renewalAnchorPaymentDate: integer('renewal_anchor_payment_date')
    .default(0)
    .notNull(),
  ...defaultColumns,
});
