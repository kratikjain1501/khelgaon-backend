import { integer, pgTable, serial, text } from 'drizzle-orm/pg-core';
import { defaultColumns } from './default-columns';
import { sports } from './sports.schema';
import { sportsSubCategory } from './sports-sub-category.schema';

export const slot = pgTable('slot', {
  slotId: serial('slot_id').primaryKey(),
  sportsId: integer('sports_id')
    .notNull()
    .references(() => sports.sportsId),
  description: text('description').notNull(),
  categoryId: integer('category_id').references(() => sportsSubCategory.categoryId),
  ...defaultColumns,
});
