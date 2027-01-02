import { eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { SYSTEM_SEEDED_ROLE_NAMES } from '../common/constants/role.constants';
import { role } from './schema';

/** System roles — run from db:seed (not migrate). Do not add new role INSERTs in SQL migrations. */
export async function ensureSystemRoles(db: NodePgDatabase) {
  const now = new Date();

  for (const roleName of SYSTEM_SEEDED_ROLE_NAMES) {
    const [existing] = await db
      .select()
      .from(role)
      .where(eq(role.roleName, roleName))
      .limit(1);

    if (existing) {
      if (existing.isDeleted === 1) {
        await db
          .update(role)
          .set({ isDeleted: 0, isActive: 1, modifiedOn: now })
          .where(eq(role.roleId, existing.roleId));
      }
      continue;
    }

    await db.insert(role).values({
      roleName,
      isActive: 1,
      createdOn: now,
      modifiedOn: now,
    });
  }
}