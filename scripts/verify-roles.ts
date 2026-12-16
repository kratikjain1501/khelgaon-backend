import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import {
  EXTERNAL_USER_ROLE,
  MEMBER_FAMILY_MEMBER_ROLE,
  MEMBER_ROLE,
  STUDENT_ROLE,
  SUPER_ADMIN_ROLE,
} from '../src/common/constants/role.constants';
import { role } from '../src/database/schema';

const REQUIRED_ROLES = [
  SUPER_ADMIN_ROLE,
  STUDENT_ROLE,
  MEMBER_ROLE,
  MEMBER_FAMILY_MEMBER_ROLE,
  EXTERNAL_USER_ROLE,
] as const;

async function main() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error('DATABASE_URL is not set');
  }

  const pool = new Pool({ connectionString });
  const db = drizzle(pool);

  try {
    const rows = await db
      .select({ roleId: role.roleId, roleName: role.roleName })
      .from(role)
      .where(eq(role.isDeleted, 0));

    const byName = new Map(rows.map((row) => [row.roleName, row.roleId]));
    let missing = 0;

    for (const roleName of REQUIRED_ROLES) {
      if (byName.has(roleName)) {
        console.log(`OK  ${roleName} (id ${byName.get(roleName)})`);
      } else {
        console.error(`MISSING  ${roleName}`);
        missing += 1;
      }
    }

    if (missing > 0) {
      console.error(
        `\nRun: npm run db:migrate:run && npm run db:seed (or add roles manually)`,
      );
      process.exit(1);
    }

    console.log('\nAll required roles are present.');
  } finally {
    await pool.end();
  }
}

void main();