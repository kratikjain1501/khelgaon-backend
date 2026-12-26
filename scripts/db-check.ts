import 'dotenv/config';
import { Pool } from 'pg';

const REQUIRED_TABLES = [
  'sports',
  'site_content',
  'otp_session',
  '__drizzle_migrations',
] as const;

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error('DATABASE_URL is not set in .env');
    process.exit(1);
  }

  const masked = connectionString.replace(/:([^:@]+)@/, ':****@');
  console.log('Connecting to:', masked);

  const pool = new Pool({ connectionString });

  try {
    await pool.query('SELECT 1');
    console.log('Connection: OK');

    const tables = await pool.query<{ tablename: string }>(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename = ANY($1::text[])`,
      [REQUIRED_TABLES as unknown as string[]],
    );
    const found = new Set(tables.rows.map((row) => row.tablename));

    for (const name of REQUIRED_TABLES) {
      console.log(`Table ${name}: ${found.has(name) ? 'present' : 'MISSING'}`);
    }

    if (found.has('sports')) {
      const cols = await pool.query<{ column_name: string }>(
        `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'sports' AND column_name IN ('image_url', 'registration_fee', 'is_deleted')`,
      );
      const colSet = new Set(cols.rows.map((row) => row.column_name));
      for (const col of ['image_url', 'registration_fee', 'is_deleted'] as const) {
        console.log(`  sports.${col}: ${colSet.has(col) ? 'present' : 'MISSING'}`);
      }
    }

    if (found.has('__drizzle_migrations')) {
      const mig = await pool.query<{ id: number; hash: string; created_at: number }>(
        `SELECT id, hash, created_at FROM __drizzle_migrations ORDER BY id DESC LIMIT 3`,
      );
      console.log('Latest migrations:', mig.rows);
    }

    if (
      !found.has('site_content') ||
      !found.has('otp_session') ||
      !found.has('sports')
    ) {
      console.log('\nFix: npm run db:migrate:run');
      process.exit(1);
    }
  } catch (error) {
    const err = error as Error & { code?: string };
    console.error('Connection/query failed:', err.message, err.code ?? '');
    console.error(
      '\nIf DATABASE_URL uses 127.0.0.1:5433, start your SSH tunnel first.',
    );
    console.error('Local dev example: postgresql://khelgaon:khelgaon@127.0.0.1:5432/khelgaon');
    process.exit(1);
  } finally {
    await pool.end();
  }
}

void main();