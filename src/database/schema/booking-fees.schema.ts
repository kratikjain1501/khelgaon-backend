import { integer, numeric, pgTable, serial } from 'drizzle-orm/pg-core';
import { defaultColumns } from './default-columns';
import { bookingSport } from './booking-sport.schema';
import { bookingSportSubCategory } from './booking-sport-sub-category.schema';

export const bookingFees = pgTable('booking_fees', {
  feeId: serial('fee_id').primaryKey(),
  sportsId: integer('sports_id')
    .notNull()
    .references(() => bookingSport.sportsId),
  categoryId: integer('category_id').references(
    () => bookingSportSubCategory.categoryId,
  ),
  amount: numeric('amount', { precision: 10, scale: 2 }).notNull(),
  ...defaultColumns,
});
