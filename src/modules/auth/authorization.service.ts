import { Injectable } from '@nestjs/common';
import { and, eq, inArray } from 'drizzle-orm';
import {
  PERMISSIONS,
  resolvePermissions,
  type Permission,
} from '../../common/constants/permissions.constants';
import type {
  AuthenticatedUser,
  UserRoleClaim,
} from '../../common/types/auth.types';
import { DatabaseService } from '../../database/database.service';
import { enrollment, role, user, userRole } from '../../database/schema';

@Injectable()
export class AuthorizationService {
  constructor(private readonly databaseService: DatabaseService) {}

  async getActiveUserRoles(userId: number): Promise<UserRoleClaim[]> {
    return this.databaseService.db
      .select({
        roleId: role.roleId,
        roleName: role.roleName,
        sportsId: userRole.sportsId,
      })
      .from(userRole)
      .innerJoin(role, eq(userRole.roleId, role.roleId))
      .where(
        and(
          eq(userRole.userId, userId),
          eq(userRole.isDeleted, 0),
          eq(userRole.isActive, 1),
          eq(role.isDeleted, 0),
          eq(role.isActive, 1),
        ),
      )
      .orderBy(userRole.userRoleId);
  }

  private async getLegacyRole(userId: number): Promise<UserRoleClaim[]> {
    const [record] = await this.databaseService.db
      .select({
        roleId: role.roleId,
        roleName: role.roleName,
      })
      .from(user)
      .innerJoin(role, eq(user.roleId, role.roleId))
      .where(
        and(
          eq(user.userId, userId),
          eq(user.isDeleted, 0),
          eq(role.isDeleted, 0),
          eq(role.isActive, 1),
        ),
      )
      .limit(1);

    if (!record) {
      return [];
    }

    return [
      {
        roleId: record.roleId,
        roleName: record.roleName,
        sportsId: null,
      },
    ];
  }

  async resolveRolesForUser(userId: number): Promise<UserRoleClaim[]> {
    const assignedRoles = await this.getActiveUserRoles(userId);

    if (assignedRoles.length > 0) {
      return this.deduplicateRoles(assignedRoles);
    }

    return this.getLegacyRole(userId);
  }

  private deduplicateRoles(roles: UserRoleClaim[]) {
    const roleMap = new Map<string, UserRoleClaim>();

    for (const roleClaim of roles) {
      const key = `${roleClaim.roleId}:${roleClaim.sportsId ?? 'global'}`;
      roleMap.set(key, roleClaim);
    }

    return [...roleMap.values()];
  }

  async findUsersByMobileIncludingInactive(mobileNo: string) {
    return this.databaseService.db
      .select({
        userId: user.userId,
        username: user.username,
        name: user.name,
        mobileNo: user.mobileNo,
        isActive: user.isActive,
      })
      .from(user)
      .where(and(eq(user.mobileNo, mobileNo), eq(user.isDeleted, 0)))
      .orderBy(user.userId);
  }

  async findLinkedUsersByMobile(mobileNo: string) {
    const usersByProfileMobile = await this.databaseService.db
      .select({
        userId: user.userId,
        username: user.username,
        name: user.name,
        mobileNo: user.mobileNo,
        isActive: user.isActive,
      })
      .from(user)
      .where(
        and(
          eq(user.mobileNo, mobileNo),
          eq(user.isDeleted, 0),
          eq(user.isActive, 1),
        ),
      );

    const usersByEnrollmentMobile = await this.databaseService.db
      .select({
        userId: user.userId,
        username: user.username,
        name: user.name,
        mobileNo: user.mobileNo,
        isActive: user.isActive,
      })
      .from(enrollment)
      .innerJoin(user, eq(enrollment.userId, user.userId))
      .where(
        and(
          eq(enrollment.mobileNo, mobileNo),
          eq(enrollment.isDeleted, 0),
          eq(user.isDeleted, 0),
          eq(user.isActive, 1),
        ),
      );

    const linkedUsersMap = new Map<number, (typeof usersByProfileMobile)[number]>();

    for (const record of [...usersByProfileMobile, ...usersByEnrollmentMobile]) {
      linkedUsersMap.set(record.userId, record);
    }

    return [...linkedUsersMap.values()].sort(
      (left, right) => left.userId - right.userId,
    );
  }

