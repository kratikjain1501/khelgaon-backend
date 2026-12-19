import 'dotenv/config';
import { and, eq, inArray, or, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { enrollment, user } from '../src/database/schema';

/** UAT: force expiry for renewal testing */
const MOBILE = process.env.UAT_MOBILE ?? '8302207268';
const END_DATE = process.env.UAT_END_DATE ?? '2026-12-17';

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not set');
  }

  const pool = new Pool({ connectionString });
  const db = drizzle(pool);

  const linkedUsers = await db
    .select({ userId: user.userId })
    .from(user)
    .where(
      and(eq(user.mobileNo, MOBILE), eq(user.isDeleted, 0)),
    );

  const userIds = linkedUsers.map((row) => row.userId);

  const whereClause =
    userIds.length > 0
      ? and(
          eq(enrollment.isDeleted, 0),
          or(
            eq(enrollment.mobileNo, MOBILE),
            inArray(enrollment.userId, userIds),
          ),
        )
      : and(eq(enrollment.isDeleted, 0), eq(enrollment.mobileNo, MOBILE));

  const before = await db
    .select({
      enrollmentId: enrollment.enrollmentId,
      studentName: enrollment.studentName,
      mobileNo: enrollment.mobileNo,
      sportsId: enrollment.sportsId,
      endDate: enrollment.endDate,
      isActive: enrollment.isActive,
      transactionStatus: enrollment.transactionStatus,
    })
    .from(enrollment)
    .where(whereClause);

  if (before.length === 0) {
    console.log(`No active enrollments found for mobile ${MOBILE}`);
    await pool.end();
    return;
  }

  console.log('Before:');
  console.table(before);

  const updated = await db
    .update(enrollment)
    .set({
      endDate: END_DATE,
      modifiedOn: sql`NOW()`,
    })
    .where(whereClause)
    .returning({
      enrollmentId: enrollment.enrollmentId,
      endDate: enrollment.endDate,
    });

  console.log(`\nUpdated ${updated.length} enrollment(s) → end_date = ${END_DATE}`);
  console.table(updated);

  await pool.end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});