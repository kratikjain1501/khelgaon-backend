import { integer, numeric, pgTable, serial, text } from 'drizzle-orm/pg-core';
import { defaultColumns } from './default-columns';

export const sports = pgTable('sports', {
  sportsId: serial('sports_id').primaryKey(),
  sportsName: text('sports_name').notNull(),
  capacity: integer('capacity').notNull(),
  registrationFee: numeric('registration_fee', { precision: 10, scale: 2 })
    .notNull()
    .default('0.00'),
  imageUrl: text('image_url'),
  ...defaultColumns,
});
