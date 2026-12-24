import { date, integer, pgTable, serial, text, uniqueIndex } from 'drizzle-orm/pg-core';
import { defaultColumns } from './default-columns';
import { user } from './user.schema';

export const familyMember = pgTable(
  'family_member',
  {
    familyMemberId: serial('family_member_id').primaryKey(),
    memberUserId: integer('member_user_id')
      .notNull()
      .references(() => user.userId),
    aadharNo: text('aadhar_no').notNull(),
    mobileNo: text('mobile_no').notNull(),
    name: text('name').notNull(),
    fatherName: text('father_name'),
    relationshipLabel: text('relationship_label'),
    address: text('address').notNull(),
    pincode: text('pincode'),
    bloodGroup: text('blood_group'),
    dateOfBirth: date('date_of_birth'),
    emergencyNumber: text('emergency_number'),
    photoUrl: text('photo_url'),
    /** Set when this person is enrolled and a student user is created. */
    enrolledUserId: integer('enrolled_user_id').references(() => user.userId),
    ...defaultColumns,
  },
  (table) => [
    uniqueIndex('family_member_member_aadhar_active').on(
      table.memberUserId,
      table.aadharNo,
    ),
  ],
);