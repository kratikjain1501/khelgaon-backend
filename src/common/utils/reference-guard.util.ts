import { ConflictException } from '@nestjs/common';
import { eq, sql } from 'drizzle-orm';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';
import type { Database } from '../../database/database.service';

export type ReferenceCheck = {
  table: PgTable;
  column: PgColumn;
  value: number | string;
  label: string;
};

/**
 * Fast existence check (LIMIT 1) — stops at first matching row per table.
 * Runs all checks in parallel for minimum latency.
 */
export async function assertNoReferences(
  db: Database,
  checks: ReferenceCheck[],
  message: string,
): Promise<void> {
  if (checks.length === 0) {
    return;
  }

  const results = await Promise.all(
    checks.map(async (check) => {
      const [row] = await db
        .select({ found: sql<number>`1` })
        .from(check.table)
        .where(eq(check.column, check.value))
        .limit(1);

      return row ? check.label : null;
    }),
  );

  const linkedTables = results.filter((label): label is string => label !== null);

  if (linkedTables.length > 0) {
    throw new ConflictException(
      `${message} Linked records found in: ${linkedTables.join(', ')}.`,
    );
  }
}
