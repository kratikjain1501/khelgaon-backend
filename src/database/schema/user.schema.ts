import { integer, pgTable, serial, text, uniqueIndex } from 'drizzle-orm/pg-core';
import { defaultColumns } from './default-columns';
import { role } from './role.schema';

export const user = pgTable(
  'user',
  {
    userId: serial('user_id').primaryKey(),
    roleId: integer('role_id').references(() => role.roleId),
    username: text('username'),
    passwordHash: text('password_hash'),
    aadharNo: text('aadhar_no').notNull(),
    mobileNo: text('mobile_no').notNull(),
    name: text('name').notNull(),
    fatherName: text('father_name').notNull(),
    feeConcession: integer('fee_concession').notNull(),
    ...defaultColumns,
  },
  (table) => [uniqueIndex('user_username_unique').on(table.username)],
);
