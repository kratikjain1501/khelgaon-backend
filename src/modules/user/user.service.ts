import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, count, desc, eq, gte, ilike, inArray, lte, or } from 'drizzle-orm';
import { buildPaginatedMeta } from '../../common/types/paginated-response.type';
import {
  buildXlsxBuffer,
  type SpreadsheetColumn,
} from '../../common/utils/spreadsheet-export.util';
import { generatePublicProfileId } from '../../common/utils/public-profile-id.util';
import {
  hashUatTestLoginPassword,
  isUatTestLoginEnabled,
} from '../../common/utils/uat-test-login.util';
import { AADHAR_NOT_LINKED_TO_MOBILE_MESSAGE } from '../../common/constants/enrollment.constants';
import {
  COACH_ROLE,
  MEMBER_ROLE,
  SUPER_ADMIN_ROLE,
} from '../../common/constants/role.constants';
import { assertNoReferences } from '../../common/utils/reference-guard.util';
import { DatabaseService } from '../../database/database.service';
import {
  bookings,
  enrollment,
  enrollmentActionLog,
  paymentTransaction,
  role,
  sports,
  user,
  userDetail,
  userRole,
  workflow,
} from '../../database/schema';
import { UserDetailService } from '../user-detail/user-detail.service';
import { CreateUserDto } from './dto/create-user.dto';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { UpdateUserDto } from './dto/update-user.dto';

const ADMIN_ASSIGNABLE_ROLE_NAMES = [
  SUPER_ADMIN_ROLE,
  COACH_ROLE,
  MEMBER_ROLE,
] as const;