  async resolveRolesForMobile(mobileNo: string): Promise<UserRoleClaim[]> {
    const linkedUsers = await this.findLinkedUsersByMobile(mobileNo);

    if (linkedUsers.length === 0) {
      return [];
    }

    const roleRows = await this.databaseService.db
      .select({
        roleId: role.roleId,
        roleName: role.roleName,
        sportsId: userRole.sportsId,
      })
      .from(userRole)
      .innerJoin(role, eq(userRole.roleId, role.roleId))
      .where(
        and(
          inArray(
            userRole.userId,
            linkedUsers.map((linkedUser) => linkedUser.userId),
          ),
          eq(userRole.isDeleted, 0),
          eq(userRole.isActive, 1),
          eq(role.isDeleted, 0),
          eq(role.isActive, 1),
        ),
      );

    if (roleRows.length > 0) {
      return this.deduplicateRoles(roleRows);
    }

    const legacyRoles: UserRoleClaim[] = [];

    for (const linkedUser of linkedUsers) {
      legacyRoles.push(...(await this.getLegacyRole(linkedUser.userId)));
    }

    return this.deduplicateRoles(legacyRoles);
  }

  buildAuthenticatedUser(
    userRecord: {
      userId: number;
      username: string | null;
      name: string;
      mobileNo: string;
    },
    roles: UserRoleClaim[],
    authType: 'password' | 'otp',
    sessionMobileNo?: string,
    linkedStudentCount?: number,
  ): AuthenticatedUser {
    const permissions = this.resolveSessionPermissions(
      roles,
      authType,
      sessionMobileNo,
      linkedStudentCount,
    );

    return {
      id: userRecord.userId,
      username: userRecord.username,
      name: userRecord.name,
      mobileNo: sessionMobileNo ?? userRecord.mobileNo,
      authType,
      roles,
      permissions,
      ...(linkedStudentCount !== undefined ? { linkedStudentCount } : {}),
    };
  }

  resolveSessionPermissions(
    roles: UserRoleClaim[],
    authType: 'password' | 'otp',
    sessionMobileNo?: string,
    linkedStudentCount?: number,
  ): Permission[] {
    const permissions = resolvePermissions(roles);

    const isAdmin = permissions.includes(PERMISSIONS.MASTER_DATA_MANAGE);

    const isRegisteredMobileMember =
      (authType === 'otp' && Boolean(sessionMobileNo)) ||
      (Boolean(sessionMobileNo) && (linkedStudentCount ?? 0) > 0);

    if (
      isRegisteredMobileMember &&
      !isAdmin &&
      !permissions.includes(PERMISSIONS.ENROLLMENTS_READ_OWN)
    ) {
      return [...permissions, PERMISSIONS.ENROLLMENTS_READ_OWN];
    }

    return permissions;
  }

  buildJwtPayload(
    userRecord: {
      userId: number;
      username: string | null;
      name: string;
      mobileNo: string;
    },
    roles: UserRoleClaim[],
    authType: 'password' | 'otp',
    sessionMobileNo?: string,
    linkedStudentCount?: number,
  ) {
    const permissions = this.resolveSessionPermissions(
      roles,
      authType,
      sessionMobileNo,
      linkedStudentCount,
    );

    return {
      sub: userRecord.userId,
      username: userRecord.username,
      name: userRecord.name,
      mobileNo: sessionMobileNo ?? userRecord.mobileNo,
      authType,
      roles,
      permissions,
    };
  }

  getPermissionsForRoles(roles: UserRoleClaim[]): Permission[] {
    return resolvePermissions(roles);
  }
}
