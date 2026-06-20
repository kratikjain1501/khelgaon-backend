import { integer, pgTable, serial, timestamp } from 'drizzle-orm/pg-core';
import { bookingSport } from './booking-sport.schema';
import { bookings } from './bookings.schema';
import { user } from './user.schema';
import { workflowAction } from './workflow-action.schema';

export const workflow = pgTable('workflow', {
  id: serial('id').primaryKey(),
  bookingId: integer('booking_id')
    .notNull()
    .references(() => bookings.bookingId),
  status: integer('status')
    .notNull()
    .references(() => workflowAction.id, { onDelete: 'restrict' }),
  userId: integer('user_id')
    .notNull()
    .references(() => user.userId),
  sportsId: integer('sports_id')
    .notNull()
    .references(() => bookingSport.sportsId),
  createdOn: timestamp('created_on', { withTimezone: true }),
});
