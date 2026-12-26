import { config } from 'dotenv';
import { resolve } from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { ensureSiteContentSchema } from './ensure-site-content-schema';
import { ensureSystemRoles } from './ensure-system-roles';

config({ path: resolve(__dirname, '../../.env') });

function maskDatabaseUrl(url: string) {
  return url.replace(/:([^:@/]+)@/, ':****@');
}

function printConnectionHelp(connectionString: string) {
  const portMatch = connectionString.match(/@127\.0\.0\.1:(\d+)/);
  const port = portMatch?.[1] ?? '5432';

  console.error('\nCannot connect to PostgreSQL (connection refused).');
  console.error(`Target from DATABASE_URL: 127.0.0.1:${port}`);

  if (port === '5432') {
    console.error('\nLocal dev — start Postgres with Docker (from khelgaon-backend):');
    console.error('  docker compose up -d');
    console.error('Then: npm run db:migrate:run');
  } else {
    console.error('\nUAT via tunnel — keep SSH port-forward running, e.g.:');
    console.error('  ssh -L 5433:127.0.0.1:5432 root@<server-ip>');
    console.error('Set DATABASE_URL port to 5433 and match database name (e.g. khelgaon_uat).');
  }
}

async function runMigrations() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error('DATABASE_URL is not set in khelgaon-backend/.env');
  }

  console.log('Using DATABASE_URL:', maskDatabaseUrl(connectionString));

  const pool = new Pool({ connectionString });
  const db = drizzle(pool);

  try {
    await ensureSiteContentSchema(pool);
    await migrate(db, { migrationsFolder: 'src/database/migrations' });
    await ensureSystemRoles(db);
    console.log('Migrations applied successfully');
    console.log('System roles verified');
  } finally {
    await pool.end();
  }
}

runMigrations().catch((error: unknown) => {
  const err = error as Error & { cause?: Error & { code?: string } };
  const pgCode = err.cause?.code;

  if (pgCode === 'ECONNREFUSED' || pgCode === 'ENOTFOUND') {
    const url = process.env.DATABASE_URL ?? '';
    printConnectionHelp(url);
    console.error('\nOriginal error:', err.cause?.message ?? err.message);
    process.exit(1);
  }

  console.error('Migration failed:', error);
  process.exit(1);
});
