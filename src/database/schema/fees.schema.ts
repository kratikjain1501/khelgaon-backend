import { integer, numeric, pgTable, serial } from 'drizzle-orm/pg-core';
import { defaultColumns } from './default-columns';
import { feePeriod } from './fee-period.schema';
import { sports } from './sports.schema';
import { sportsSubCategory } from './sports-sub-category.schema';

export const fees = pgTable('fees', {
  feeId: serial('fee_id').primaryKey(),
  periodId: integer('period_id')
    .notNull()
    .references(() => feePeriod.periodId),
  sportsId: integer('sports_id')
    .notNull()
    .references(() => sports.sportsId),
  categoryId: integer('category_id').references(() => sportsSubCategory.categoryId),
  amount: numeric('amount', { precision: 10, scale: 2 }).notNull(),
  ...defaultColumns,
});
