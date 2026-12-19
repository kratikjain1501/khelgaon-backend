import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { and, eq } from 'drizzle-orm';
import {
  ID_CARD_ROLE_LABELS,
  type IdCardEligibleRole,
} from '../../common/constants/id-card.constants';
import { DatabaseService } from '../../database/database.service';
import {
  memberFamilyLink,
  role,
  user,
  userDetail,
  userRole,
} from '../../database/schema';

@Injectable()
export class PublicProfileService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly configService: ConfigService,
  ) {}

  async getByPublicProfileId(publicProfileId: string) {
    const id = publicProfileId.trim();

    if (!id || id.length < 16 || id.length > 64) {
      throw new NotFoundException('Profile not found');
    }

    const [profile] = await this.databaseService.db
      .select({
        userId: user.userId,
        publicProfileId: user.publicProfileId,
        name: user.name,
        fatherName: user.fatherName,
        aadharNo: user.aadharNo,
        mobileNo: user.mobileNo,
        isActive: user.isActive,
        detailName: userDetail.name,
        detailFatherName: userDetail.fatherName,
        correspondenceAddress: userDetail.correspondenceAddress,
        permanentAddress: userDetail.permanentAddress,
        bloodGroup: userDetail.bloodGroup,
        pincode: userDetail.pincode,
        dateOfBirth: userDetail.dateOfBirth,
        emergencyNumber: userDetail.emergencyNumber,
        photoUrl: userDetail.photoUrl,
      })
      .from(user)
      .leftJoin(userDetail, eq(userDetail.userId, user.userId))
      .where(
        and(
          eq(user.publicProfileId, id),
          eq(user.isDeleted, 0),
          eq(user.isActive, 1),
        ),
      )
      .limit(1);

    if (!profile) {
      throw new NotFoundException('Profile not found');
    }

    const roleRows = await this.databaseService.db
      .select({ roleName: role.roleName })
      .from(userRole)
      .innerJoin(role, eq(userRole.roleId, role.roleId))
      .where(
        and(
          eq(userRole.userId, profile.userId),
          eq(userRole.isDeleted, 0),
          eq(userRole.isActive, 1),
        ),
      );

    const roleNames = roleRows.map((row) => row.roleName);
    const roleLabels = roleNames.map(
      (name) =>
        ID_CARD_ROLE_LABELS[name as IdCardEligibleRole] ?? name.replace(/_/g, ' '),
    );

    const guardian = await this.loadGuardianMember(profile.userId);

    const address =
      profile.correspondenceAddress?.trim() ||
      profile.permanentAddress?.trim() ||
      null;

    return {
      publicProfileId: profile.publicProfileId,
      holderName: profile.detailName?.trim() || profile.name,
      fatherName: profile.detailFatherName?.trim() || profile.fatherName,
      aadharNo: profile.aadharNo,
      mobileNo: profile.mobileNo,
      emergencyNumber: profile.emergencyNumber ?? profile.mobileNo,
      address,
      pincode: profile.pincode,
      bloodGroup: profile.bloodGroup,
      dateOfBirth: profile.dateOfBirth,
      photoUrl: profile.photoUrl?.trim() || this.resolveDefaultPhotoUrl(),
      roleNames,
      roleLabels,
      guardian,
      profileUrl: this.buildProfileUrl(profile.publicProfileId),
    };
  }

  private async loadGuardianMember(familyUserId: number) {
    const [link] = await this.databaseService.db
      .select({
        memberUserId: memberFamilyLink.memberUserId,
        relationshipLabel: memberFamilyLink.relationshipLabel,
        memberName: user.name,
        memberMobile: user.mobileNo,
        memberPublicId: user.publicProfileId,
      })
      .from(memberFamilyLink)
      .innerJoin(user, eq(memberFamilyLink.memberUserId, user.userId))
      .where(
        and(
          eq(memberFamilyLink.familyUserId, familyUserId),
          eq(memberFamilyLink.isDeleted, 0),
          eq(user.isDeleted, 0),
        ),
      )
      .limit(1);

    if (!link) {
      return null;
    }

    return {
      name: link.memberName,
      mobileNo: link.memberMobile,
      relationshipLabel: link.relationshipLabel,
      publicProfileId: link.memberPublicId,
    };
  }

  private resolveFrontendOrigin() {
    const frontendUrl = this.configService.get<string>('frontendUrl', '');

    if (!frontendUrl.trim()) {
      return 'http://localhost:5173';
    }

    return frontendUrl.includes(',')
      ? frontendUrl.split(',')[0].trim()
      : frontendUrl.trim();
  }

  private resolveDefaultPhotoUrl() {
    const configured = this.configService.get<string>(
      'defaultProfilePhotoUrl',
      '/images/default-avatar.svg',
    );

    if (configured.startsWith('http://') || configured.startsWith('https://')) {
      return configured;
    }

    const origin = this.resolveFrontendOrigin().replace(/\/$/, '');
    const path = configured.startsWith('/') ? configured : `/${configured}`;

    return `${origin}${path}`;
  }

  buildProfileUrl(publicProfileId: string) {
    const origin = this.resolveFrontendOrigin().replace(/\/$/, '');

    return `${origin}/user/${publicProfileId}`;
  }
}