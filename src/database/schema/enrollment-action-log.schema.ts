import { date, integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';
import { enrollment } from './enrollment.schema';

export const enrollmentActionLog = pgTable('enrollment_action_log', {
  logId: serial('log_id').primaryKey(),
  enrollmentId: integer('enrollment_id')
    .notNull()
    .references(() => enrollment.enrollmentId),
  actionType: text('action_type').notNull(),
  reason: text('reason').notNull(),
  previousEndDate: date('previous_end_date'),
  newEndDate: date('new_end_date'),
  previousIsActive: integer('previous_is_active'),
  newIsActive: integer('new_is_active'),
  performedBy: integer('performed_by'),
  performedOn: timestamp('performed_on', { withTimezone: true }).defaultNow(),
});
