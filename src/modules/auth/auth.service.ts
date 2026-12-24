import {
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { and, eq } from 'drizzle-orm';
import * as bcrypt from 'bcrypt';
import type { AuthenticatedUser } from '../../common/types/auth.types';
import type { JwtPayload } from '../../common/types/jwt-payload.type';
import { DatabaseService } from '../../database/database.service';
import { user } from '../../database/schema';
import { OtpService } from '../otp/otp.service';
import { AuthorizationService } from './authorization.service';
import {
  COACH_ROLE,
  MEMBER_ROLE,
} from '../../common/constants/role.constants';
import {
  isUatTestLoginEnabled,
  matchesUatTestLoginPassword,
} from '../../common/utils/uat-test-login.util';
import { LoginWithMobileDto } from './dto/login-with-mobile.dto';
import { LoginWithOtpDto } from './dto/login-with-otp.dto';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly jwtService: JwtService,
    private readonly otpService: OtpService,
    private readonly authorizationService: AuthorizationService,
  ) {}

  private async signSession(
    userRecord: {
      userId: number;
      username: string | null;
      name: string;
      mobileNo: string;
    },
    authType: 'password' | 'otp',
    roles: Awaited<ReturnType<AuthorizationService['resolveRolesForUser']>>,
    sessionMobileNo?: string,
    linkedStudentCount?: number,
  ) {
    const authenticatedUser = this.authorizationService.buildAuthenticatedUser(
      userRecord,
      roles,
      authType,
      sessionMobileNo,
      linkedStudentCount,
    );
    const payload = this.authorizationService.buildJwtPayload(
      userRecord,
      roles,
      authType,
      sessionMobileNo,
      linkedStudentCount,
    );

    return {
      accessToken: await this.jwtService.signAsync(payload),
      user: authenticatedUser,
    };
  }

  async login(dto: LoginDto) {
    const [record] = await this.databaseService.db
      .select({
        userId: user.userId,
        username: user.username,
        name: user.name,
        mobileNo: user.mobileNo,
        passwordHash: user.passwordHash,
        isActive: user.isActive,
        isDeleted: user.isDeleted,
      })
      .from(user)
      .where(
        and(eq(user.username, dto.username), eq(user.isDeleted, 0)),
      )
      .limit(1);

    if (!record?.passwordHash) {
      throw new UnauthorizedException('Invalid username or password');
    }

    if (record.isActive !== 1) {
      throw new UnauthorizedException('Account is inactive');
    }

    const passwordMatches = await bcrypt.compare(
      dto.password,
      record.passwordHash,
    );

    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid username or password');
    }

    const roles = await this.authorizationService.resolveRolesForUser(
      record.userId,
    );

    if (roles.length === 0) {
      throw new UnauthorizedException('No roles assigned to this account');
    }

    return this.signSession(record, 'password', roles);
  }

  /** After successful paid enrollment/booking (gateway verified on server). */
  async issueOtpStyleSessionForUser(userId: number, sessionMobileNo: string) {
    const [record] = await this.databaseService.db
      .select({
        userId: user.userId,
        username: user.username,
        name: user.name,
        mobileNo: user.mobileNo,
        isActive: user.isActive,
        isDeleted: user.isDeleted,
      })
      .from(user)
      .where(and(eq(user.userId, userId), eq(user.isDeleted, 0)))
      .limit(1);

    if (!record || record.isActive !== 1) {
      throw new UnauthorizedException('User account is not active');
    }

    const roles = await this.authorizationService.resolveRolesForUser(userId);

    if (roles.length === 0) {
      throw new UnauthorizedException('No roles assigned to this account');
    }

    const linkedUsers =
      await this.authorizationService.findLinkedUsersByMobile(sessionMobileNo);

    return this.signSession(
      record,
      'otp',
      roles,
      sessionMobileNo,
      linkedUsers.length,
    );
  }

  async loginWithMobilePassword(dto: LoginWithMobileDto) {
    if (!isUatTestLoginEnabled()) {
      throw new UnauthorizedException('This login method is not available');
    }

    const passwordOk = await matchesUatTestLoginPassword(dto.password);

    if (!passwordOk) {
      throw new UnauthorizedException('Invalid mobile number or password');
    }

    const linkedUsers =
      await this.authorizationService.findLinkedUsersByMobile(dto.mobileNo);

    if (linkedUsers.length === 0) {
      const anyOnMobile =
        await this.authorizationService.findUsersByMobileIncludingInactive(
          dto.mobileNo,
        );

      if (anyOnMobile.some((record) => record.isActive === 0)) {
        throw new UnauthorizedException(
          'Your account on this mobile number has been deactivated. Please contact Khelgaon admin.',
        );
      }
    }

    const eligible = [];

    for (const candidate of linkedUsers) {
      const roles = await this.authorizationService.resolveRolesForUser(
        candidate.userId,
      );
      const roleNames = roles.map((r) => r.roleName);

      if (
        roleNames.includes(MEMBER_ROLE) ||
        roleNames.includes(COACH_ROLE)
      ) {
        eligible.push({ user: candidate, roles });
      }
    }

    if (eligible.length === 0) {
      throw new UnauthorizedException(
        'No coach or member account found for this mobile number',
      );
    }

    const preferred =
      eligible.find((entry) =>
        entry.roles.some((r) => r.roleName === MEMBER_ROLE),
      ) ?? eligible[0];

  const mobileRoles =
      await this.authorizationService.resolveRolesForMobile(dto.mobileNo);

    return this.signSession(
      preferred.user,
      'password',
      mobileRoles,
      dto.mobileNo,
      linkedUsers.length,
    );
  }

  async loginWithOtp(dto: LoginWithOtpDto) {
    const verification = await this.otpService.consumeVerificationToken(
      dto.verificationToken,
      'login',
    );

    const linkedUsers = await this.authorizationService.findLinkedUsersByMobile(
      verification.mobileNo,
    );

    if (linkedUsers.length === 0) {
      const anyOnMobile =
        await this.authorizationService.findUsersByMobileIncludingInactive(
          verification.mobileNo,
        );

      if (anyOnMobile.some((record) => record.isActive === 0)) {
        throw new UnauthorizedException(
          'Your account on this mobile number has been deactivated. Please contact Khelgaon admin.',
        );
      }

      throw new UnauthorizedException(
        'No registered account found for this mobile number',
      );
    }

    const roles = await this.authorizationService.resolveRolesForMobile(
      verification.mobileNo,
    );

    const primaryUser = linkedUsers[0];

    return this.signSession(
      primaryUser,
      'otp',
      roles,
      verification.mobileNo,
      linkedUsers.length,
    );
  }

  async getCurrentUser(payload: JwtPayload): Promise<AuthenticatedUser> {
    const [record] = await this.databaseService.db
      .select({
        userId: user.userId,
        username: user.username,
        name: user.name,
        mobileNo: user.mobileNo,
      })
      .from(user)
      .where(and(eq(user.userId, payload.sub), eq(user.isDeleted, 0)))
      .limit(1);

    if (!record) {
      throw new UnauthorizedException('User not found');
    }

    const roles =
      payload.roles.length > 0
        ? payload.roles
        : await this.authorizationService.resolveRolesForUser(record.userId);

    let linkedStudentCount: number | undefined;

    if (payload.authType === 'otp' && payload.mobileNo) {
      const linkedUsers =
        await this.authorizationService.findLinkedUsersByMobile(payload.mobileNo);
      linkedStudentCount = linkedUsers.length;
    }

    return this.authorizationService.buildAuthenticatedUser(
      record,
      roles,
      payload.authType,
      payload.mobileNo,
      linkedStudentCount,
    );
  }
}
