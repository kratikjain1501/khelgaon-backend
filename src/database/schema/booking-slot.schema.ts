import { integer, numeric, pgTable, serial, text, time } from 'drizzle-orm/pg-core';
import { defaultColumns } from './default-columns';
import { bookingSport } from './booking-sport.schema';
import { bookingSportSubCategory } from './booking-sport-sub-category.schema';

export const bookingSlot = pgTable('booking_slots', {
  slotId: serial('slot_id').primaryKey(),
  sportsId: integer('sports_id')
    .notNull()
    .references(() => bookingSport.sportsId),
  description: text('description').notNull(),
  startTime: time('start_time').notNull(),
  endTime: time('end_time').notNull(),
  categoryId: integer('category_id').references(
    () => bookingSportSubCategory.categoryId,
  ),
  amount: numeric('amount', { precision: 10, scale: 2 }).notNull().default('0'),
  ...defaultColumns,
});
