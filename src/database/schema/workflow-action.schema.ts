import { integer, pgTable, serial, text, uniqueIndex } from 'drizzle-orm/pg-core';

export const workflowAction = pgTable(
  'workflow_action',
  {
    id: serial('id').primaryKey(),
    /** Editable display label shown in admin UI and booking screens. */
    name: text('name').notNull(),
    /** Immutable system key used by booking engine. Null for custom actions. */
    code: text('code'),
    /** 1 = required by booking workflow; cannot be deleted. */
    isSystem: integer('is_system').notNull().default(0),
  },
  (table) => [uniqueIndex('workflow_action_code_unique').on(table.code)],
);
