import { integer, pgTable, serial, text } from 'drizzle-orm/pg-core';
import { defaultColumns } from './default-columns';
import { sports } from './sports.schema';

export const sportsSubCategory = pgTable('sports_sub_category', {
  categoryId: serial('category_id').primaryKey(),
  categoryName: text('category_name').notNull(),
  sportsId: integer('sports_id')
    .notNull()
    .references(() => sports.sportsId),
  ...defaultColumns,
});
