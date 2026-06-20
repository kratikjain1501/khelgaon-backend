import { integer, pgTable, serial } from 'drizzle-orm/pg-core';
import { defaultColumns } from './default-columns';
import { role } from './role.schema';
import { sports } from './sports.schema';
import { user } from './user.schema';

export const userRole = pgTable('user_role', {
  userRoleId: serial('user_role_id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => user.userId),
  roleId: integer('role_id')
    .notNull()
    .references(() => role.roleId),
  /** Set only for Coach role. Student sport is stored on enrollment, not here. */
  sportsId: integer('sports_id').references(() => sports.sportsId),
  ...defaultColumns,
});
