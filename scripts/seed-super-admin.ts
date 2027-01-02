import 'dotenv/config';
import bcrypt from 'bcrypt';
import { and, eq, isNull } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import {
  SUPER_ADMIN_ROLE,
  SYSTEM_SEEDED_ROLE_NAMES,
} from '../src/common/constants/role.constants';
import { ensureSystemRoles } from '../src/database/ensure-system-roles';
import { generatePublicProfileId } from '../src/common/utils/public-profile-id.util';
import { role, user, userRole } from '../src/database/schema';
const SUPER_ADMIN_USERNAME =
  process.env.SUPER_ADMIN_USERNAME?.trim() || 'superAdmin';
const SUPER_ADMIN_PASSWORD =
  process.env.SUPER_ADMIN_PASSWORD?.trim() || 'superAdmin123';

async function ensureSuperAdminUserRole(
  db: ReturnType<typeof drizzle>,
  adminUserId: number,
  adminRoleId: number,
  now: Date,
) {
  const [existingUserRole] = await db
    .select()
    .from(userRole)
    .where(
      and(
        eq(userRole.userId, adminUserId),
        eq(userRole.roleId, adminRoleId),
        isNull(userRole.sportsId),
        eq(userRole.isDeleted, 0),
      ),
    )
    .limit(1);

  if (existingUserRole) {
    console.log(
      `Super admin user_role already exists (id: ${existingUserRole.userRoleId})`,
    );
    return;
  }

  const [createdUserRole] = await db
    .insert(userRole)
    .values({
      userId: adminUserId,
      roleId: adminRoleId,
      sportsId: null,
      isActive: 1,
      createdOn: now,
      modifiedOn: now,
    })
    .returning();

  console.log(
    `Created super admin user_role (id: ${createdUserRole.userRoleId})`,
  );
}

async function seedSuperAdmin() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error('DATABASE_URL is not set');
  }

  const pool = new Pool({ connectionString });
  const db = drizzle(pool);

  try {
    const now = new Date();

    await ensureSystemRoles(db);
    console.log(
      `System roles ensured (${SYSTEM_SEEDED_ROLE_NAMES.length}): ${SYSTEM_SEEDED_ROLE_NAMES.join(', ')}`,
    );

    const [adminRole] = await db
      .select()
      .from(role)
      .where(eq(role.roleName, SUPER_ADMIN_ROLE))
      .limit(1);

    if (!adminRole) {
      throw new Error('Super Admin role missing after ensureSystemRoles');
    }

    const [existingUser] = await db
      .select()
      .from(user)
      .where(eq(user.username, SUPER_ADMIN_USERNAME))
      .limit(1);

    if (existingUser) {
      console.log(`Super admin user already exists (id: ${existingUser.userId})`);
      if (!existingUser.publicProfileId?.trim()) {
        await db
          .update(user)
          .set({
            publicProfileId: generatePublicProfileId(),
            modifiedOn: now,
          })
          .where(eq(user.userId, existingUser.userId));
        console.log('Backfilled super admin publicProfileId');
      }
      await ensureSuperAdminUserRole(
        db,
        existingUser.userId,
        adminRole.roleId,
        now,
      );
      return;
    }

    const passwordHash = await bcrypt.hash(SUPER_ADMIN_PASSWORD, 10);

    const [createdUser] = await db
      .insert(user)
      .values({
        roleId: adminRole.roleId,
        username: SUPER_ADMIN_USERNAME,
        passwordHash,
        aadharNo: '897610770215',
        mobileNo: '8302207268',
        name: 'superAdmin',
        fatherName: 'Om prakash ranka',
        feeConcession: 0,
        publicProfileId: generatePublicProfileId(),
        isActive: 1,
        createdOn: now,
        modifiedOn: now,
      })
      .returning();

    console.log(`Created super admin user (id: ${createdUser.userId})`);
    console.log(`Username: ${SUPER_ADMIN_USERNAME}`);
    console.log(`Password: ${SUPER_ADMIN_PASSWORD}`);

    await ensureSuperAdminUserRole(
      db,
      createdUser.userId,
      adminRole.roleId,
      now,
    );
  } finally {
    await pool.end();
  }
}

seedSuperAdmin().catch((error) => {
  console.error('Seed failed:', error);
  process.exit(1);
});
