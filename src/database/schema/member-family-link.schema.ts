import { integer, pgTable, serial, text, uniqueIndex } from 'drizzle-orm/pg-core';
import { defaultColumns } from './default-columns';
import { user } from './user.schema';

export const memberFamilyLink = pgTable(
  'member_family_link',
  {
    linkId: serial('link_id').primaryKey(),
    memberUserId: integer('member_user_id')
      .notNull()
      .references(() => user.userId),
    familyUserId: integer('family_user_id')
      .notNull()
      .references(() => user.userId),
    relationshipLabel: text('relationship_label'),
    ...defaultColumns,
  },
  (table) => [
    uniqueIndex('member_family_link_unique_active').on(
      table.memberUserId,
      table.familyUserId,
    ),
  ],
);