@Injectable()
export class UserService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly userDetailService: UserDetailService,
  ) {}

  private readonly adminUserSelectFields = {
    userId: user.userId,
    name: user.name,
    aadharNo: user.aadharNo,
    mobileNo: user.mobileNo,
    fatherName: user.fatherName,
    feeConcession: user.feeConcession,
    isActive: user.isActive,
    createdOn: user.createdOn,
    roleId: user.roleId,
    roleName: role.roleName,
    photoUrl: userDetail.photoUrl,
  };

  private mapUserRecord(record: {
    userId: number;
    name: string;
    aadharNo: string;
    mobileNo: string;
    fatherName: string;
    feeConcession: number;
    isActive: number;
    createdOn: Date | null;
    roleId: number | null;
    roleName: string | null;
    sportsId?: number | null;
    sportsName?: string | null;
    photoUrl?: string | null;
  }) {
    return {
      userId: record.userId,
      name: record.name,
      aadharNo: record.aadharNo,
      mobileNo: record.mobileNo,
      fatherName: record.fatherName,
      feeConcession: record.feeConcession,
      isActive: record.isActive,
      createdOn: record.createdOn?.toISOString() ?? null,
      roleId: record.roleId,
      roleName: record.roleName,
      sportsId: record.sportsId ?? null,
      sportsName: record.sportsName ?? null,
      photoUrl: record.photoUrl?.trim() || null,
    };
  }

  private async findRoleById(roleId: number) {
    const [roleRecord] = await this.databaseService.db
      .select()
      .from(role)
      .where(
        and(
          eq(role.roleId, roleId),
          eq(role.isDeleted, 0),
          eq(role.isActive, 1),
        ),
      )
      .limit(1);

    if (!roleRecord) {
      throw new NotFoundException(`Role with id ${roleId} not found`);
    }

    return roleRecord;
  }

  private async assertAllowedAdminAssignableRole(roleId: number) {
    const roleRecord = await this.findRoleById(roleId);

    if (
      !ADMIN_ASSIGNABLE_ROLE_NAMES.includes(
        roleRecord.roleName as (typeof ADMIN_ASSIGNABLE_ROLE_NAMES)[number],
      )
    ) {
      throw new BadRequestException(
        'Only Coach, Super Admin, or Member roles can be assigned from user management',
      );
    }

    return roleRecord;
  }

  private async assertSportExists(sportsId: number) {
    const [sportRecord] = await this.databaseService.db
      .select({ sportsId: sports.sportsId })
      .from(sports)
      .where(and(eq(sports.sportsId, sportsId), eq(sports.isDeleted, 0)))
      .limit(1);

    if (!sportRecord) {
      throw new NotFoundException(`Sport with id ${sportsId} not found`);
    }
  }

  private async getStaffRoleIds() {
    const records = await this.databaseService.db
      .select({ roleId: role.roleId, roleName: role.roleName })
      .from(role)
      .where(
        and(
          inArray(role.roleName, [...ADMIN_ASSIGNABLE_ROLE_NAMES]),
          eq(role.isDeleted, 0),
          eq(role.isActive, 1),
        ),
      );

    return records;
  }

  private async clearStaffUserRoles(userId: number, now: Date) {
    const staffRoles = await this.getStaffRoleIds();
    const staffRoleIds = staffRoles.map((record) => record.roleId);

    if (staffRoleIds.length === 0) {
      return;
    }

    await this.databaseService.db
      .update(userRole)
      .set({
        isDeleted: 1,
        isActive: 0,
        modifiedOn: now,
      })
      .where(
        and(
          eq(userRole.userId, userId),
          eq(userRole.isDeleted, 0),
          inArray(userRole.roleId, staffRoleIds),
        ),
      );
  }

  private async getStaffUserRoleAssignment(userId: number) {
    const staffRoles = await this.getStaffRoleIds();
    const staffRoleIds = staffRoles.map((record) => record.roleId);

    if (staffRoleIds.length === 0) {
      return null;
    }

    const [assignment] = await this.databaseService.db
      .select({
        roleId: userRole.roleId,
        roleName: role.roleName,
        sportsId: userRole.sportsId,
        sportsName: sports.sportsName,
      })
      .from(userRole)
      .innerJoin(role, eq(userRole.roleId, role.roleId))
      .leftJoin(sports, eq(userRole.sportsId, sports.sportsId))
      .where(
        and(
          eq(userRole.userId, userId),
          eq(userRole.isDeleted, 0),
          eq(userRole.isActive, 1),
          inArray(userRole.roleId, staffRoleIds),
        ),
      )
      .orderBy(desc(userRole.userRoleId))
      .limit(1);

    return assignment ?? null;
  }

  private async assertUniqueAadhar(aadharNo: string, excludeUserId?: number) {
    const conditions = [eq(user.aadharNo, aadharNo), eq(user.isDeleted, 0)];

    const [existing] = await this.databaseService.db
      .select({ userId: user.userId })
      .from(user)
      .where(and(...conditions))
      .limit(1);

    if (existing && existing.userId !== excludeUserId) {
      throw new ConflictException('A user with this Aadhar number already exists');
    }
  }

  private async assignRoleToUser(
    userId: number,
    roleId: number,
    now: Date,
    modifiedBy?: number,
    sportsId?: number | null,
  ) {
    const roleRecord = await this.assertAllowedAdminAssignableRole(roleId);
    const isCoachRole = roleRecord.roleName === COACH_ROLE;

    if (isCoachRole) {
      if (!sportsId) {
        throw new BadRequestException(
          'Sport is required when assigning the Coach role',
        );
      }

      await this.assertSportExists(sportsId);
    } else if (sportsId !== undefined && sportsId !== null) {
      throw new BadRequestException(
        'Sport can only be assigned for the Coach role',
      );
    }

    await this.databaseService.db
      .update(user)
      .set({
        roleId,
        modifiedBy: modifiedBy ?? null,
        modifiedOn: now,
      })
      .where(eq(user.userId, userId));

    await this.clearStaffUserRoles(userId, now);

    await this.databaseService.db.insert(userRole).values({
      userId,
      roleId,
      sportsId: isCoachRole ? sportsId! : null,
      isActive: 1,
      createdBy: modifiedBy ?? null,
      createdOn: now,
      modifiedOn: now,
    });
  }

  private async assertCanModifyUser(
    targetUserId: number,
    actorUserId?: number,
  ) {
    const target = await this.findOne(targetUserId);

    if (actorUserId !== undefined && actorUserId === targetUserId) {
      throw new ForbiddenException('You cannot modify your own account from user management');
    }

    if (target.roleName === SUPER_ADMIN_ROLE) {
      throw new ForbiddenException('Super Admin user cannot be modified from user management');
    }

    return target;
  }

  async create(dto: CreateUserDto, createdBy?: number) {
    await this.assertUniqueAadhar(dto.aadharNo);
    await this.assertAllowedAdminAssignableRole(dto.roleId);

    const now = new Date();

    const [created] = await this.databaseService.db
      .insert(user)
      .values({
        aadharNo: dto.aadharNo,
        mobileNo: dto.mobileNo,
        name: dto.name,
        fatherName: dto.fatherName?.trim() || '—',
        roleId: dto.roleId,
        feeConcession: dto.feeConcession ?? 0,
        publicProfileId: generatePublicProfileId(),
        isActive: dto.isActive ?? 1,
        createdBy: createdBy ?? dto.createdBy ?? null,
        createdOn: now,
        modifiedOn: now,
      })
      .returning();

    await this.assignRoleToUser(
      created.userId,
      dto.roleId,
      now,
      createdBy,
      dto.sportsId,
    );

    await this.maybeApplyUatTestLoginCredentials(
      created.userId,
      dto.roleId,
      dto.mobileNo,
    );

    if (dto.photoUrl?.trim()) {
      await this.userDetailService.upsertForUser({
        userId: created.userId,
        name: created.name,
        fatherName: created.fatherName,
        photoUrl: dto.photoUrl.trim(),
      });
    }

    return this.getAdminUserById(created.userId);
  }

  private async maybeApplyUatTestLoginCredentials(
    userId: number,
    roleId: number,
    mobileNo: string,
  ) {
    if (!isUatTestLoginEnabled()) {
      return;
    }

    const [roleRow] = await this.databaseService.db
      .select({ roleName: role.roleName })
      .from(role)
      .where(eq(role.roleId, roleId))
      .limit(1);

    const roleName = roleRow?.roleName;

    if (roleName !== COACH_ROLE && roleName !== MEMBER_ROLE) {
      return;
    }

    const passwordHash = await hashUatTestLoginPassword();
    const now = new Date();

    await this.databaseService.db
      .update(user)
      .set({
        passwordHash,
        username: mobileNo.trim(),
        modifiedOn: now,
      })
      .where(eq(user.userId, userId));
  }

  async findAllAdmin(query: ListUsersQueryDto) {
    const conditions = [eq(user.isDeleted, 0)];

    if (query.search?.trim()) {
      const term = `%${query.search.trim()}%`;
      conditions.push(
        or(
          ilike(user.name, term),
          ilike(user.aadharNo, term),
          ilike(user.mobileNo, term),
        )!,
      );
    }

    if (query.createdFrom) {
      conditions.push(
        gte(user.createdOn, new Date(`${query.createdFrom}T00:00:00.000Z`)),
      );
    }

    if (query.createdTo) {
      conditions.push(
        lte(user.createdOn, new Date(`${query.createdTo}T23:59:59.999Z`)),
      );
    }

    if (query.status === 'inactive') {
      conditions.push(eq(user.isActive, 0));
    } else if (query.status !== 'all') {
      conditions.push(eq(user.isActive, 1));
    }

    if (query.roleId != null) {
      conditions.push(eq(user.roleId, query.roleId));
    }

    const whereClause = and(...conditions);
    const offset = (query.page - 1) * query.limit;

    const [countRow] = await this.databaseService.db
      .select({ total: count() })
      .from(user)
      .where(whereClause);

    const total = Number(countRow?.total ?? 0);

    const records = await this.databaseService.db
      .select(this.adminUserSelectFields)
      .from(user)
      .leftJoin(role, eq(user.roleId, role.roleId))
      .leftJoin(userDetail, eq(userDetail.userId, user.userId))
      .where(whereClause)
      .orderBy(desc(user.createdOn), desc(user.userId))
      .limit(query.limit)
      .offset(offset);

    const data = await Promise.all(
      records.map(async (record) => {
        const assignment = await this.getStaffUserRoleAssignment(record.userId);

        return this.mapUserRecord({
          ...record,
          sportsId: assignment?.sportsId ?? null,
          sportsName: assignment?.sportsName ?? null,
        });
      }),
    );

    return {
      data,
      meta: buildPaginatedMeta(query.page, query.limit, total),
    };
  }

  async exportAdminXlsx(query: ListUsersQueryDto) {
    const { data } = await this.findAllAdmin({
      ...query,
      page: 1,
      limit: 10_000,
    });

    type ExportRow = (typeof data)[number];
    const columns: SpreadsheetColumn<ExportRow>[] = [
      { header: 'User ID', value: (row) => row.userId },
      { header: 'Name', value: (row) => row.name },
      { header: 'Aadhar', value: (row) => row.aadharNo },
      { header: 'Mobile', value: (row) => row.mobileNo },
      { header: 'Role', value: (row) => row.roleName },
      { header: 'Sport', value: (row) => row.sportsName },
      { header: 'Status', value: (row) => (row.isActive === 1 ? 'Active' : 'Inactive') },
      { header: 'Created On', value: (row) => row.createdOn },
    ];

    return buildXlsxBuffer(data, columns, 'Users');
  }

  async findAll() {
    return this.findAllAdmin({ page: 1, limit: 100, status: 'all' });
  }

  async findOne(id: number) {
    return this.getAdminUserById(id);
  }

  private async getAdminUserById(id: number) {
    const [record] = await this.databaseService.db
      .select(this.adminUserSelectFields)
      .from(user)
      .leftJoin(role, eq(user.roleId, role.roleId))
      .leftJoin(userDetail, eq(userDetail.userId, user.userId))
      .where(and(eq(user.userId, id), eq(user.isDeleted, 0)))
      .limit(1);

    if (!record) {
      throw new NotFoundException(`User with id ${id} not found`);
    }

    const assignment = await this.getStaffUserRoleAssignment(id);

    return this.mapUserRecord({
      ...record,
      sportsId: assignment?.sportsId ?? null,
      sportsName: assignment?.sportsName ?? null,
    });
  }

  async update(id: number, dto: UpdateUserDto, modifiedBy?: number) {
    await this.assertCanModifyUser(id, modifiedBy);

    if (dto.aadharNo !== undefined) {
      await this.assertUniqueAadhar(dto.aadharNo, id);
    }

    const now = new Date();

    const [updated] = await this.databaseService.db
      .update(user)
      .set({
        ...(dto.aadharNo !== undefined && { aadharNo: dto.aadharNo }),
        ...(dto.mobileNo !== undefined && { mobileNo: dto.mobileNo }),
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.fatherName !== undefined && { fatherName: dto.fatherName }),
        ...(dto.feeConcession !== undefined && {
          feeConcession: dto.feeConcession,
        }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
        ...(dto.modifiedBy !== undefined && { modifiedBy: dto.modifiedBy }),
        modifiedBy: modifiedBy ?? dto.modifiedBy ?? null,
        modifiedOn: now,
      })
      .where(eq(user.userId, id))
      .returning();

    if (dto.roleId !== undefined) {
      await this.assignRoleToUser(
        id,
        dto.roleId,
        now,
        modifiedBy,
        dto.sportsId,
      );
    } else if (dto.sportsId !== undefined) {
      const current = await this.getAdminUserById(id);

      if (current.roleName !== COACH_ROLE) {
        throw new BadRequestException(
          'Sport can only be updated for users with the Coach role',
        );
      }

      await this.assignRoleToUser(
        id,
        current.roleId!,
        now,
        modifiedBy,
        dto.sportsId,
      );
    }

    if (!updated) {
      throw new NotFoundException(`User with id ${id} not found`);
    }

    return this.getAdminUserById(id);
  }

  async activate(id: number, modifiedBy?: number) {
    await this.assertCanModifyUser(id, modifiedBy);

    const record = await this.getAdminUserById(id);

    if (record.isActive === 1) {
      throw new BadRequestException('User is already active');
    }

    const now = new Date();

    await this.databaseService.db
      .update(user)
      .set({
        isActive: 1,
        modifiedBy: modifiedBy ?? null,
        modifiedOn: now,
      })
      .where(eq(user.userId, id));

    const inactiveEnrollments = await this.databaseService.db
      .select({
        enrollmentId: enrollment.enrollmentId,
        remarks: enrollment.remarks,
        endDate: enrollment.endDate,
        isActive: enrollment.isActive,
      })
      .from(enrollment)
      .where(
        and(
          eq(enrollment.userId, id),
          eq(enrollment.isDeleted, 0),
          eq(enrollment.isActive, 0),
        ),
      );

    for (const row of inactiveEnrollments) {
      const remarks = this.appendEnrollmentUserLifecycleRemarks(
        row.remarks,
        'User account re-activated',
      );

      await this.databaseService.db
        .update(enrollment)
        .set({
          isActive: 1,
          remarks,
          modifiedBy: modifiedBy ?? null,
          modifiedOn: now,
        })
        .where(eq(enrollment.enrollmentId, row.enrollmentId));

      await this.databaseService.db.insert(enrollmentActionLog).values({
        enrollmentId: row.enrollmentId,
        actionType: 'activate',
        reason: 'User account re-activated',
        performedBy: modifiedBy ?? null,
        previousEndDate: row.endDate,
        newEndDate: row.endDate,
        previousIsActive: row.isActive,
        newIsActive: 1,
        performedOn: now,
      });
    }

    return this.getAdminUserById(id);
  }

  private appendEnrollmentUserLifecycleRemarks(
    existing: string | null | undefined,
    note: string,
  ) {
    const trimmed = existing?.trim();

    return trimmed?.length ? `${trimmed} | ${note}` : note;
  }

  async deactivate(id: number, modifiedBy?: number) {
    await this.assertCanModifyUser(id, modifiedBy);

    const record = await this.getAdminUserById(id);

    if (record.isActive === 0) {
      throw new BadRequestException('User is already inactive');
    }

    const now = new Date();

    await this.databaseService.db
      .update(user)
      .set({
        isActive: 0,
        modifiedBy: modifiedBy ?? null,
        modifiedOn: now,
      })
      .where(eq(user.userId, id));

    const activeEnrollments = await this.databaseService.db
      .select({
        enrollmentId: enrollment.enrollmentId,
        remarks: enrollment.remarks,
        endDate: enrollment.endDate,
        isActive: enrollment.isActive,
      })
      .from(enrollment)
      .where(
        and(
          eq(enrollment.userId, id),
          eq(enrollment.isDeleted, 0),
          eq(enrollment.isActive, 1),
        ),
      );

    for (const row of activeEnrollments) {
      const remarks = this.appendEnrollmentUserLifecycleRemarks(
        row.remarks,
        'User deactivated (account inactive)',
      );

      await this.databaseService.db
        .update(enrollment)
        .set({
          isActive: 0,
          remarks,
          modifiedBy: modifiedBy ?? null,
          modifiedOn: now,
        })
        .where(eq(enrollment.enrollmentId, row.enrollmentId));

      await this.databaseService.db.insert(enrollmentActionLog).values({
        enrollmentId: row.enrollmentId,
        actionType: 'deactivate',
        reason: 'User account deactivated',
        performedBy: modifiedBy ?? null,
        previousEndDate: row.endDate,
        newEndDate: row.endDate,
        previousIsActive: row.isActive,
        newIsActive: 0,
        performedOn: now,
      });
    }

    return this.getAdminUserById(id);
  }

  async remove(id: number, deletedBy?: number) {
    await this.assertCanModifyUser(id, deletedBy);

    await assertNoReferences(
      this.databaseService.db,
      [
        { table: enrollment, column: enrollment.userId, value: id, label: 'enrollments' },
        { table: bookings, column: bookings.userId, value: id, label: 'bookings' },
        {
          table: paymentTransaction,
          column: paymentTransaction.userId,
          value: id,
          label: 'payment transactions',
        },
        { table: userRole, column: userRole.userId, value: id, label: 'user roles' },
        { table: workflow, column: workflow.userId, value: id, label: 'booking workflow' },
      ],
      'Cannot delete this user because they are linked to other records.',
    );

    const [deleted] = await this.databaseService.db
      .update(user)
      .set({
        isDeleted: 1,
        isActive: 0,
        deletedBy: deletedBy ?? null,
        deletedOn: new Date(),
        modifiedOn: new Date(),
      })
      .where(eq(user.userId, id))
      .returning();

    return deleted;
  }

  async lookupByAadharForVerifiedSession(
    aadharNo: string,
    verifiedMobileNo: string,
  ) {
    const result = await this.lookupByAadhar(aadharNo);

    if (!result.found || !result.user) {
      return result;
    }

    if (result.user.mobileNo !== verifiedMobileNo) {
      throw new ConflictException(AADHAR_NOT_LINKED_TO_MOBILE_MESSAGE);
    }

    return result;
  }

  async lookupByAadhar(aadharNo: string) {
    const [existingUser] = await this.databaseService.db
      .select({
        userId: user.userId,
        aadharNo: user.aadharNo,
        mobileNo: user.mobileNo,
        name: user.name,
        fatherName: user.fatherName,
        correspondenceAddress: userDetail.correspondenceAddress,
        permanentAddress: userDetail.permanentAddress,
        bloodGroup: userDetail.bloodGroup,
        pincode: userDetail.pincode,
        dateOfBirth: userDetail.dateOfBirth,
        emergencyNumber: userDetail.emergencyNumber,
        occupation: userDetail.occupation,
        photoUrl: userDetail.photoUrl,
      })
      .from(user)
      .leftJoin(userDetail, eq(userDetail.userId, user.userId))
      .where(and(eq(user.aadharNo, aadharNo), eq(user.isDeleted, 0)))
      .limit(1);

    if (!existingUser) {
      return {
        found: false,
        user: null,
      };
    }

    const mergedAddress =
      existingUser.correspondenceAddress?.trim() ||
      existingUser.permanentAddress?.trim() ||
      null;

    return {
      found: true,
      user: {
        aadharNo: existingUser.aadharNo,
        mobileNo: existingUser.mobileNo,
        name: existingUser.name,
        fatherName: existingUser.fatherName,
        address: mergedAddress,
        correspondenceAddress:
          existingUser.correspondenceAddress?.trim() || mergedAddress,
        permanentAddress:
          existingUser.permanentAddress?.trim() || mergedAddress,
        bloodGroup: existingUser.bloodGroup ?? null,
        pincode: existingUser.pincode ?? null,
        dateOfBirth: existingUser.dateOfBirth ?? null,
        emergencyNumber: existingUser.emergencyNumber ?? null,
        occupation: existingUser.occupation ?? null,
        photoUrl: existingUser.photoUrl?.trim() || null,
        hasProfilePhoto: Boolean(existingUser.photoUrl?.trim()),
      },
    };
  }
}
