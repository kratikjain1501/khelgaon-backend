import { and, count, eq, gte, inArray, ne } from 'drizzle-orm';
import type { Database } from '../../database/database.service';
import { enrollment } from '../../database/schema';

export function formatEnrollmentCapacityDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

/** Paid or pending enrollments with valid coverage occupy a seat in the slot. */
export function slotHasEnrollmentCapacity(
  occupiedCount: number,
  sportCapacity: number,
) {
  return occupiedCount < sportCapacity;
}

export async function countOccupyingEnrollmentsBySlot(
  db: Database,
  slotIds: readonly number[],
  options?: { excludeEnrollmentId?: number },
): Promise<Map<number, number>> {
  const result = new Map<number, number>();

  if (slotIds.length === 0) {
    return result;
  }

  const today = formatEnrollmentCapacityDate(new Date());
  const conditions = [
    inArray(enrollment.slotId, [...slotIds]),
    eq(enrollment.isDeleted, 0),
    eq(enrollment.isActive, 1),
    inArray(enrollment.transactionStatus, ['Paid', 'Pending']),
    gte(enrollment.endDate, today),
  ];

  if (options?.excludeEnrollmentId !== undefined) {
    conditions.push(ne(enrollment.enrollmentId, options.excludeEnrollmentId));
  }

  const rows = await db
    .select({
      slotId: enrollment.slotId,
      total: count(),
    })
    .from(enrollment)
    .where(and(...conditions))
    .groupBy(enrollment.slotId);

  for (const row of rows) {
    result.set(row.slotId, Number(row.total));
  }

  for (const slotId of slotIds) {
    if (!result.has(slotId)) {
      result.set(slotId, 0);
    }
  }

  return result;
}

/** Active enrollment rows in a slot (admin activate — includes expired end dates). */
export async function countActivePaidEnrollmentSeatsBySlot(
  db: Database,
  slotIds: readonly number[],
  options?: { excludeEnrollmentId?: number },
): Promise<Map<number, number>> {
  const result = new Map<number, number>();

  if (slotIds.length === 0) {
    return result;
  }

  const conditions = [
    inArray(enrollment.slotId, [...slotIds]),
    eq(enrollment.isDeleted, 0),
    eq(enrollment.isActive, 1),
  ];

  if (options?.excludeEnrollmentId !== undefined) {
    conditions.push(ne(enrollment.enrollmentId, options.excludeEnrollmentId));
  }

  const rows = await db
    .select({
      slotId: enrollment.slotId,
      total: count(),
    })
    .from(enrollment)
    .where(and(...conditions))
    .groupBy(enrollment.slotId);

  for (const row of rows) {
    result.set(row.slotId, Number(row.total));
  }

  for (const slotId of slotIds) {
    if (!result.has(slotId)) {
      result.set(slotId, 0);
    }
  }

  return result;
}