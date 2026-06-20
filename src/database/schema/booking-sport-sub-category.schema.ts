import { integer, pgTable, serial, text } from 'drizzle-orm/pg-core';
import { defaultColumns } from './default-columns';
import { bookingSport } from './booking-sport.schema';

export const bookingSportSubCategory = pgTable('booking_sport_sub_category', {
  categoryId: serial('category_id').primaryKey(),
  categoryName: text('category_name').notNull(),
  sportsId: integer('sports_id')
    .notNull()
    .references(() => bookingSport.sportsId),
  ...defaultColumns,
});
