import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { and, eq } from 'drizzle-orm';
import {
  ID_CARD_ELIGIBLE_ROLES,
  ID_CARD_ROLE_LABELS,
  type IdCardEligibleRole,
} from '../../common/constants/id-card.constants';
import type { JwtPayload } from '../../common/types/jwt-payload.type';
import { DatabaseService } from '../../database/database.service';
import { user, userDetail } from '../../database/schema';
import { AuthorizationService } from '../auth/authorization.service';
import { PublicProfileService } from '../public-profile/public-profile.service';

export type IdCardDto = {
  cardKey: string;
  userId: number;
  roleName: IdCardEligibleRole;
  cardTitle: string;
  roleLabel: string;
  holderName: string;
  fatherName: string;
  aadharNo: string;
  mobileNo: string;
  memberId: string;
  photoUrl: string;
  verifyUrl: string;
};

export type VerifiedIdCardDto = {
  valid: true;
  userId: number;
  publicProfileId: string;
  profileUrl: string;
  roleName: IdCardEligibleRole;
  cardTitle: string;
  roleLabel: string;
  holderName: string;
  fatherName: string;
  memberId: string;
  photoUrl: string;
  aadharMasked: string;
};

@Injectable()
export class IdCardsService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly authorizationService: AuthorizationService,
    private readonly configService: ConfigService,
    private readonly publicProfileService: PublicProfileService,
  ) {}

  async getMyCards(actingUser: JwtPayload): Promise<IdCardDto[]> {
    const sessionMobile = actingUser.mobileNo?.trim();

    if (!sessionMobile) {
      throw new ForbiddenException(
        'Mobile number is required to load ID cards for this session',
      );
    }

    const linkedUsers =
      await this.authorizationService.findLinkedUsersByMobile(sessionMobile);

    if (linkedUsers.length === 0) {
      return [];
    }

    const cards: IdCardDto[] = [];

    for (const linkedUser of linkedUsers) {
      const userCards = await this.buildCardsForUser(linkedUser.userId);
      cards.push(...userCards);
    }

    return cards.sort((left, right) =>
      left.cardKey.localeCompare(right.cardKey),
    );
  }

  async verifyPublicCard(userId: number, roleNameRaw: string) {
    const roleName = this.normalizeEligibleRole(roleNameRaw);

    if (!roleName) {
      throw new NotFoundException('ID card not found');
    }

    const profile = await this.loadUserProfile(userId);

    if (!profile || profile.isActive !== 1) {
      throw new NotFoundException('ID card not found');
    }

    const hasRole = await this.userHasRole(userId, roleName);

    if (!hasRole) {
      throw new NotFoundException('ID card not found');
    }

    return this.toVerifiedCard(profile, roleName);
  }

  private async buildCardsForUser(userId: number): Promise<IdCardDto[]> {
    const profile = await this.loadUserProfile(userId);

    if (!profile || profile.isActive !== 1) {
      return [];
    }

    const roles = await this.authorizationService.resolveRolesForUser(userId);
    const eligible = roles.filter((claim) =>
      this.isEligibleRoleName(claim.roleName),
    );

    const uniqueRoles = new Map<IdCardEligibleRole, true>();

    for (const claim of eligible) {
      if (this.isEligibleRoleName(claim.roleName)) {
        uniqueRoles.set(claim.roleName, true);
      }
    }

    return [...uniqueRoles.keys()].map((roleName) =>
      this.toIdCard(profile, roleName),
    );
  }

  private async loadUserProfile(userId: number) {
    const [record] = await this.databaseService.db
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
        photoUrl: userDetail.photoUrl,
      })
      .from(user)
      .leftJoin(userDetail, eq(userDetail.userId, user.userId))
      .where(and(eq(user.userId, userId), eq(user.isDeleted, 0)))
      .limit(1);

    return record ?? null;
  }

  private async userHasRole(userId: number, roleName: IdCardEligibleRole) {
    const roles = await this.authorizationService.resolveRolesForUser(userId);
    return roles.some((claim) => claim.roleName === roleName);
  }

  private toIdCard(
    profile: NonNullable<Awaited<ReturnType<typeof this.loadUserProfile>>>,
    roleName: IdCardEligibleRole,
  ): IdCardDto {
    const holderName = profile.detailName?.trim() || profile.name;
    const fatherName = profile.detailFatherName?.trim() || profile.fatherName;
    const roleLabel = ID_CARD_ROLE_LABELS[roleName];
    const cardTitle = `Khelgaon ${roleLabel} Card`;

    return {
      cardKey: `${profile.userId}:${roleName}`,
      userId: profile.userId,
      roleName,
      cardTitle,
      roleLabel,
      holderName,
      fatherName,
      aadharNo: profile.aadharNo,
      mobileNo: profile.mobileNo,
      memberId: this.formatMemberId(profile.publicProfileId),
      photoUrl: profile.photoUrl?.trim() || this.resolveDefaultPhotoUrl(),
      verifyUrl: this.buildVerifyUrl(profile.publicProfileId, roleName),
    };
  }

  private toVerifiedCard(
    profile: NonNullable<Awaited<ReturnType<typeof this.loadUserProfile>>>,
    roleName: IdCardEligibleRole,
  ): VerifiedIdCardDto {
    const holderName = profile.detailName?.trim() || profile.name;
    const fatherName = profile.detailFatherName?.trim() || profile.fatherName;
    const roleLabel = ID_CARD_ROLE_LABELS[roleName];

    const profileUrl = this.buildVerifyUrl(
      profile.publicProfileId,
      roleName,
    ).split('?')[0];

    return {
      valid: true,
      userId: profile.userId,
      publicProfileId: profile.publicProfileId,
      profileUrl,
      roleName,
      cardTitle: `Khelgaon ${roleLabel} Card`,
      roleLabel,
      holderName,
      fatherName,
      memberId: this.formatMemberId(profile.publicProfileId),
      photoUrl: profile.photoUrl?.trim() || this.resolveDefaultPhotoUrl(),
      aadharMasked: this.maskAadhar(profile.aadharNo),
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

  private buildVerifyUrl(
    publicProfileId: string,
    roleName: IdCardEligibleRole,
  ) {
    const base = this.publicProfileService.buildProfileUrl(publicProfileId);
    const params = new URLSearchParams({ role: roleName });

    return `${base}?${params.toString()}`;
  }

  private formatMemberId(publicProfileId: string) {
    return `KG-${publicProfileId.slice(0, 10).toUpperCase()}`;
  }

  private maskAadhar(aadharNo: string) {
    const digits = aadharNo.replace(/\D/g, '');

    if (digits.length < 4) {
      return 'XXXX XXXX XXXX';
    }

    const lastFour = digits.slice(-4);

    return `XXXX XXXX ${lastFour}`;
  }

  private normalizeEligibleRole(
    roleNameRaw: string,
  ): IdCardEligibleRole | null {
    const normalized = roleNameRaw.trim();

    if (this.isEligibleRoleName(normalized)) {
      return normalized;
    }

    return null;
  }

  private isEligibleRoleName(
    roleName: string,
  ): roleName is IdCardEligibleRole {
    return (ID_CARD_ELIGIBLE_ROLES as readonly string[]).includes(roleName);
  }
}