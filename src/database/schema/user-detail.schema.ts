import { date, integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';
import { user } from './user.schema';

export const userDetail = pgTable('user_detail', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => user.userId)
    .unique(),
  name: text('name').notNull(),
  fatherName: text('father_name').notNull(),
  correspondenceAddress: text('correspondence_address'),
  permanentAddress: text('permanent_address'),
  bloodGroup: text('blood_group'),
  pincode: text('pincode'),
  dateOfBirth: date('date_of_birth'),
  emergencyNumber: text('emergency_number'),
  occupation: text('occupation'),
  photoUrl: text('photo_url'),
  createdOn: timestamp('created_on', { withTimezone: true }),
  modifiedOn: timestamp('modified_on', { withTimezone: true }),
});
