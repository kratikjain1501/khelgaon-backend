import 'dotenv/config';
import { Pool } from 'pg';

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const slotResult = await client.query(`
      UPDATE enrollment AS e
      SET slot_id = single_slot.slot_id
      FROM (
        SELECT sports_id, MIN(slot_id) AS slot_id
        FROM slot
        WHERE is_deleted = 0 AND is_active = 1
        GROUP BY sports_id
        HAVING COUNT(*) = 1
      ) AS single_slot
      WHERE e.is_deleted = 0
        AND e.sports_id = single_slot.sports_id
        AND e.slot_id IS NULL
    `);
    console.log(`Assigned slot_id on ${slotResult.rowCount ?? 0} rows`);

    const remarksResult = await client.query(`
      UPDATE enrollment AS e
      SET remarks = aggregated.remarks_text
      FROM (
        SELECT
          enrollment_id,
          string_agg(
            '[' || to_char(performed_on, 'YYYY-MM-DD') || '] ' ||
            CASE action_type
              WHEN 'extend_end_date' THEN 'Extended end date'
              WHEN 'deactivate' THEN 'Deactivated'
              WHEN 'activate' THEN 'Activated'
              ELSE action_type
            END || ': ' || reason,
            E'\\n' ORDER BY performed_on, log_id
          ) AS remarks_text
        FROM enrollment_action_log
        GROUP BY enrollment_id
      ) AS aggregated
      WHERE e.enrollment_id = aggregated.enrollment_id
        AND e.is_deleted = 0
        AND (e.remarks IS NULL OR btrim(e.remarks) = '')
    `);
    console.log(`Synced remarks on ${remarksResult.rowCount ?? 0} rows`);

    const missingTransactions = await client.query<{
      enrollment_id: number;
      user_id: number;
      sports_id: number;
      registration_date: string;
      total_fee: string | null;
    }>(`
      SELECT
        e.enrollment_id,
        e.user_id,
        e.sports_id,
        e.registration_date::text AS registration_date,
        e.total_fee::text AS total_fee
      FROM enrollment AS e
      WHERE e.is_deleted = 0
        AND e.transaction_id IS NULL
        AND e.sports_id IS NOT NULL
      ORDER BY e.enrollment_id
    `);

    let createdTransactions = 0;

    for (const row of missingTransactions.rows) {
      const status = 'Completed';
      const response = JSON.stringify({
        source: 'enrollment-backfill',
        totalFee: row.total_fee,
        enrollmentId: row.enrollment_id,
      });

      const paymentResult = await client.query<{ transaction_id: number }>(
        `
          INSERT INTO payment_transaction (
            trans_date,
            user_id,
            status,
            response,
            sports_id,
            is_active,
            is_deleted,
            created_on,
            modified_on
          )
          VALUES ($1, $2, $3, $4, $5, 1, 0, NOW(), NOW())
          RETURNING transaction_id
        `,
        [row.registration_date, row.user_id, status, response, row.sports_id],
      );

      const transactionId = paymentResult.rows[0]?.transaction_id;

      if (!transactionId) {
        throw new Error(
          `Failed to create payment transaction for enrollment ${row.enrollment_id}`,
        );
      }

      await client.query(
        `
          UPDATE enrollment
          SET
            transaction_id = $1,
            transaction_status = $2,
            modified_on = NOW()
          WHERE enrollment_id = $3
        `,
        [transactionId, status, row.enrollment_id],
      );

      createdTransactions += 1;
    }

    console.log(`Created ${createdTransactions} payment transactions`);

    await client.query('COMMIT');

    const summary = await pool.query(`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE sports_id IS NOT NULL)::int AS with_sports,
        COUNT(*) FILTER (WHERE period_id IS NOT NULL)::int AS with_period,
        COUNT(*) FILTER (WHERE category_id IS NOT NULL)::int AS with_category,
        COUNT(*) FILTER (WHERE slot_id IS NOT NULL)::int AS with_slot,
        COUNT(*) FILTER (WHERE transaction_id IS NOT NULL)::int AS with_transaction,
        COUNT(*) FILTER (WHERE total_fee IS NOT NULL)::int AS with_total_fee,
        COUNT(*) FILTER (WHERE remarks IS NOT NULL AND btrim(remarks) <> '')::int AS with_remarks
      FROM enrollment
      WHERE is_deleted = 0
    `);

    console.log('Final enrollment summary:', summary.rows[0]);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error('Backfill failed:', error);
  process.exit(1);
});
