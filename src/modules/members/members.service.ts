import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, desc, eq, inArray } from 'drizzle-orm';
import {
  MEMBER_FAMILY_MEMBER_ROLE,
  MEMBER_ROLE,
  STUDENT_ROLE,
  SUPER_ADMIN_ROLE,
} from '../../common/constants/role.constants';
import { hasPermission, PERMISSIONS } from '../../common/constants/permissions.constants';
import type { JwtPayload } from '../../common/types/jwt-payload.type';
import { generatePublicProfileId } from '../../common/utils/public-profile-id.util';
import { DatabaseService } from '../../database/database.service';
import {
  memberFamilyLink,
  role,
  user,
  userDetail,
  userRole,
} from '../../database/schema';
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

    return this.getMemberSummary(created.userId);
  }

  async listMyFamily(actingUser: JwtPayload) {
    const memberUserId = await this.resolveHouseholdMemberUserId(actingUser);

    return this.listFamilyMembers(memberUserId, actingUser);
  }

  async createMyFamilyMember(
    dto: CreateFamilyMemberDto,
    actingUser: JwtPayload,
  ) {
    const memberUserId = await this.resolveHouseholdMemberUserId(actingUser);

    return this.createFamilyMember(memberUserId, dto, actingUser);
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
      .select({
        linkId: memberFamilyLink.linkId,
        relationshipLabel: memberFamilyLink.relationshipLabel,
        familyUserId: user.userId,
        publicProfileId: user.publicProfileId,
        name: user.name,
        fatherName: user.fatherName,
        aadharNo: user.aadharNo,
        mobileNo: user.mobileNo,
        isActive: user.isActive,
        photoUrl: userDetail.photoUrl,
      })
      .from(memberFamilyLink)
      .innerJoin(user, eq(memberFamilyLink.familyUserId, user.userId))
      .leftJoin(userDetail, eq(userDetail.userId, user.userId))
      .where(
        and(
          eq(memberFamilyLink.memberUserId, memberUserId),
          eq(memberFamilyLink.isDeleted, 0),
          eq(user.isDeleted, 0),
        ),
      )
      .orderBy(desc(memberFamilyLink.linkId));

    const withRoles = [];

    for (const row of rows) {
      const roles = await this.databaseService.db
        .select({ roleName: role.roleName })
        .from(userRole)
        .innerJoin(role, eq(userRole.roleId, role.roleId))
        .where(
          and(
            eq(userRole.userId, row.familyUserId),
            eq(userRole.isDeleted, 0),
            eq(userRole.isActive, 1),
          ),
        );

      withRoles.push({
        ...row,
        roleNames: roles.map((r) => r.roleName),
      });
    }

    return withRoles;
  }

  async createFamilyMember(
    memberUserId: number,
    dto: CreateFamilyMemberDto,
    actingUser: JwtPayload,
  ) {
    await this.assertMemberOwnerOrAdmin(memberUserId, actingUser);
    await this.assertMemberExists(memberUserId);

    const [existingAadhar] = await this.databaseService.db
      .select({ userId: user.userId })
      .from(user)
      .where(and(eq(user.aadharNo, dto.aadharNo), eq(user.isDeleted, 0)))
      .limit(1);

    if (existingAadhar) {
      throw new BadRequestException(
        'This Aadhar is already registered. Link them via admin if this is the same person.',
      );
    }

    const now = new Date();
    const fatherName = dto.fatherName?.trim() || '—';

    const [familyUser] = await this.databaseService.db
      .insert(user)
      .values({
        aadharNo: dto.aadharNo,
        mobileNo: dto.mobileNo,
        name: dto.name.trim(),
        fatherName,
        feeConcession: 0,
        publicProfileId: generatePublicProfileId(),
        isActive: 1,
        createdBy: actingUser.sub,
        createdOn: now,
        modifiedOn: now,
      })
      .returning();

    await this.ensureUserHasRole(
      familyUser.userId,
      MEMBER_FAMILY_MEMBER_ROLE,
      actingUser.sub,
    );
    await this.ensureUserHasRole(familyUser.userId, STUDENT_ROLE, actingUser.sub);

    await this.userDetailService.upsertForUser({
      userId: familyUser.userId,
      name: dto.name.trim(),
      fatherName,
      correspondenceAddress: dto.address,
      permanentAddress: dto.address,
      pincode: dto.pincode ?? null,
      dateOfBirth: dto.dateOfBirth ?? null,
      bloodGroup: dto.bloodGroup ?? null,
      emergencyNumber: dto.emergencyNumber ?? dto.mobileNo,
      photoUrl: dto.photoUrl ?? null,
    });

    const [link] = await this.databaseService.db
      .insert(memberFamilyLink)
      .values({
        memberUserId,
        familyUserId: familyUser.userId,
        relationshipLabel: dto.relationshipLabel?.trim() || null,
        isActive: 1,
        createdBy: actingUser.sub,
        createdOn: now,
        modifiedOn: now,
      })
      .returning();

    return {
      linkId: link.linkId,
      memberUserId,
      familyUserId: familyUser.userId,
      publicProfileId: familyUser.publicProfileId,
      relationshipLabel: link.relationshipLabel,
      name: familyUser.name,
      roleNames: [MEMBER_FAMILY_MEMBER_ROLE, STUDENT_ROLE],
    };
  }

  async updateFamilyMember(
    linkId: number,
    dto: UpdateFamilyMemberDto,
    actingUser: JwtPayload,
  ) {
    const link = await this.getFamilyLink(linkId);
    await this.assertMemberOwnerOrAdmin(link.memberUserId, actingUser);

    const now = new Date();

    if (dto.relationshipLabel !== undefined) {
      await this.databaseService.db
        .update(memberFamilyLink)
        .set({
          relationshipLabel: dto.relationshipLabel?.trim() || null,
          modifiedBy: actingUser.sub,
          modifiedOn: now,
        })
        .where(eq(memberFamilyLink.linkId, linkId));
    }

    const userUpdates: Partial<typeof user.$inferInsert> = { modifiedOn: now };

    if (dto.name !== undefined) {
      userUpdates.name = dto.name.trim();
    }

    if (dto.fatherName !== undefined) {
      userUpdates.fatherName = dto.fatherName.trim() || '—';
    }

    if (dto.mobileNo !== undefined) {
      userUpdates.mobileNo = dto.mobileNo.trim();
    }

    if (Object.keys(userUpdates).length > 1) {
      await this.databaseService.db
        .update(user)
        .set(userUpdates)
        .where(eq(user.userId, link.familyUserId));
    }

    if (
      dto.name !== undefined ||
      dto.fatherName !== undefined ||
      dto.address !== undefined ||
      dto.pincode !== undefined ||
      dto.bloodGroup !== undefined ||
      dto.dateOfBirth !== undefined ||
      dto.emergencyNumber !== undefined ||
      dto.photoUrl !== undefined
    ) {
      const [familyUser] = await this.databaseService.db
        .select()
        .from(user)
        .where(eq(user.userId, link.familyUserId))
        .limit(1);

      if (familyUser) {
        const detail = await this.userDetailService.findByUserId(
          link.familyUserId,
        );

        await this.userDetailService.upsertForUser({
          userId: link.familyUserId,
          name: dto.name?.trim() ?? familyUser.name,
          fatherName: dto.fatherName?.trim() ?? familyUser.fatherName,
          correspondenceAddress: dto.address ?? detail?.correspondenceAddress,
          permanentAddress: dto.address ?? detail?.permanentAddress,
          pincode: dto.pincode ?? detail?.pincode,
          bloodGroup: dto.bloodGroup ?? detail?.bloodGroup,
          dateOfBirth: dto.dateOfBirth ?? detail?.dateOfBirth,
          emergencyNumber: dto.emergencyNumber ?? detail?.emergencyNumber,
          occupation: detail?.occupation,
          photoUrl: dto.photoUrl ?? undefined,
        });
      }
    }

    return this.getFamilyLink(linkId);
  }

  async removeFamilyMember(linkId: number, actingUser: JwtPayload) {
    const link = await this.getFamilyLink(linkId);
    await this.assertMemberOwnerOrAdmin(link.memberUserId, actingUser);

    const now = new Date();

    await this.databaseService.db
      .update(memberFamilyLink)
      .set({
        isDeleted: 1,
        isActive: 0,
        deletedBy: actingUser.sub,
        deletedOn: now,
        modifiedOn: now,
      })
      .where(eq(memberFamilyLink.linkId, linkId));

    return { removed: true, linkId };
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

  private async getFamilyLink(linkId: number) {
    const [link] = await this.databaseService.db
      .select()
      .from(memberFamilyLink)
      .where(
        and(
          eq(memberFamilyLink.linkId, linkId),
          eq(memberFamilyLink.isDeleted, 0),
        ),
      )
      .limit(1);

    if (!link) {
      throw new NotFoundException('Family link not found');
    }

    return link;
  }
}