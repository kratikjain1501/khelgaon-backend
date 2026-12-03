import 'dotenv/config';
import { desc, eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { enrollment, paymentTransaction, user } from '../src/database/schema';

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not set');
  }

  const pool = new Pool({ connectionString });
  const db = drizzle(pool);

  const recentEnrollments = await db
    .select({
      enrollmentId: enrollment.enrollmentId,
      studentName: enrollment.studentName,
      mobileNo: enrollment.mobileNo,
      sportsId: enrollment.sportsId,
      totalFee: enrollment.totalFee,
      transactionId: enrollment.transactionId,
      transactionStatus: enrollment.transactionStatus,
      createdOn: enrollment.createdOn,
    })
    .from(enrollment)
    .where(eq(enrollment.isDeleted, 0))
    .orderBy(desc(enrollment.enrollmentId))
    .limit(10);

  const recentPayments = await db
    .select({
      transactionId: paymentTransaction.transactionId,
      status: paymentTransaction.status,
      amount: paymentTransaction.amount,
      gatewayOrderId: paymentTransaction.gatewayOrderId,
      userId: paymentTransaction.userId,
      transDate: paymentTransaction.transDate,
      createdOn: paymentTransaction.createdOn,
    })
    .from(paymentTransaction)
    .where(eq(paymentTransaction.isDeleted, 0))
    .orderBy(desc(paymentTransaction.transactionId))
    .limit(10);

  const counts = await db.execute(sql`
    SELECT
      (SELECT COUNT(*)::int FROM enrollment WHERE is_deleted = 0) AS enrollments,
      (SELECT COUNT(*)::int FROM payment_transaction WHERE is_deleted = 0) AS payments,
      (SELECT COUNT(*)::int FROM enrollment WHERE transaction_status = 'Paid' AND is_deleted = 0) AS enrollments_paid,
      (SELECT COUNT(*)::int FROM payment_transaction WHERE status = 'Paid' AND is_deleted = 0) AS payments_paid
  `);

  console.log('=== Summary ===');
  console.log(JSON.stringify(counts.rows[0], null, 2));
  console.log('\n=== Latest enrollments (up to 10) ===');
  console.log(JSON.stringify(recentEnrollments, null, 2));
  console.log('\n=== Latest payment_transaction (up to 10) ===');
  console.log(JSON.stringify(recentPayments, null, 2));

  const unpaidWithEnrollment = await db.execute(sql`
    SELECT e.enrollment_id, e.transaction_status, p.status AS payment_status
    FROM enrollment e
    LEFT JOIN payment_transaction p ON p.transaction_id = e.transaction_id
    WHERE e.is_deleted = 0
    ORDER BY e.enrollment_id DESC
    LIMIT 10
  `);

  console.log('\n=== Enrollment ↔ payment join (latest 10) ===');
  console.log(JSON.stringify(unpaidWithEnrollment.rows, null, 2));

  const latestEnrollmentDetail = await db.execute(sql`
    SELECT
      e.enrollment_id,
      e.student_name,
      e.mobile_no,
      e.transaction_status,
      e.total_fee,
      e.sports_id,
      e.created_on AS enrollment_created,
      u.user_id,
      u.name AS user_name,
      u.aadhar_no,
      p.transaction_id,
      p.status AS payment_status,
      p.gateway_order_id,
      p.amount AS payment_amount,
      (SELECT COUNT(*)::int FROM user_role ur
        WHERE ur.user_id = e.user_id AND ur.is_deleted = 0) AS user_role_count,
      (SELECT role_name FROM role r
        JOIN user_role ur ON ur.role_id = r.role_id
        WHERE ur.user_id = e.user_id AND ur.is_deleted = 0
        LIMIT 1) AS primary_role,
      EXISTS (
        SELECT 1 FROM user_detail ud WHERE ud.user_id = e.user_id
      ) AS has_user_detail
    FROM enrollment e
    JOIN "user" u ON u.user_id = e.user_id
    LEFT JOIN payment_transaction p ON p.transaction_id = e.transaction_id
    WHERE e.is_deleted = 0
    ORDER BY e.enrollment_id DESC
    LIMIT 5
  `);

  console.log('\n=== Latest enrollment — full chain (user + payment + roles) ===');
  console.log(JSON.stringify(latestEnrollmentDetail.rows, null, 2));

  const paidTxWithoutEnrollment = await db.execute(sql`
    SELECT p.transaction_id, p.gateway_order_id, p.amount, p.status, p.created_on
    FROM payment_transaction p
    WHERE p.is_deleted = 0 AND p.status = 'Paid'
      AND p.gateway_order_id IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM enrollment e
        WHERE e.transaction_id = p.transaction_id AND e.is_deleted = 0
      )
    ORDER BY p.transaction_id DESC
    LIMIT 10
  `);

  console.log('\n=== Paid gateway payments WITHOUT linked enrollment (should be empty) ===');
  console.log(JSON.stringify(paidTxWithoutEnrollment.rows, null, 2));

  await pool.end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});