import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, desc, eq, inArray } from 'drizzle-orm';
import {
  MEMBER_ROLE,
  SUPER_ADMIN_ROLE,
} from '../../common/constants/role.constants';
import { hasPermission, PERMISSIONS } from '../../common/constants/permissions.constants';
import type { JwtPayload } from '../../common/types/jwt-payload.type';
import { generatePublicProfileId } from '../../common/utils/public-profile-id.util';
import { DatabaseService } from '../../database/database.service';
import {
  familyMember,
  role,
  user,
  userRole,
} from '../../database/schema';
import { hashUatTestLoginPassword, isUatTestLoginEnabled } from '../../common/utils/uat-test-login.util';
import { AuthorizationService } from '../auth/authorization.service';
import { UserDetailService } from '../user-detail/user-detail.service';
import { CreateFamilyMemberDto } from './dto/create-family-member.dto';
import { CreateMemberDto } from './dto/create-member.dto';
import { UpdateFamilyMemberDto } from './dto/update-family-member.dto';

@Injectable()
export class MembersService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly userDetailService: UserDetailService,
    private readonly authorizationService: AuthorizationService,
  ) {}

  private isAdmin(actingUser?: JwtPayload) {
    return (
      actingUser?.roles?.some((r) => r.roleName === SUPER_ADMIN_ROLE) ||
      hasPermission(actingUser?.permissions, PERMISSIONS.USERS_MANAGE) ||
      hasPermission(actingUser?.permissions, PERMISSIONS.ENROLLMENTS_MANAGE)
    );
  }

  private isSuperAdminActor(actingUser?: JwtPayload) {
    return (
      actingUser?.roles?.some((role) => role.roleName === SUPER_ADMIN_ROLE) ??
      false
    );
  }

  private async assertMemberOwnerOrAdmin(
    memberUserId: number,
    actingUser: JwtPayload,
  ) {
    if (this.isAdmin(actingUser)) {
      return;
    }

    const householdMemberId =
      await this.resolveHouseholdMemberUserId(actingUser);

    if (householdMemberId !== memberUserId) {
      throw new ForbiddenException(
        'You can only manage family members for your household mobile account',
      );
    }
  }

  private async resolveSessionMobile(actingUser: JwtPayload) {
    const fromToken = actingUser.mobileNo?.trim();

    if (fromToken) {
      return fromToken;
    }

    const [record] = await this.databaseService.db
      .select({ mobileNo: user.mobileNo })
      .from(user)
      .where(and(eq(user.userId, actingUser.sub), eq(user.isDeleted, 0)))
      .limit(1);

    const profileMobile = record?.mobileNo?.trim();

    if (!profileMobile) {
      throw new ForbiddenException(
        'A mobile number is required on your session to manage family members',
      );
    }

    return profileMobile;
  }

  /**
   * OTP parents often log in as a student user id; family links attach to the
   * Member account on the same mobile. Non-members are never promoted here.
   */
  private async resolveHouseholdMemberUserId(actingUser: JwtPayload) {
    if (await this.userHasRoleName(actingUser.sub, MEMBER_ROLE)) {
      return actingUser.sub;
    }

    const sessionMobile = await this.resolveSessionMobile(actingUser);
    const linkedUsers =
      await this.authorizationService.findLinkedUsersByMobile(sessionMobile);

    if (linkedUsers.length === 0) {
      throw new ForbiddenException(
        'No Khelgaon account is linked to this mobile number yet',
      );
    }

    for (const linkedUser of linkedUsers) {
      if (await this.userHasRoleName(linkedUser.userId, MEMBER_ROLE)) {
        return linkedUser.userId;
      }
    }

    throw new ForbiddenException(
      'Only Khelgaon members can add family members. Ask the admin to register you as a member first.',
    );
  }

  private async getRoleId(roleName: string) {
    const [record] = await this.databaseService.db
      .select({ roleId: role.roleId })
      .from(role)
      .where(
        and(
          eq(role.roleName, roleName),
          eq(role.isDeleted, 0),
          eq(role.isActive, 1),
        ),
      )
      .limit(1);

    if (!record) {
      throw new NotFoundException(`Role ${roleName} is not configured`);
    }

    return record.roleId;
  }

  private async userHasRoleName(userId: number, roleName: string) {
    const [row] = await this.databaseService.db
      .select({ userRoleId: userRole.userRoleId })
      .from(userRole)
      .innerJoin(role, eq(userRole.roleId, role.roleId))
      .where(
        and(
          eq(userRole.userId, userId),
          eq(userRole.isDeleted, 0),
          eq(userRole.isActive, 1),
          eq(role.roleName, roleName),
        ),
      )
      .limit(1);

    return Boolean(row);
  }

  private async ensureUserHasRole(
    userId: number,
    roleName: string,
    createdBy?: number,
  ) {
    if (await this.userHasRoleName(userId, roleName)) {
      return;
    }

    const roleId = await this.getRoleId(roleName);
    const now = new Date();

    await this.databaseService.db.insert(userRole).values({
      userId,
      roleId,
      sportsId: null,
      isActive: 1,
      createdBy: createdBy ?? null,
      createdOn: now,
      modifiedOn: now,
    });
  }

  async listMembers() {
    const memberRoleId = await this.getRoleId(MEMBER_ROLE);

    return this.databaseService.db
      .select({
        userId: user.userId,
        publicProfileId: user.publicProfileId,
        name: user.name,
        fatherName: user.fatherName,
        aadharNo: user.aadharNo,
        mobileNo: user.mobileNo,
        isActive: user.isActive,
        createdOn: user.createdOn,
      })
      .from(user)
      .innerJoin(userRole, eq(userRole.userId, user.userId))
      .where(
        and(
          eq(user.isDeleted, 0),
          eq(userRole.isDeleted, 0),
          eq(userRole.isActive, 1),
          eq(userRole.roleId, memberRoleId),
        ),
      )
      .orderBy(desc(user.createdOn));
  }

  async createMember(dto: CreateMemberDto, createdBy: number) {
    const existing = await this.databaseService.db
      .select({ userId: user.userId })
      .from(user)
      .where(and(eq(user.aadharNo, dto.aadharNo), eq(user.isDeleted, 0)))
      .limit(1);

    if (existing.length > 0) {
      throw new BadRequestException('A user with this Aadhar already exists');
    }

    const memberRoleId = await this.getRoleId(MEMBER_ROLE);
    const now = new Date();
    const fatherName = dto.fatherName?.trim() || '—';

    const [created] = await this.databaseService.db
      .insert(user)
      .values({
        aadharNo: dto.aadharNo,
        mobileNo: dto.mobileNo,
        name: dto.name.trim(),
        fatherName,
        feeConcession: 0,
        publicProfileId: generatePublicProfileId(),
        roleId: memberRoleId,
        isActive: 1,
        createdBy,
        createdOn: now,
        modifiedOn: now,
      })
      .returning();

    await this.ensureUserHasRole(created.userId, MEMBER_ROLE, createdBy);

    await this.userDetailService.upsertForUser({
      userId: created.userId,
      name: dto.name.trim(),
      fatherName,
      correspondenceAddress: dto.address,
      permanentAddress: dto.address,
      pincode: dto.pincode ?? null,
      emergencyNumber: dto.emergencyNumber ?? dto.mobileNo,
      photoUrl: dto.photoUrl ?? null,
    });

    await this.applyUatTestLoginPassword(created.userId, dto.mobileNo);

    return this.getMemberSummary(created.userId);
  }

  private async applyUatTestLoginPassword(userId: number, mobileNo: string) {
    if (!isUatTestLoginEnabled()) {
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

  async listMyFamily(actingUser: JwtPayload) {
    const memberUserId = await this.resolveHouseholdMemberUserId(actingUser);

    return this.listFamilyMembers(memberUserId, actingUser);
  }

  async createMyFamilyMember(
    _dto: CreateFamilyMemberDto,
    actingUser: JwtPayload,
  ) {
    if (!this.isSuperAdminActor(actingUser)) {
      throw new ForbiddenException(
        'Only Super Admin can add family members. Members can view their household list only.',
      );
    }

    throw new BadRequestException(
      'Use Members & Family admin to add family under a member account.',
    );
  }

  async listFamilyMembers(
    memberUserId: number,
    actingUser?: JwtPayload,
  ) {
    if (actingUser) {
      await this.assertMemberOwnerOrAdmin(memberUserId, actingUser);
    }

    await this.assertMemberExists(memberUserId);

    const rows = await this.databaseService.db
      .select()
      .from(familyMember)
      .where(
        and(
          eq(familyMember.memberUserId, memberUserId),
          eq(familyMember.isDeleted, 0),
        ),
      )
      .orderBy(desc(familyMember.familyMemberId));

    return rows.map((row) => ({
      familyMemberId: row.familyMemberId,
      linkId: row.familyMemberId,
      memberUserId: row.memberUserId,
      relationshipLabel: row.relationshipLabel,
      name: row.name,
      fatherName: row.fatherName ?? '—',
      aadharNo: row.aadharNo,
      mobileNo: row.mobileNo,
      isActive: row.isActive,
      address: row.address,
      pincode: row.pincode,
      bloodGroup: row.bloodGroup,
      dateOfBirth: row.dateOfBirth,
      emergencyNumber: row.emergencyNumber,
      photoUrl: row.photoUrl,
      enrolledUserId: row.enrolledUserId,
      publicProfileId: null as string | null,
      familyUserId: row.enrolledUserId,
      roleNames: [] as string[],
    }));
  }

  async createFamilyMember(
    memberUserId: number,
    dto: CreateFamilyMemberDto,
    actingUser: JwtPayload,
  ) {
    if (!this.isSuperAdminActor(actingUser)) {
      throw new ForbiddenException(
        'Only Super Admin can add family members.',
      );
    }

    await this.assertMemberExists(memberUserId);

    const memberAccount = await this.getMemberSummary(memberUserId);

    if (!memberAccount) {
      throw new NotFoundException('Member account not found');
    }

    const householdMobileNo = memberAccount.mobileNo;

    const [existingAadharUser] = await this.databaseService.db
      .select({ userId: user.userId })
      .from(user)
      .where(and(eq(user.aadharNo, dto.aadharNo), eq(user.isDeleted, 0)))
      .limit(1);

    if (existingAadharUser) {
      throw new BadRequestException(
        'This Aadhar is already registered as a user account.',
      );
    }

    const [existingFamily] = await this.databaseService.db
      .select({ familyMemberId: familyMember.familyMemberId })
      .from(familyMember)
      .where(
        and(
          eq(familyMember.memberUserId, memberUserId),
          eq(familyMember.aadharNo, dto.aadharNo),
          eq(familyMember.isDeleted, 0),
        ),
      )
      .limit(1);

    if (existingFamily) {
      throw new BadRequestException(
        'This family member is already listed under this member account.',
      );
    }

    const now = new Date();
    const fatherName = dto.fatherName?.trim() || '—';

    const [created] = await this.databaseService.db
      .insert(familyMember)
      .values({
        memberUserId,
        aadharNo: dto.aadharNo,
        mobileNo: householdMobileNo,
        name: dto.name.trim(),
        fatherName,
        relationshipLabel: dto.relationshipLabel?.trim() || null,
        address: dto.address.trim(),
        pincode: dto.pincode ?? null,
        bloodGroup: dto.bloodGroup ?? null,
        dateOfBirth: dto.dateOfBirth ?? null,
        emergencyNumber: dto.emergencyNumber ?? householdMobileNo,
        photoUrl: dto.photoUrl ?? null,
        isActive: 1,
        createdBy: actingUser.sub,
        createdOn: now,
        modifiedOn: now,
      })
      .returning();

    return {
      familyMemberId: created.familyMemberId,
      linkId: created.familyMemberId,
      memberUserId,
      relationshipLabel: created.relationshipLabel,
      name: created.name,
      roleNames: [],
    };
  }

  async updateFamilyMember(
    familyMemberId: number,
    dto: UpdateFamilyMemberDto,
    actingUser: JwtPayload,
  ) {
    const record = await this.getFamilyMemberRecord(familyMemberId);

    if (!this.isSuperAdminActor(actingUser)) {
      throw new ForbiddenException(
        'Only Super Admin can edit family member records.',
      );
    }

    const now = new Date();
    const updates: Partial<typeof familyMember.$inferInsert> = {
      modifiedBy: actingUser.sub,
      modifiedOn: now,
    };

    if (dto.relationshipLabel !== undefined) {
      updates.relationshipLabel = dto.relationshipLabel?.trim() || null;
    }

    if (dto.name !== undefined) {
      updates.name = dto.name.trim();
    }

    if (dto.fatherName !== undefined) {
      updates.fatherName = dto.fatherName.trim() || '—';
    }

    const memberAccount = await this.getMemberSummary(record.memberUserId);

    if (memberAccount) {
      updates.mobileNo = memberAccount.mobileNo;
    }

    if (dto.address !== undefined) {
      updates.address = dto.address.trim();
    }

    if (dto.pincode !== undefined) {
      updates.pincode = dto.pincode ?? null;
    }

    if (dto.bloodGroup !== undefined) {
      updates.bloodGroup = dto.bloodGroup ?? null;
    }

    if (dto.dateOfBirth !== undefined) {
      updates.dateOfBirth = dto.dateOfBirth ?? null;
    }

    if (dto.emergencyNumber !== undefined) {
      updates.emergencyNumber = dto.emergencyNumber ?? null;
    }

    if (dto.photoUrl !== undefined) {
      updates.photoUrl = dto.photoUrl ?? null;
    }

    await this.databaseService.db
      .update(familyMember)
      .set(updates)
      .where(eq(familyMember.familyMemberId, familyMemberId));

    return this.getFamilyMemberRecord(familyMemberId);
  }

  async removeFamilyMember(familyMemberId: number, actingUser: JwtPayload) {
    const record = await this.getFamilyMemberRecord(familyMemberId);

    if (!this.isSuperAdminActor(actingUser)) {
      throw new ForbiddenException(
        'Only Super Admin can remove family member records.',
      );
    }

    const now = new Date();

    await this.databaseService.db
      .update(familyMember)
      .set({
        isDeleted: 1,
        isActive: 0,
        deletedBy: actingUser.sub,
        deletedOn: now,
        modifiedOn: now,
      })
      .where(eq(familyMember.familyMemberId, familyMemberId));

    return { removed: true, linkId: familyMemberId, familyMemberId };
  }

  private async assertMemberExists(memberUserId: number) {
    if (!(await this.userHasRoleName(memberUserId, MEMBER_ROLE))) {
      throw new BadRequestException('User is not a Member account');
    }
  }

  private async getMemberSummary(userId: number) {
    const [row] = await this.databaseService.db
      .select({
        userId: user.userId,
        publicProfileId: user.publicProfileId,
        name: user.name,
        mobileNo: user.mobileNo,
        aadharNo: user.aadharNo,
      })
      .from(user)
      .where(eq(user.userId, userId))
      .limit(1);

    return row;
  }

  private async getFamilyMemberRecord(familyMemberId: number) {
    const [record] = await this.databaseService.db
      .select()
      .from(familyMember)
      .where(
        and(
          eq(familyMember.familyMemberId, familyMemberId),
          eq(familyMember.isDeleted, 0),
        ),
      )
      .limit(1);

    if (!record) {
      throw new NotFoundException('Family member not found');
    }

    return record;
  }
}