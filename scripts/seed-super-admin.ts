import 'dotenv/config';
import bcrypt from 'bcrypt';
import { and, eq, isNull } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import {
  COACH_ROLE,
  EXTERNAL_USER_ROLE,
  MEMBER_FAMILY_MEMBER_ROLE,
  MEMBER_ROLE,
  STUDENT_ROLE,
  SUPER_ADMIN_ROLE,
} from '../src/common/constants/role.constants';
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

async function ensureRole(
  db: ReturnType<typeof drizzle>,
  roleName: string,
  now: Date,
) {
  let [existingRole] = await db
    .select()
    .from(role)
    .where(eq(role.roleName, roleName))
    .limit(1);

  if (!existingRole) {
    [existingRole] = await db
      .insert(role)
      .values({
        roleName,
        isActive: 1,
        createdOn: now,
        modifiedOn: now,
      })
      .returning();

    console.log(`Created role: ${existingRole.roleName} (id: ${existingRole.roleId})`);
  } else {
    console.log(`Role already exists: ${existingRole.roleName} (id: ${existingRole.roleId})`);
  }

  return existingRole;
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

    const adminRole = await ensureRole(db, SUPER_ADMIN_ROLE, now);
    await ensureRole(db, COACH_ROLE, now);
    await ensureRole(db, STUDENT_ROLE, now);
    await ensureRole(db, MEMBER_ROLE, now);
    await ensureRole(db, MEMBER_FAMILY_MEMBER_ROLE, now);
    await ensureRole(db, EXTERNAL_USER_ROLE, now);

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
