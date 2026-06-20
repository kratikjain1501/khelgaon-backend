import { integer, pgTable, serial, text } from 'drizzle-orm/pg-core';
import { defaultColumns } from './default-columns';

export const feePeriod = pgTable('fee_period', {
  periodId: serial('period_id').primaryKey(),
  periodName: text('period_name').notNull(),
  months: integer('months').notNull(),
  ...defaultColumns,
});
