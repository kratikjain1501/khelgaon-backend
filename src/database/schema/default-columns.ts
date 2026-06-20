import { integer, timestamp } from 'drizzle-orm/pg-core';

export const defaultColumns = {
  isActive: integer('is_active').default(1).notNull(),
  isDeleted: integer('is_deleted').default(0).notNull(),
  deletedBy: integer('deleted_by'),
  deletedOn: timestamp('deleted_on', { withTimezone: true }),
  createdBy: integer('created_by'),
  createdOn: timestamp('created_on', { withTimezone: true }),
  modifiedBy: integer('modified_by'),
  modifiedOn: timestamp('modified_on', { withTimezone: true }),
};
