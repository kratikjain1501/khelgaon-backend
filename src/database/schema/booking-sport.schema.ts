import { pgTable, serial, text } from 'drizzle-orm/pg-core';
import { defaultColumns } from './default-columns';

export const bookingSport = pgTable('booking_sport', {
  sportsId: serial('sports_id').primaryKey(),
  sportsName: text('sports_name').notNull(),
  ...defaultColumns,
});
