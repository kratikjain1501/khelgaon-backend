import {
  date,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import { bookingSlot } from './booking-slot.schema';
import { bookingSport } from './booking-sport.schema';
import { bookingSportSubCategory } from './booking-sport-sub-category.schema';
import { paymentTransaction } from './payment-transaction.schema';
import { user } from './user.schema';
import { workflowAction } from './workflow-action.schema';

export const bookings = pgTable('bookings', {
  bookingId: serial('booking_id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => user.userId),
  mobileNo: text('mobile_no').notNull(),
  studentName: text('student_name').notNull(),
  slotId: integer('slot_id')
    .notNull()
    .references(() => bookingSlot.slotId),
  sportsId: integer('sports_id')
    .notNull()
    .references(() => bookingSport.sportsId),
  categoryId: integer('category_id').references(
    () => bookingSportSubCategory.categoryId,
  ),
  transactionId: integer('transaction_id').references(
    () => paymentTransaction.transactionId,
  ),
  transactionStatus: text('transaction_status'),
  remarks: text('remarks'),
  totalFee: numeric('total_fee', { precision: 10, scale: 2 }),
  bookingDate: date('booking_date').notNull(),
  status: integer('status')
    .notNull()
    .references(() => workflowAction.id, { onDelete: 'restrict' }),
  rescheduledDate: date('rescheduled_date'),
  rescheduledSlotId: integer('rescheduled_slot_id').references(
    () => bookingSlot.slotId,
  ),
  createdBy: integer('created_by'),
  createdOn: timestamp('created_on', { withTimezone: true }),
  modifiedBy: integer('modified_by'),
  modifiedOn: timestamp('modified_on', { withTimezone: true }),
});
