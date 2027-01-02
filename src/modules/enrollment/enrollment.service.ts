import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
  forwardRef,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  and,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  isNull,
  lt,
  lte,
  ne,
  or,
  gt,
} from 'drizzle-orm';
import { DatabaseService } from '../../database/database.service';
import { buildPaginatedMeta } from '../../common/types/paginated-response.type';
import {
  buildXlsxBuffer,
  type SpreadsheetColumn,
} from '../../common/utils/spreadsheet-export.util';
import { extractBankTxnIdFromPaymentResponse } from '../payments/hdfc-payment-status.util';
import {
  AADHAR_NOT_LINKED_TO_MOBILE_MESSAGE,
  alreadyEnrolledInSportMessage,
  ENROLLMENT_CHECKOUT_TOKEN_TYPE,
  MEMBER_FEE_DISCOUNT_PERCENT,
  MOBILE_ALREADY_REGISTERED_MESSAGE,
  MOBILE_NEW_REGISTRATION_MESSAGE,
  ENROLLMENT_BLOCKED_MOBILE_DEACTIVATED_MESSAGE,
  ENROLLMENT_BLOCKED_SESSION_DEACTIVATED_MESSAGE,
  ENROLLMENT_BLOCKED_STUDENT_DEACTIVATED_MESSAGE,
  OTP_SENT_TO_MOBILE_MESSAGE,
  SLOT_ENROLLMENT_CAPACITY_FULL_MESSAGE,
  ENROLLMENT_ACTIVATE_SLOT_CAPACITY_FULL_MESSAGE,
  ENROLLMENT_CHECKOUT_ALREADY_FULFILLED_MESSAGE,
  ENROLLMENT_GATEWAY_PAYMENT_WITHOUT_ENROLLMENT_MESSAGE,
  ENROLLMENT_EXTEND_INACTIVE_MESSAGE,
  ENROLLMENT_ACTIVATE_BLOCKED_ACTIVE_SEAT_MESSAGE,
} from '../../common/constants/enrollment.constants';
import {
  countActivePaidEnrollmentSeatsBySlot,
  countOccupyingEnrollmentsBySlot,
  slotHasEnrollmentCapacity,
} from '../../common/utils/enrollment-slot-capacity.util';
import {
  COACH_ROLE,
  MEMBER_ROLE,
  STUDENT_ROLE,
  SUPER_ADMIN_ROLE,
} from '../../common/constants/role.constants';
import type { JwtPayload } from '../../common/types/jwt-payload.type';
import { hasSuperAdminAccess } from '../../common/utils/super-admin-access.util';
import { generatePublicProfileId } from '../../common/utils/public-profile-id.util';
import { ID_CARD_ROLE_LABELS } from '../../common/constants/id-card.constants';
import {
  enrollment,
  enrollmentActionLog,
  enrollmentPaymentLedger,
  feePeriod,
  fees,
  familyMember,
  paymentTransaction,
  role,
  slot,
  sports,
  sportsSubCategory,
  user,
  userDetail,
  userRole,
} from '../../database/schema';
import { FeePeriodService } from '../fee-period/fee-period.service';
import { SportsSubCategoryService } from '../sports-sub-category/sports-sub-category.service';
import { SportsService } from '../sports/sports.service';
import { UserService } from '../user/user.service';
import { AuthService } from '../auth/auth.service';
import { AuthorizationService } from '../auth/authorization.service';
import { OtpService } from '../otp/otp.service';
import {
  buildCheckoutGatewayOrderId,
  formatHdfcAmount,
  paymentAmountsEqual,
} from '../payments/hdfc-payment-status.util';
import { PaymentCheckoutService } from '../payments/payment-checkout.service';
import { PaymentsService } from '../payments/payments.service';
import { UserDetailService } from '../user-detail/user-detail.service';
import { CalculateEnrollmentFeesDto } from './dto/calculate-enrollment-fees.dto';
import { CheckEnrollmentEligibilityDto } from './dto/check-enrollment-eligibility.dto';
import { HouseholdEnrollmentOptionsDto } from './dto/household-enrollment-options.dto';
import { InitiateEnrollmentVerificationDto } from './dto/initiate-enrollment-verification.dto';
import { CreateEnrollmentDto } from './dto/create-enrollment.dto';
import { ListEnrollmentsQueryDto } from './dto/list-enrollments-query.dto';
import { CompleteEnrollmentAfterPaymentDto } from './dto/complete-enrollment-after-payment.dto';
import { PublicCreateEnrollmentDto } from './dto/public-create-enrollment.dto';
import { RenewEnrollmentCheckoutDto } from './dto/renew-enrollment-checkout.dto';
import { ExtendEnrollmentEndDateDto } from './dto/extend-enrollment-end-date.dto';
import { UpdateEnrollmentStatusDto } from './dto/update-enrollment-status.dto';
import { UpdateEnrollmentDto } from './dto/update-enrollment.dto';

export type EnrollmentFeeQuote = {
  sportsId: number;
  sportsName: string;
  categoryId: number | null;
  categoryName: string | null;
  periodId: number;
  periodName: string;
  months: number;
  registrationFee: string;
  enrollmentFee: string;
  totalFee: string;
  originalRegistrationFee: string;
  originalEnrollmentFee: string;
  originalTotalFee: string;
  memberDiscountApplied: boolean;
  memberDiscountPercent: number;
  memberDiscountAmount: string;
  adminDiscountAllowed: boolean;
  adminDiscountApplied: boolean;
  adminDiscountAmount: string;
  requiresSubCategory: boolean;
  isRenewal?: boolean;
  projectedCoverageStart?: string;
  projectedCoverageEnd?: string;
  renewalAnchoredToPaymentDate?: boolean;
};

type EnrollmentCheckoutJwt = {
  type: typeof ENROLLMENT_CHECKOUT_TOKEN_TYPE;
  orderId: string;
  amount: string;
  mobileNo: string;
  aadharNo: string;
  sportsId: number;
  periodId: number;
  categoryId: number | null;
};

type PublicEnrollmentPersistContext = {
  feeQuote: EnrollmentFeeQuote;
  existingUser: (typeof user.$inferSelect) | null;
  resolvedSlotId: number;
  isSuperAdminActor: boolean;
};

@Injectable()
export class EnrollmentService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly userService: UserService,
    private readonly sportsService: SportsService,
    private readonly feePeriodService: FeePeriodService,
    private readonly sportsSubCategoryService: SportsSubCategoryService,
    private readonly otpService: OtpService,
    private readonly userDetailService: UserDetailService,
    private readonly authorizationService: AuthorizationService,
    private readonly authService: AuthService,
    @Inject(forwardRef(() => PaymentsService))
    private readonly paymentsService: PaymentsService,
    private readonly paymentCheckoutService: PaymentCheckoutService,
    private readonly jwtService: JwtService,
  ) {}

  private addMonths(date: Date, months: number) {
    const result = new Date(date);
    result.setMonth(result.getMonth() + months);
    return result;
  }

  private formatDate(date: Date) {
    return date.toISOString().slice(0, 10);
  }

  private parseDateOnly(dateStr: string) {
    return new Date(`${dateStr}T00:00:00`);
  }

  /**
   * Continuous renewal: period starts the day after the previous end date.
   * Fresh enroll / post-deactivation: starts on payment day.
   */
  private resolveEnrollmentCoverageDates(
    months: number,
    options: {
      previousEndDate?: string | null;
      continuousFromPreviousEnd?: boolean;
      paymentDate?: Date;
    },
  ) {
    const paymentDate = options.paymentDate ?? new Date();

    let coverageStart: Date;

    if (
      options.continuousFromPreviousEnd &&
      options.previousEndDate?.trim()
    ) {
      coverageStart = this.addDays(
        this.parseDateOnly(options.previousEndDate.trim()),
        1,
      );
    } else {
      coverageStart = paymentDate;
    }

    const coverageEnd = this.addMonths(coverageStart, months);

    return {
      startDate: this.formatDate(coverageStart),
      endDate: this.formatDate(coverageEnd),
      renewalAnchoredToPaymentDate: !options.continuousFromPreviousEnd,
    };
  }

  private appendRemarks(
    existingRemarks: string | null | undefined,
    action: string,
    reason?: string | null,
  ) {
    const entry = reason?.trim()
      ? `[${this.formatDate(new Date())}] ${action}: ${reason.trim()}`
      : `[${this.formatDate(new Date())}] ${action}`;

    return existingRemarks?.trim()
      ? `${existingRemarks.trim()}\n${entry}`
      : entry;
  }

  private readonly adminEnrollmentSelectFields = {
    enrollmentId: enrollment.enrollmentId,
    studentName: enrollment.studentName,
    mobileNo: enrollment.mobileNo,
    registrationDate: enrollment.registrationDate,
    startDate: enrollment.startDate,
    endDate: enrollment.endDate,
    slotId: enrollment.slotId,
    slotName: slot.description,
    periodId: enrollment.periodId,
    sportsId: enrollment.sportsId,
    categoryId: enrollment.categoryId,
    transactionId: enrollment.transactionId,
    transactionStatus: enrollment.transactionStatus,
    remarks: enrollment.remarks,
    registrationFee: enrollment.registrationFee,
    enrollmentFee: enrollment.enrollmentFee,
    totalFee: enrollment.totalFee,
    isActive: enrollment.isActive,
    userId: user.userId,
    aadharNo: user.aadharNo,
    fatherName: user.fatherName,
    sportsName: sports.sportsName,
    periodName: feePeriod.periodName,
    categoryName: sportsSubCategory.categoryName,
  };

  private async validateEnrollmentSlot(
    slotId: number,
    sportsId: number,
    categoryId: number | null,
    options?: { excludeEnrollmentId?: number },
  ) {
    const sport = await this.sportsService.findOne(sportsId);

    const [slotRecord] = await this.databaseService.db
      .select()
      .from(slot)
      .where(
        and(
          eq(slot.slotId, slotId),
          eq(slot.sportsId, sportsId),
          eq(slot.isDeleted, 0),
          eq(slot.isActive, 1),
        ),
      )
      .limit(1);

    if (!slotRecord) {
      throw new BadRequestException(
        'Selected slot is invalid for the chosen sport',
      );
    }

    if (
      slotRecord.categoryId !== null &&
      categoryId !== null &&
      slotRecord.categoryId !== categoryId
    ) {
      throw new BadRequestException(
        'Selected slot does not belong to the chosen sub-category',
      );
    }

    const occupancy = await countOccupyingEnrollmentsBySlot(
      this.databaseService.db,
      [slotId],
      options?.excludeEnrollmentId !== undefined
        ? { excludeEnrollmentId: options.excludeEnrollmentId }
        : undefined,
    );

    if (
      !slotHasEnrollmentCapacity(
        occupancy.get(slotId) ?? 0,
        sport.capacity,
      )
    ) {
      throw new ConflictException(SLOT_ENROLLMENT_CAPACITY_FULL_MESSAGE);
    }
  }

  /** Inactive row not counted; re-activate needs a free seat in the slot. */
  private async slotHasRoomForActivation(slotId: number, sportsId: number) {
    const sport = await this.sportsService.findOne(sportsId);
    const occupancy = await countActivePaidEnrollmentSeatsBySlot(
      this.databaseService.db,
      [slotId],
    );
    const occupied = occupancy.get(slotId) ?? 0;

    return slotHasEnrollmentCapacity(occupied, sport.capacity);
  }

  private async assertSlotCapacityForActivation(record: {
    slotId: number;
    sportsId: number;
  }) {
    if (!(await this.slotHasRoomForActivation(record.slotId, record.sportsId))) {
      throw new ConflictException(ENROLLMENT_ACTIVATE_SLOT_CAPACITY_FULL_MESSAGE);
    }
  }

  private async getActiveSlotsForSport(
    sportsId: number,
    categoryId: number | null,
    options?: { excludeEnrollmentId?: number },
  ) {
    const sport = await this.sportsService.findOne(sportsId);
    const conditions = [
      eq(slot.sportsId, sportsId),
      eq(slot.isDeleted, 0),
      eq(slot.isActive, 1),
    ];

    if (categoryId !== null) {
      conditions.push(
        or(eq(slot.categoryId, categoryId), isNull(slot.categoryId))!,
      );
    }

    const slots = await this.databaseService.db
      .select({ slotId: slot.slotId })
      .from(slot)
      .where(and(...conditions));

    if (slots.length === 0) {
      return slots;
    }

    const occupancy = await countOccupyingEnrollmentsBySlot(
      this.databaseService.db,
      slots.map((record) => record.slotId),
      options?.excludeEnrollmentId !== undefined
        ? { excludeEnrollmentId: options.excludeEnrollmentId }
        : undefined,
    );

    return slots.filter((record) =>
      slotHasEnrollmentCapacity(
        occupancy.get(record.slotId) ?? 0,
        sport.capacity,
      ),
    );
  }

  private async createEnrollmentPaymentTransaction(
    userId: number,
    sportsId: number,
    totalFee: string,
    now: Date,
    options?: {
      status?: 'Pending' | 'Paid';
      gatewayOrderId?: string;
      gatewayResponse?: unknown;
    },
  ) {
    const status =
      options?.status ?? (Number(totalFee) === 0 ? 'Paid' : 'Pending');

    const [createdTransaction] = await this.databaseService.db
      .insert(paymentTransaction)
      .values({
        transDate: now,
        userId,
        status,
        amount: totalFee,
        gatewayOrderId: options?.gatewayOrderId ?? null,
        response: JSON.stringify({
          source: 'enrollment',
          totalFee,
          ...(options?.gatewayOrderId
            ? {
                gatewayOrderId: options.gatewayOrderId,
                gateway: options.gatewayResponse,
              }
            : {}),
        }),
        sportsId,
        isActive: 1,
        createdOn: now,
        modifiedOn: now,
      })
      .returning();

    return createdTransaction;
  }

  private isSuperAdminActor(actingUser?: JwtPayload) {
    return (
      actingUser?.roles?.some((role) => role.roleName === SUPER_ADMIN_ROLE) ??
      false
    );
  }

  private isCoachActor(actingUser?: JwtPayload) {
    return (
      actingUser?.roles?.some((role) => role.roleName === COACH_ROLE) ?? false
    );
  }

  private canUseAlternateEnrollmentMobile(actingUser?: JwtPayload) {
    if (!actingUser?.mobileNo) {
      return true;
    }

    return this.isSuperAdminActor(actingUser);
  }

  private resolveSessionMobileConstraint(
    actingUser?: JwtPayload,
  ): string | undefined {
    if (!actingUser?.mobileNo || this.canUseAlternateEnrollmentMobile(actingUser)) {
      return undefined;
    }

    return actingUser.mobileNo;
  }

  private async assertActingSessionUserActive(actingUser?: JwtPayload) {
    if (!actingUser?.sub) {
      return;
    }

    const [record] = await this.databaseService.db
      .select({ isActive: user.isActive })
      .from(user)
      .where(and(eq(user.userId, actingUser.sub), eq(user.isDeleted, 0)))
      .limit(1);

    if (!record || record.isActive !== 1) {
      throw new ForbiddenException(ENROLLMENT_BLOCKED_SESSION_DEACTIVATED_MESSAGE);
    }
  }

  private async assertEnrollmentMobileEligible(
    mobileNo: string,
    actingUser?: JwtPayload,
  ) {
    if (this.isSuperAdminActor(actingUser)) {
      return;
    }

    const linkedUsers =
      await this.authorizationService.findLinkedUsersByMobile(mobileNo);

    if (linkedUsers.length > 0) {
      return;
    }

    const includingInactive =
      await this.authorizationService.findUsersByMobileIncludingInactive(
        mobileNo,
      );

    if (
      includingInactive.length > 0 &&
      includingInactive.every((record) => record.isActive !== 1)
    ) {
      throw new ForbiddenException(
        ENROLLMENT_BLOCKED_MOBILE_DEACTIVATED_MESSAGE,
      );
    }
  }

  private async assertPublicEnrollmentGuards(
    mobileNo: string,
    actingUser?: JwtPayload,
  ) {
    await this.assertActingSessionUserActive(actingUser);
    await this.assertEnrollmentMobileEligible(mobileNo, actingUser);
  }

  private applyAdminDiscountAmount(
    quote: EnrollmentFeeQuote,
    adminDiscountAmount: number,
  ): EnrollmentFeeQuote {
    const originalRegistrationFee = quote.originalRegistrationFee;
    const originalEnrollmentFee = quote.originalEnrollmentFee;
    const originalTotalFee = quote.originalTotalFee;
    const originalTotal = Number(originalTotalFee);

    if (adminDiscountAmount < 0) {
      throw new BadRequestException('Admin discount amount cannot be negative');
    }

    if (adminDiscountAmount > originalTotal) {
      throw new BadRequestException(
        'Admin discount amount cannot exceed the total fee',
      );
    }

    let remainingDiscount = adminDiscountAmount;
    let enrollmentFee = Number(originalEnrollmentFee);
    let registrationFee = Number(originalRegistrationFee);

    const enrollmentReduction = Math.min(remainingDiscount, enrollmentFee);
    enrollmentFee -= enrollmentReduction;
    remainingDiscount -= enrollmentReduction;

    registrationFee -= remainingDiscount;

    const totalFee = this.sumAmounts(
      registrationFee.toFixed(2),
      enrollmentFee.toFixed(2),
    );

    return {
      ...quote,
      registrationFee: registrationFee.toFixed(2),
      enrollmentFee: enrollmentFee.toFixed(2),
      totalFee,
      memberDiscountApplied: false,
      memberDiscountPercent: 0,
      memberDiscountAmount: '0.00',
      adminDiscountAllowed: true,
      adminDiscountApplied: adminDiscountAmount > 0,
      adminDiscountAmount: adminDiscountAmount.toFixed(2),
    };
  }

  /** Users on this mobile who hold the Member role or a member-level fee concession. */
  private async findMemberUserIdsForMobile(mobileNo: string) {
    const linkedUsers =
      await this.authorizationService.findLinkedUsersByMobile(mobileNo);

    if (linkedUsers.length === 0) {
      return [];
    }

    const linkedUserIds = linkedUsers.map((linkedUser) => linkedUser.userId);

    const [memberRoleRows, concessionRows] = await Promise.all([
      this.databaseService.db
        .select({ userId: userRole.userId })
        .from(userRole)
        .innerJoin(role, eq(userRole.roleId, role.roleId))
        .where(
          and(
            inArray(userRole.userId, linkedUserIds),
            eq(userRole.isDeleted, 0),
            eq(userRole.isActive, 1),
            eq(role.roleName, MEMBER_ROLE),
          ),
        ),
      this.databaseService.db
        .select({ userId: user.userId })
        .from(user)
        .where(
          and(
            inArray(user.userId, linkedUserIds),
            eq(user.isDeleted, 0),
            gte(user.feeConcession, MEMBER_FEE_DISCOUNT_PERCENT),
          ),
        ),
    ]);

    return [
      ...new Set([
        ...memberRoleRows.map((row) => row.userId),
        ...concessionRows.map((row) => row.userId),
      ]),
    ];
  }

  async getHouseholdEnrollmentOptions(
    dto: HouseholdEnrollmentOptionsDto,
    actingUser?: JwtPayload,
  ) {
    const verification = await this.otpService.validateVerificationToken(
      dto.verificationToken,
      'enrollment',
    );

    await this.assertPublicEnrollmentGuards(
      verification.mobileNo,
      actingUser,
    );

    const sessionMobileNo = this.resolveSessionMobileConstraint(actingUser);

    if (sessionMobileNo && verification.mobileNo !== sessionMobileNo) {
      throw new BadRequestException(
        'Enrollment mobile number must match your logged-in mobile number',
      );
    }

    return this.userService.findMobileProfileOptions(verification.mobileNo);
  }

  /** Member + family rows only (excludes other linked students/coaches on the mobile). */
  private async findMemberHouseholdOptionsForMobile(mobileNo: string) {
    const options = await this.userService.findMobileProfileOptions(mobileNo);

    return options.filter(
      (option) =>
        option.familyMemberId != null ||
        option.relationship === 'Member' ||
        option.relationship === 'Member (Self)',
    );
  }

  /**
   * Member discount applies only to a person picked from the member's household
   * list (new enrollments) or, for renewals, to a student who belongs to it.
   */
  private async resolveMemberDiscountPercent(input: {
    mobileNo: string;
    aadharNo?: string;
    selectedFamilyUserId?: number;
    selectedFamilyMemberId?: number;
    isRenewal?: boolean;
  }) {
    if (
      !input.isRenewal &&
      !input.selectedFamilyUserId &&
      !input.selectedFamilyMemberId
    ) {
      return 0;
    }

    const options = await this.findMemberHouseholdOptionsForMobile(
      input.mobileNo,
    );

    const eligible = input.isRenewal
      ? options.some((option) => option.aadharNo === input.aadharNo)
      : options.some((option) => {
          if (!option.canEnrollOnThisMobile) {
            return false;
          }

          if (input.aadharNo && option.aadharNo !== input.aadharNo) {
            return false;
          }

          if (input.selectedFamilyMemberId) {
            return option.familyMemberId === input.selectedFamilyMemberId;
          }

          if (input.selectedFamilyUserId) {
            return option.userId === input.selectedFamilyUserId;
          }

          return false;
        });

    return eligible ? MEMBER_FEE_DISCOUNT_PERCENT : 0;
  }

  private applyPercentDiscount(amount: string, discountPercent: number) {
    const numericAmount = Number(amount);

    return (numericAmount * (1 - discountPercent / 100)).toFixed(2);
  }

  private buildFeeQuoteWithMemberDiscount(
    base: Omit<
      EnrollmentFeeQuote,
      | 'originalRegistrationFee'
      | 'originalEnrollmentFee'
      | 'originalTotalFee'
      | 'memberDiscountApplied'
      | 'memberDiscountPercent'
      | 'memberDiscountAmount'
      | 'adminDiscountAllowed'
      | 'adminDiscountApplied'
      | 'adminDiscountAmount'
    >,
    memberDiscountPercent: number,
  ): EnrollmentFeeQuote {
    const originalRegistrationFee = base.registrationFee;
    const originalEnrollmentFee = base.enrollmentFee;
    const originalTotalFee = base.totalFee;

    if (memberDiscountPercent <= 0) {
      return {
        ...base,
        originalRegistrationFee,
        originalEnrollmentFee,
        originalTotalFee,
        memberDiscountApplied: false,
        memberDiscountPercent: 0,
        memberDiscountAmount: '0.00',
        adminDiscountAllowed: false,
        adminDiscountApplied: false,
        adminDiscountAmount: '0.00',
      };
    }

    const registrationFee = this.applyPercentDiscount(
      originalRegistrationFee,
      memberDiscountPercent,
    );
    const enrollmentFee = this.applyPercentDiscount(
      originalEnrollmentFee,
      memberDiscountPercent,
    );
    const totalFee = this.sumAmounts(registrationFee, enrollmentFee);
    const memberDiscountAmount = (
      Number(originalTotalFee) - Number(totalFee)
    ).toFixed(2);

    return {
      ...base,
      registrationFee,
      enrollmentFee,
      totalFee,
      originalRegistrationFee,
      originalEnrollmentFee,
      originalTotalFee,
      memberDiscountApplied: true,
      memberDiscountPercent,
      memberDiscountAmount,
      adminDiscountAllowed: false,
      adminDiscountApplied: false,
      adminDiscountAmount: '0.00',
    };
  }

  private sumAmounts(registrationFee: string, enrollmentFee: string) {
    return (Number(registrationFee) + Number(enrollmentFee)).toFixed(2);
  }

  private async getStudentRoleId() {
    const [studentRole] = await this.databaseService.db
      .select({ roleId: role.roleId })
      .from(role)
      .where(and(eq(role.roleName, STUDENT_ROLE), eq(role.isDeleted, 0)))
      .limit(1);

    if (!studentRole) {
      throw new NotFoundException(
        'Student role is not configured. Please contact administrator.',
      );
    }

    return studentRole.roleId;
  }

  /** Student role row is global (sports_id null). Sport enrollment lives on enrollment table. */
  private async ensureStudentUserRole(
    userId: number,
    roleId: number,
    now: Date,
  ) {
    const [existingUserRole] = await this.databaseService.db
      .select()
      .from(userRole)
      .where(
        and(
          eq(userRole.userId, userId),
          eq(userRole.roleId, roleId),
          isNull(userRole.sportsId),
          eq(userRole.isDeleted, 0),
        ),
      )
      .limit(1);

    if (existingUserRole) {
      return existingUserRole;
    }

    const [createdUserRole] = await this.databaseService.db
      .insert(userRole)
      .values({
        userId,
        roleId,
        sportsId: null,
        isActive: 1,
        createdOn: now,
        modifiedOn: now,
      })
      .returning();

    return createdUserRole;
  }

  /** Paid, active seat in this sport (valid through end date inclusive). */
  private async hasOtherActiveEnrollmentInSport(
    aadharNo: string,
    sportsId: number,
    excludeEnrollmentId?: number,
  ) {
    const conditions = [
      eq(user.aadharNo, aadharNo),
      eq(user.isDeleted, 0),
      eq(enrollment.isDeleted, 0),
      eq(enrollment.isActive, 1),
      eq(enrollment.sportsId, sportsId),
      eq(enrollment.transactionStatus, 'Paid'),
      gte(enrollment.endDate, this.formatDate(new Date())),
    ];

    if (excludeEnrollmentId !== undefined) {
      conditions.push(ne(enrollment.enrollmentId, excludeEnrollmentId));
    }

    const [existingEnrollment] = await this.databaseService.db
      .select({ enrollmentId: enrollment.enrollmentId })
      .from(enrollment)
      .innerJoin(user, eq(enrollment.userId, user.userId))
      .where(and(...conditions))
      .limit(1);

    return Boolean(existingEnrollment);
  }

  /** Only confirmed (paid) enrollments block a new registration for the same sport. */
  private async isAlreadyEnrolledInSport(aadharNo: string, sportsId: number) {
    return this.hasOtherActiveEnrollmentInSport(aadharNo, sportsId);
  }

  private async assertNotAlreadyEnrolledInSport(
    aadharNo: string,
    sportsId: number,
  ) {
    const alreadyEnrolled = await this.isAlreadyEnrolledInSport(
      aadharNo,
      sportsId,
    );

    if (alreadyEnrolled) {
      const sport = await this.sportsService.findOne(sportsId);
      throw new ConflictException(
        alreadyEnrolledInSportMessage(sport.sportsName),
      );
    }
  }

  private isEnrollmentPeriodCurrent(record: {
    isActive: number;
    endDate: string;
    transactionStatus: string | null;
  }) {
    if (record.transactionStatus !== 'Paid') {
      return false;
    }

    if (record.isActive !== 1) {
      return false;
    }

    const today = this.formatDate(new Date());

    return record.endDate > today;
  }

  /** Another paid enrollment row exists for same student + sport (e.g. after fresh enroll). */
  private async hasNewerPaidEnrollmentForSport(
    aadharNo: string,
    sportsId: number,
    enrollmentId: number,
  ) {
    const [row] = await this.databaseService.db
      .select({ enrollmentId: enrollment.enrollmentId })
      .from(enrollment)
      .innerJoin(user, eq(enrollment.userId, user.userId))
      .where(
        and(
          eq(user.aadharNo, aadharNo),
          eq(user.isDeleted, 0),
          eq(enrollment.sportsId, sportsId),
          eq(enrollment.isDeleted, 0),
          eq(enrollment.transactionStatus, 'Paid'),
          gt(enrollment.enrollmentId, enrollmentId),
        ),
      )
      .limit(1);

    return Boolean(row);
  }

  private async resolveEnrollmentManagementFlags(
    record: {
      enrollmentId: number;
      aadharNo: string;
      sportsId: number;
      slotId: number;
      isActive: number;
      transactionStatus?: string | null;
      endDate: string;
    },
    actingUser?: JwtPayload,
  ) {
    const canExtend =
      record.isActive === 1 && hasSuperAdminAccess(actingUser);

    if (record.isActive === 1) {
      return { canExtend, canActivate: false };
    }

    const activeSeatElsewhere = await this.hasOtherActiveEnrollmentInSport(
      record.aadharNo,
      record.sportsId,
      record.enrollmentId,
    );
    const superseded = await this.hasNewerPaidEnrollmentForSport(
      record.aadharNo,
      record.sportsId,
      record.enrollmentId,
    );

    const slotHasRoom = await this.slotHasRoomForActivation(
      record.slotId,
      record.sportsId,
    );

    return {
      canExtend: false,
      canActivate: !activeSeatElsewhere && !superseded && slotHasRoom,
    };
  }

  private async shouldHideEnrollmentFromMemberPortal(record: {
    enrollmentId: number;
    aadharNo: string;
    sportsId: number;
    isActive: number;
  }) {
    if (
      await this.hasNewerPaidEnrollmentForSport(
        record.aadharNo,
        record.sportsId,
        record.enrollmentId,
      )
    ) {
      return true;
    }

    if (record.isActive !== 1) {
      return this.hasOtherActiveEnrollmentInSport(
        record.aadharNo,
        record.sportsId,
        record.enrollmentId,
      );
    }

    return false;
  }

  private async computeCanRenewForRecord(record: {
    enrollmentId: number;
    aadharNo: string;
    sportsId: number;
    isActive: number;
    endDate: string;
    transactionStatus: string | null;
  }) {
    if (!this.canRenewEnrollmentRecord(record)) {
      return false;
    }

    if (
      await this.hasOtherActiveEnrollmentInSport(
        record.aadharNo,
        record.sportsId,
        record.enrollmentId,
      )
    ) {
      return false;
    }

    if (
      await this.hasNewerPaidEnrollmentForSport(
        record.aadharNo,
        record.sportsId,
        record.enrollmentId,
      )
    ) {
      return false;
    }

    return true;
  }

  private canRenewEnrollmentRecord(record: {
    isActive: number;
    endDate: string;
    transactionStatus: string | null;
  }) {
    if (record.transactionStatus !== 'Paid') {
      return false;
    }

    if (record.isActive !== 1) {
      return false;
    }

    return !this.isEnrollmentPeriodCurrent(record);
  }

  private async validateRenewalEnrollment(
    enrollmentId: number,
    aadharNo: string,
    sportsId: number,
  ) {
    const [row] = await this.databaseService.db
      .select({
        enrollmentId: enrollment.enrollmentId,
        userId: enrollment.userId,
        sportsId: enrollment.sportsId,
        isActive: enrollment.isActive,
        endDate: enrollment.endDate,
        transactionStatus: enrollment.transactionStatus,
        aadharNo: user.aadharNo,
        userIsActive: user.isActive,
      })
      .from(enrollment)
      .innerJoin(user, eq(enrollment.userId, user.userId))
      .where(
        and(
          eq(enrollment.enrollmentId, enrollmentId),
          eq(enrollment.isDeleted, 0),
          eq(user.isDeleted, 0),
        ),
      )
      .limit(1);

    if (!row) {
      throw new NotFoundException('Enrollment not found for renewal');
    }

    if (row.aadharNo !== aadharNo) {
      throw new ForbiddenException(
        'This enrollment does not belong to the provided Aadhar number',
      );
    }

    if (row.userIsActive !== 1) {
      throw new ForbiddenException(
        ENROLLMENT_BLOCKED_STUDENT_DEACTIVATED_MESSAGE,
      );
    }

    if (row.sportsId !== sportsId) {
      throw new BadRequestException(
        'Renewal sport must match the existing enrollment sport',
      );
    }

    if (!this.canRenewEnrollmentRecord(row)) {
      throw new BadRequestException(
        'This enrollment is not eligible for renewal',
      );
    }

    if (
      await this.hasOtherActiveEnrollmentInSport(
        aadharNo,
        sportsId,
        enrollmentId,
      )
    ) {
      throw new BadRequestException(
        'You still have another active enrollment for this sport. Renewal opens after the validity end date or after coach/admin deactivation.',
      );
    }

    if (row.isActive !== 1) {
      throw new BadRequestException(
        'This enrollment was deactivated. Start a fresh enrollment from the payment date — registration fee applies again.',
      );
    }

    if (
      await this.hasNewerPaidEnrollmentForSport(
        aadharNo,
        sportsId,
        enrollmentId,
      )
    ) {
      throw new BadRequestException(
        'A newer enrollment already exists for this student and sport. Renew the latest enrollment only.',
      );
    }

    return row;
  }

  async checkEnrollmentEligibility(
    dto: CheckEnrollmentEligibilityDto,
    actingUser?: JwtPayload,
  ) {
    await this.assertActingSessionUserActive(actingUser);

    await this.sportsService.findOne(dto.sportsId);

    const alreadyEnrolled = await this.isAlreadyEnrolledInSport(
      dto.aadharNo,
      dto.sportsId,
    );

    const mayDiscloseRenewal = await this.mayDiscloseRenewalEligibility(
      dto,
      actingUser,
    );

    let canRenew = false;
    let renewEnrollmentId: number | null = null;

    if (mayDiscloseRenewal) {
      const latest = await this.findLatestPaidEnrollmentForSport(
        dto.aadharNo,
        dto.sportsId,
      );

      if (
        latest &&
        (await this.computeCanRenewForRecord({
          enrollmentId: latest.enrollmentId,
          aadharNo: dto.aadharNo,
          sportsId: dto.sportsId,
          isActive: latest.isActive,
          endDate: latest.endDate,
          transactionStatus: latest.transactionStatus,
        }))
      ) {
        canRenew = true;
        renewEnrollmentId = latest.enrollmentId;
      }
    }

    const sport = await this.sportsService.findOne(dto.sportsId);

    return {
      alreadyEnrolled,
      canRenew,
      renewEnrollmentId,
      message: alreadyEnrolled
        ? alreadyEnrolledInSportMessage(sport.sportsName)
        : canRenew
          ? 'You can renew this sport enrollment and choose a new payment period.'
          : !alreadyEnrolled && !mayDiscloseRenewal
            ? 'Verify your mobile or sign in to see renewal options for this sport.'
            : null,
    };
  }

  private async mayDiscloseRenewalEligibility(
    dto: CheckEnrollmentEligibilityDto,
    actingUser?: JwtPayload,
  ): Promise<boolean> {
    if (actingUser?.mobileNo) {
      return this.isMobileLinkedToAadhar(actingUser.mobileNo, dto.aadharNo);
    }

    if (!dto.verificationToken?.trim()) {
      return false;
    }

    try {
      const verification = await this.otpService.assertActiveVerificationToken(
        dto.verificationToken!,
        'enrollment',
      );
      return this.isMobileLinkedToAadhar(
        verification.mobileNo,
        dto.aadharNo,
      );
    } catch {
      return false;
    }
  }

  private async isMobileLinkedToAadhar(
    mobileNo: string,
    aadharNo: string,
  ): Promise<boolean> {
    const [row] = await this.databaseService.db
      .select({ mobileNo: user.mobileNo })
      .from(user)
      .where(and(eq(user.aadharNo, aadharNo), eq(user.isDeleted, 0)))
      .limit(1);

    if (!row) {
      const [enrollmentRow] = await this.databaseService.db
        .select({ mobileNo: enrollment.mobileNo })
        .from(enrollment)
        .innerJoin(user, eq(user.userId, enrollment.userId))
        .where(
          and(
            eq(user.aadharNo, aadharNo),
            eq(enrollment.isDeleted, 0),
            eq(user.isDeleted, 0),
          ),
        )
        .orderBy(desc(enrollment.enrollmentId))
        .limit(1);

      return enrollmentRow?.mobileNo === mobileNo;
    }

    return row.mobileNo === mobileNo;
  }

  private async findLatestPaidEnrollmentForSport(
    aadharNo: string,
    sportsId: number,
  ) {
    const [row] = await this.databaseService.db
      .select({
        enrollmentId: enrollment.enrollmentId,
        isActive: enrollment.isActive,
        endDate: enrollment.endDate,
        transactionStatus: enrollment.transactionStatus,
      })
      .from(enrollment)
      .innerJoin(user, eq(enrollment.userId, user.userId))
      .where(
        and(
          eq(user.aadharNo, aadharNo),
          eq(user.isDeleted, 0),
          eq(enrollment.isDeleted, 0),
          eq(enrollment.sportsId, sportsId),
          eq(enrollment.transactionStatus, 'Paid'),
        ),
      )
      .orderBy(desc(enrollment.enrollmentId))
      .limit(1);

    return row ?? null;
  }

  private async findUserByAadhar(aadharNo: string) {
    const [existingUser] = await this.databaseService.db
      .select()
      .from(user)
      .where(and(eq(user.aadharNo, aadharNo), eq(user.isDeleted, 0)))
      .limit(1);

    return existingUser ?? null;
  }

  private async assertEnrollmentAccess(
    aadharNo: string,
    mobileNo: string,
    sessionMobileNo?: string,
  ) {
    if (sessionMobileNo && mobileNo !== sessionMobileNo) {
      throw new BadRequestException(
        'Enrollment mobile number must match your logged-in mobile number',
      );
    }

    const existingUser = await this.findUserByAadhar(aadharNo);

    if (!existingUser) {
      return null;
    }

    if (existingUser.isActive !== 1) {
      throw new ForbiddenException(
        ENROLLMENT_BLOCKED_STUDENT_DEACTIVATED_MESSAGE,
      );
    }

    if (existingUser.mobileNo === mobileNo) {
      return existingUser;
    }

    const linkedUsers =
      await this.authorizationService.findLinkedUsersByMobile(mobileNo);
    let isLinked = linkedUsers.some(
      (linkedUser) => linkedUser.userId === existingUser.userId,
    );

    if (!isLinked) {
      const [enrollmentLink] = await this.databaseService.db
        .select({ enrollmentId: enrollment.enrollmentId })
        .from(enrollment)
        .where(
          and(
            eq(enrollment.userId, existingUser.userId),
            eq(enrollment.mobileNo, mobileNo),
            eq(enrollment.isDeleted, 0),
          ),
        )
        .limit(1);

      isLinked = Boolean(enrollmentLink);
    }

    if (!isLinked) {
      throw new ConflictException(AADHAR_NOT_LINKED_TO_MOBILE_MESSAGE);
    }

    return existingUser;
  }

  async initiateEnrollmentVerification(
    dto: InitiateEnrollmentVerificationDto,
    actingUser?: JwtPayload,
  ) {
    await this.assertPublicEnrollmentGuards(dto.mobileNo, actingUser);

    const sessionMobileNo = this.resolveSessionMobileConstraint(actingUser);

    if (sessionMobileNo && dto.mobileNo !== sessionMobileNo) {
      throw new BadRequestException(
        'Enrollment mobile number must match your logged-in mobile number',
      );
    }

    const linkedUsers =
      await this.authorizationService.findLinkedUsersByMobile(dto.mobileNo);
    const mobileRegistered = linkedUsers.length > 0;

    await this.otpService.sendOtp({
      mobileNo: dto.mobileNo,
      purpose: 'enrollment',
    });

    return {
      message: OTP_SENT_TO_MOBILE_MESSAGE,
      mobileNo: dto.mobileNo,
      mobileRegistered,
      linkedAccountCount: linkedUsers.length,
      infoMessage: mobileRegistered
        ? MOBILE_ALREADY_REGISTERED_MESSAGE
        : MOBILE_NEW_REGISTRATION_MESSAGE,
    };
  }

  private async getActiveSubCategoriesForSport(sportsId: number) {
    return this.databaseService.db
      .select({
        categoryId: sportsSubCategory.categoryId,
        categoryName: sportsSubCategory.categoryName,
      })
      .from(sportsSubCategory)
      .where(
        and(
          eq(sportsSubCategory.sportsId, sportsId),
          eq(sportsSubCategory.isDeleted, 0),
          eq(sportsSubCategory.isActive, 1),
        ),
      )
      .orderBy(sportsSubCategory.categoryId);
  }

  private async findActiveEnrollmentFee(
    sportsId: number,
    periodId: number,
    categoryId: number | null,
  ) {
    const conditions = [
      eq(fees.sportsId, sportsId),
      eq(fees.periodId, periodId),
      eq(fees.isDeleted, 0),
      eq(fees.isActive, 1),
    ];

    if (categoryId === null) {
      conditions.push(isNull(fees.categoryId));
    } else {
      conditions.push(eq(fees.categoryId, categoryId));
    }

    const [record] = await this.databaseService.db
      .select({
        feeId: fees.feeId,
        amount: fees.amount,
        categoryId: fees.categoryId,
        categoryName: sportsSubCategory.categoryName,
      })
      .from(fees)
      .leftJoin(
        sportsSubCategory,
        eq(fees.categoryId, sportsSubCategory.categoryId),
      )
      .where(and(...conditions))
      .limit(1);

    return record;
  }

  async calculateFees(
    dto: CalculateEnrollmentFeesDto,
    actingUser?: JwtPayload,
  ): Promise<EnrollmentFeeQuote> {
    await this.assertActingSessionUserActive(actingUser);

    const isSuperAdminActor = this.isSuperAdminActor(actingUser);

    if (
      !isSuperAdminActor &&
      dto.adminDiscountAmount !== undefined &&
      dto.adminDiscountAmount > 0
    ) {
      throw new ForbiddenException(
        'Only Super Admin can preview a manual discount on fees',
      );
    }

    let memberDiscountPercent = 0;

    const skipRegistrationFee = await this.shouldSkipRegistrationFeeForRenewal(
      dto.renewEnrollmentId,
      dto.aadharNo,
      dto.sportsId,
    );

    if (!isSuperAdminActor) {
      if (skipRegistrationFee && actingUser?.mobileNo) {
        memberDiscountPercent = await this.resolveMemberDiscountPercent({
          mobileNo: actingUser.mobileNo,
          aadharNo: dto.aadharNo,
          isRenewal: true,
        });
      } else if (dto.verificationToken) {
        const verification = await this.otpService.validateVerificationToken(
          dto.verificationToken,
          'enrollment',
        );

        memberDiscountPercent = await this.resolveMemberDiscountPercent({
          mobileNo: verification.mobileNo,
          aadharNo: dto.aadharNo,
          selectedFamilyUserId: dto.selectedFamilyUserId,
          selectedFamilyMemberId: dto.selectedFamilyMemberId,
          isRenewal: skipRegistrationFee,
        });
      }
    }

    const quote = await this.calculateFeesWithMemberDiscount(
      dto,
      memberDiscountPercent,
      { skipRegistrationFee },
    );

    let projectedCoverageStart: string | undefined;
    let projectedCoverageEnd: string | undefined;
    let renewalAnchoredToPaymentDate: boolean | undefined;

    if (dto.renewEnrollmentId && dto.aadharNo?.trim()) {
      const renewalRow = await this.validateRenewalEnrollment(
        dto.renewEnrollmentId,
        dto.aadharNo.trim(),
        dto.sportsId,
      );

      const coverage = this.resolveEnrollmentCoverageDates(quote.months, {
        previousEndDate: renewalRow.endDate,
        continuousFromPreviousEnd: true,
      });

      projectedCoverageStart = coverage.startDate;
      projectedCoverageEnd = coverage.endDate;
      renewalAnchoredToPaymentDate = coverage.renewalAnchoredToPaymentDate;
    }

    let feeQuote: EnrollmentFeeQuote = {
      ...quote,
      adminDiscountAllowed: isSuperAdminActor,
      isRenewal: skipRegistrationFee,
      projectedCoverageStart,
      projectedCoverageEnd,
      renewalAnchoredToPaymentDate,
    };

    if (
      isSuperAdminActor &&
      dto.adminDiscountAmount !== undefined &&
      dto.adminDiscountAmount !== null
    ) {
      feeQuote = this.applyAdminDiscountAmount(
        {
          ...feeQuote,
          adminDiscountAllowed: true,
          adminDiscountApplied: false,
          adminDiscountAmount: '0.00',
        },
        dto.adminDiscountAmount,
      );
    }

    return feeQuote;
  }

  private async shouldSkipRegistrationFeeForRenewal(
    renewEnrollmentId: number | undefined,
    aadharNo: string | undefined,
    sportsId: number | undefined,
  ) {
    if (!renewEnrollmentId || !aadharNo?.trim() || sportsId === undefined) {
      return false;
    }

    await this.validateRenewalEnrollment(
      renewEnrollmentId,
      aadharNo.trim(),
      sportsId,
    );

    return true;
  }

  private async calculateFeesWithMemberDiscount(
    dto: CalculateEnrollmentFeesDto,
    memberDiscountPercent: number,
    options?: { skipRegistrationFee?: boolean },
  ): Promise<EnrollmentFeeQuote> {
    const sport = await this.sportsService.findOne(dto.sportsId);
    const period = await this.feePeriodService.findOne(dto.periodId);
    const subCategories = await this.getActiveSubCategoriesForSport(
      dto.sportsId,
    );
    const requiresSubCategory = subCategories.length > 0;

    if (requiresSubCategory && (dto.categoryId === undefined || dto.categoryId === null)) {
      throw new BadRequestException(
        'Sub-category is required for the selected sport',
      );
    }

    if (dto.categoryId !== undefined && dto.categoryId !== null) {
      const category = await this.sportsSubCategoryService.findOne(
        dto.categoryId,
      );

      if (category.sportsId !== dto.sportsId) {
        throw new BadRequestException(
          'Selected sub-category does not belong to the chosen sport',
        );
      }
    }

    const feeRecord = await this.findActiveEnrollmentFee(
      dto.sportsId,
      dto.periodId,
      dto.categoryId ?? null,
    );

    if (!feeRecord) {
      throw new NotFoundException(
        'No enrollment fee found for the selected sport, sub-category, and period',
      );
    }

    const registrationFee = options?.skipRegistrationFee
      ? '0.00'
      : Number(sport.registrationFee).toFixed(2);
    const enrollmentFee = Number(feeRecord.amount).toFixed(2);

    return this.buildFeeQuoteWithMemberDiscount(
      {
        sportsId: sport.sportsId,
        sportsName: sport.sportsName,
        categoryId: dto.categoryId ?? null,
        categoryName: feeRecord.categoryName ?? null,
        periodId: period.periodId,
        periodName: period.periodName,
        months: period.months,
        registrationFee,
        enrollmentFee,
        totalFee: this.sumAmounts(registrationFee, enrollmentFee),
        requiresSubCategory,
      },
      memberDiscountPercent,
    );
  }

  private async preparePublicEnrollmentContext(
    dto: PublicCreateEnrollmentDto,
    actingUser?: JwtPayload,
    options?: {
      fromPaidCheckout?: boolean;
      checkoutSuperAdminActor?: boolean;
    },
  ): Promise<PublicEnrollmentPersistContext> {
    if (dto.acceptedTerms !== true) {
      throw new BadRequestException(
        'You must accept the terms and conditions',
      );
    }

    await this.assertPublicEnrollmentGuards(dto.mobileNo, actingUser);

    const jwtSuperAdmin = this.isSuperAdminActor(actingUser);
    const privilegedFeesFromCheckout =
      options?.fromPaidCheckout === true &&
      options.checkoutSuperAdminActor === true;
    const isSuperAdminActor = jwtSuperAdmin || privilegedFeesFromCheckout;

    if (
      !isSuperAdminActor &&
      dto.adminDiscountAmount !== undefined &&
      dto.adminDiscountAmount > 0
    ) {
      throw new ForbiddenException(
        'Only Super Admin can apply a manual discount during enrollment',
      );
    }

    const sessionMobileNo = this.resolveSessionMobileConstraint(actingUser);

    const existingUser = await this.assertEnrollmentAccess(
      dto.aadharNo,
      dto.mobileNo,
      sessionMobileNo,
    );
    const isRenewal = dto.renewEnrollmentId != null;

    if (isRenewal) {
      if (dto.selectedFamilyUserId || dto.selectedFamilyMemberId) {
        throw new BadRequestException(
          'Renewal applies only to the student on this enrollment. Do not select another household member.',
        );
      }

      await this.validateRenewalEnrollment(
        dto.renewEnrollmentId!,
        dto.aadharNo,
        dto.sportsId,
      );
    } else {
      await this.assertNotAlreadyEnrolledInSport(dto.aadharNo, dto.sportsId);
    }

    let feeQuote = await this.calculateFeesWithMemberDiscount(
      {
        sportsId: dto.sportsId,
        periodId: dto.periodId,
        categoryId: dto.categoryId,
      },
      isSuperAdminActor
        ? 0
        : await this.resolveMemberDiscountPercent({
            mobileNo: dto.mobileNo,
            aadharNo: dto.aadharNo,
            selectedFamilyUserId: dto.selectedFamilyUserId,
            selectedFamilyMemberId: dto.selectedFamilyMemberId,
            isRenewal,
          }),
      { skipRegistrationFee: isRenewal },
    );

    if (isSuperAdminActor) {
      if (dto.adminDiscountAmount !== undefined && dto.adminDiscountAmount !== null) {
        feeQuote = this.applyAdminDiscountAmount(
          {
            ...feeQuote,
            adminDiscountAllowed: true,
            adminDiscountApplied: false,
            adminDiscountAmount: '0.00',
          },
          dto.adminDiscountAmount,
        );
      } else {
        feeQuote = {
          ...feeQuote,
          adminDiscountAllowed: true,
          adminDiscountApplied: false,
          adminDiscountAmount: '0.00',
        };
      }
    }

    const slotCapacityOptions =
      dto.renewEnrollmentId != null
        ? { excludeEnrollmentId: dto.renewEnrollmentId }
        : undefined;

    const availableSlots = await this.getActiveSlotsForSport(
      feeQuote.sportsId,
      feeQuote.categoryId,
      slotCapacityOptions,
    );

    let resolvedSlotId: number;

    if (dto.slotId !== undefined && dto.slotId !== null) {
      await this.validateEnrollmentSlot(
        dto.slotId,
        feeQuote.sportsId,
        feeQuote.categoryId,
        slotCapacityOptions,
      );
      resolvedSlotId = dto.slotId;
    } else if (availableSlots.length === 1) {
      resolvedSlotId = availableSlots[0].slotId;
    } else if (availableSlots.length > 1) {
      throw new BadRequestException(
        'Slot is required for the selected sport',
      );
    } else {
      throw new BadRequestException(
        'No time slot is configured for the selected sport',
      );
    }

    if (!options?.fromPaidCheckout) {
      await this.assertStudentProfilePhotoIfNeeded(existingUser, dto);
    }

    return {
      feeQuote,
      existingUser,
      resolvedSlotId,
      isSuperAdminActor,
    };
  }

  private async assertStudentProfilePhotoIfNeeded(
    existingUser: typeof user.$inferSelect | null,
    dto: PublicCreateEnrollmentDto,
  ) {
    if (dto.renewEnrollmentId != null) {
      return;
    }

    if (dto.photoUrl?.trim()) {
      return;
    }

    if (existingUser) {
      const detail = await this.userDetailService.findByUserId(
        existingUser.userId,
      );

      if (detail?.photoUrl?.trim()) {
        return;
      }
    }

    throw new BadRequestException(
      'Please upload a student photo before continuing. This is required only once per student.',
    );
  }

  /** Fills only the profile fields that are still empty; existing details are never overwritten. */
  private async completeMissingProfileDetails(
    existingUser: typeof user.$inferSelect,
    dto: PublicCreateEnrollmentDto,
  ) {
    const detail = await this.userDetailService.findByUserId(existingUser.userId);
    const fatherName =
      detail?.fatherName?.trim() && detail.fatherName.trim() !== '—'
        ? detail.fatherName
        : dto.fatherName;

    const isComplete =
      detail &&
      fatherName === detail.fatherName &&
      detail.correspondenceAddress?.trim() &&
      detail.bloodGroup &&
      detail.pincode &&
      detail.dateOfBirth &&
      detail.emergencyNumber;

    if (isComplete) {
      return;
    }

    await this.userDetailService.upsertForUser({
      userId: existingUser.userId,
      name: detail?.name ?? existingUser.name,
      fatherName,
      correspondenceAddress: detail?.correspondenceAddress?.trim()
        ? detail.correspondenceAddress
        : dto.address,
      permanentAddress: detail?.permanentAddress ?? null,
      bloodGroup: detail?.bloodGroup || dto.bloodGroup,
      pincode: detail?.pincode || dto.pincode,
      dateOfBirth: detail?.dateOfBirth || dto.dateOfBirth,
      emergencyNumber: detail?.emergencyNumber || dto.emergencyNumber,
      occupation: detail?.occupation ?? null,
    });
  }

  private async applyPhotoUrlIfMissing(
    userId: number,
    dto: PublicCreateEnrollmentDto,
  ) {
    const photoUrl = dto.photoUrl?.trim();

    if (!photoUrl) {
      return;
    }

    const detail = await this.userDetailService.findByUserId(userId);

    if (detail?.photoUrl?.trim()) {
      return;
    }

    const [account] = await this.databaseService.db
      .select({
        userId: user.userId,
        name: user.name,
        fatherName: user.fatherName,
      })
      .from(user)
      .where(eq(user.userId, userId))
      .limit(1);

    if (!account) {
      return;
    }

    await this.userDetailService.upsertForUser({
      userId: account.userId,
      name: detail?.name ?? account.name,
      fatherName: detail?.fatherName ?? account.fatherName,
      correspondenceAddress: detail?.correspondenceAddress ?? dto.address,
      permanentAddress: detail?.permanentAddress ?? null,
      bloodGroup: detail?.bloodGroup ?? dto.bloodGroup,
      pincode: detail?.pincode ?? dto.pincode,
      dateOfBirth: detail?.dateOfBirth ?? dto.dateOfBirth,
      emergencyNumber: detail?.emergencyNumber ?? dto.emergencyNumber,
      occupation: detail?.occupation ?? null,
      photoUrl,
    });
  }

  private async persistPublicEnrollment(
    dto: PublicCreateEnrollmentDto,
    context: PublicEnrollmentPersistContext,
    paymentCompletion?: {
      gatewayOrderId: string;
      gatewayResponse: unknown;
    },
  ) {
    if (dto.renewEnrollmentId != null) {
      return this.applyEnrollmentRenewal(
        dto.renewEnrollmentId,
        dto,
        context,
        paymentCompletion,
      );
    }

    const { feeQuote, existingUser, resolvedSlotId, isSuperAdminActor } =
      context;

    const now = new Date();
    const startDate = this.formatDate(now);
    const endDate = this.formatDate(this.addMonths(now, feeQuote.months));

    let enrolledUser = existingUser;

    if (!enrolledUser) {
      [enrolledUser] = await this.databaseService.db
        .insert(user)
        .values({
          aadharNo: dto.aadharNo,
          mobileNo: dto.mobileNo,
          name: dto.name,
          fatherName: dto.fatherName,
          feeConcession: 0,
          publicProfileId: generatePublicProfileId(),
          isActive: 1,
          createdOn: now,
          modifiedOn: now,
        })
        .returning();

      await this.userDetailService.upsertForUser({
        userId: enrolledUser.userId,
        name: dto.name,
        fatherName: dto.fatherName,
        correspondenceAddress: dto.address,
        permanentAddress: null,
        bloodGroup: dto.bloodGroup,
        pincode: dto.pincode,
        dateOfBirth: dto.dateOfBirth,
        emergencyNumber: dto.emergencyNumber,
        occupation: null,
        ...(dto.photoUrl?.trim() ? { photoUrl: dto.photoUrl.trim() } : {}),
      });
    } else {
      await this.completeMissingProfileDetails(enrolledUser, dto);
      await this.applyPhotoUrlIfMissing(enrolledUser.userId, dto);
    }

    const studentRoleId = await this.getStudentRoleId();

    await this.ensureStudentUserRole(enrolledUser.userId, studentRoleId, now);

    if (dto.selectedFamilyMemberId) {
      await this.databaseService.db
        .update(familyMember)
        .set({
          enrolledUserId: enrolledUser.userId,
          modifiedOn: now,
        })
        .where(eq(familyMember.familyMemberId, dto.selectedFamilyMemberId));
    }

    const paymentTransactionRecord = await this.createEnrollmentPaymentTransaction(
      enrolledUser.userId,
      feeQuote.sportsId,
      feeQuote.totalFee,
      now,
      paymentCompletion
        ? {
            status: 'Paid',
            gatewayOrderId: paymentCompletion.gatewayOrderId,
            gatewayResponse: paymentCompletion.gatewayResponse,
          }
        : undefined,
    );

    if (enrolledUser.roleId == null) {
      await this.databaseService.db
        .update(user)
        .set({
          roleId: studentRoleId,
          modifiedOn: now,
        })
        .where(eq(user.userId, enrolledUser.userId));

      enrolledUser = {
        ...enrolledUser,
        roleId: studentRoleId,
      };
    }

    const [createdEnrollment] = await this.databaseService.db
      .insert(enrollment)
      .values({
        userId: enrolledUser.userId,
        mobileNo: dto.mobileNo,
        studentName: existingUser?.name ?? dto.name,
        slotId: resolvedSlotId,
        periodId: feeQuote.periodId,
        sportsId: feeQuote.sportsId,
        categoryId: feeQuote.categoryId ?? null,
        transactionId: paymentTransactionRecord.transactionId,
        transactionStatus: paymentTransactionRecord.status,
        remarks:
          isSuperAdminActor && feeQuote.adminDiscountApplied
            ? `Super Admin discount: Rs ${feeQuote.adminDiscountAmount}`
            : null,
        registrationFee: feeQuote.registrationFee,
        enrollmentFee: feeQuote.enrollmentFee,
        totalFee: feeQuote.totalFee,
        registrationDate: startDate,
        startDate,
        endDate,
        isActive: 1,
        createdOn: now,
        modifiedOn: now,
      })
      .returning();

    if (paymentTransactionRecord.status === 'Paid') {
      await this.recordEnrollmentPaymentLedger({
        enrollmentId: createdEnrollment.enrollmentId,
        transactionId: paymentTransactionRecord.transactionId,
        amount: feeQuote.totalFee,
        paidAt: now,
        coverageStart: startDate,
        coverageEnd: endDate,
      });
    }

    return {
      enrollment: createdEnrollment,
      feeQuote,
      userId: enrolledUser.userId,
      roleId: studentRoleId,
      sportsId: feeQuote.sportsId,
      transactionId: paymentTransactionRecord.transactionId,
    };
  }

  private async recordEnrollmentPaymentLedger(input: {
    enrollmentId: number;
    transactionId: number | null;
    amount: string;
    paidAt: Date;
    coverageStart: string;
    coverageEnd: string;
  }) {
    const now = new Date();

    await this.databaseService.db.insert(enrollmentPaymentLedger).values({
      enrollmentId: input.enrollmentId,
      transactionId: input.transactionId,
      amount: input.amount,
      paidAt: input.paidAt,
      coverageStart: input.coverageStart,
      coverageEnd: input.coverageEnd,
      isActive: 1,
      isDeleted: 0,
      createdOn: now,
      modifiedOn: now,
    });
  }

  private async applyEnrollmentRenewal(
    enrollmentId: number,
    dto: PublicCreateEnrollmentDto,
    context: PublicEnrollmentPersistContext,
    paymentCompletion?: {
      gatewayOrderId: string;
      gatewayResponse: unknown;
    },
  ) {
    const record = await this.findOne(enrollmentId);
    const { feeQuote, resolvedSlotId } = context;
    const now = new Date();
    const coverage = this.resolveEnrollmentCoverageDates(feeQuote.months, {
      previousEndDate: record.endDate,
      continuousFromPreviousEnd: record.isActive === 1,
      paymentDate: now,
    });
    const startDate = coverage.startDate;
    const endDate = coverage.endDate;

    const paymentTransactionRecord = await this.createEnrollmentPaymentTransaction(
      record.userId,
      feeQuote.sportsId,
      feeQuote.totalFee,
      now,
      paymentCompletion
        ? {
            status: 'Paid',
            gatewayOrderId: paymentCompletion.gatewayOrderId,
            gatewayResponse: paymentCompletion.gatewayResponse,
          }
        : undefined,
    );

    await this.databaseService.db
      .update(enrollment)
      .set({
        periodId: feeQuote.periodId,
        slotId: resolvedSlotId,
        categoryId: feeQuote.categoryId ?? null,
        transactionId: paymentTransactionRecord.transactionId,
        transactionStatus: paymentTransactionRecord.status,
        registrationFee: feeQuote.registrationFee,
        enrollmentFee: feeQuote.enrollmentFee,
        totalFee: feeQuote.totalFee,
        registrationDate: startDate,
        startDate,
        endDate,
        isActive: 1,
        remarks: this.appendRemarks(
          record.remarks,
          `Renewed (${feeQuote.periodName})`,
          null,
        ),
        modifiedOn: now,
      })
      .where(eq(enrollment.enrollmentId, enrollmentId));

    const [updatedEnrollment] = await this.databaseService.db
      .select()
      .from(enrollment)
      .where(eq(enrollment.enrollmentId, enrollmentId))
      .limit(1);

    if (!updatedEnrollment) {
      throw new NotFoundException('Enrollment not found after renewal');
    }

    if (paymentTransactionRecord.status === 'Paid') {
      await this.recordEnrollmentPaymentLedger({
        enrollmentId,
        transactionId: paymentTransactionRecord.transactionId,
        amount: feeQuote.totalFee,
        paidAt: now,
        coverageStart: startDate,
        coverageEnd: endDate,
      });
    }

    return {
      enrollment: updatedEnrollment,
      feeQuote,
      userId: record.userId,
      roleId: null,
      sportsId: feeQuote.sportsId,
      transactionId: paymentTransactionRecord.transactionId,
      renewed: true as const,
    };
  }

  private buildFulfillmentByEnrollmentResult(
    existingEnrollment: typeof enrollment.$inferSelect,
    transactionId: number | null,
  ) {
    return {
      enrollment: existingEnrollment,
      feeQuote: null,
      userId: existingEnrollment.userId,
      roleId: null,
      sportsId: existingEnrollment.sportsId,
      transactionId,
      alreadyFulfilled: true as const,
    };
  }

  private async findEnrollmentFulfillmentByGatewayOrder(gatewayOrderId: string) {
    const checkout =
      await this.paymentCheckoutService.findByGatewayOrderId(gatewayOrderId);

    if (checkout?.fulfillmentReferenceId != null) {
      const [fromCheckoutRef] = await this.databaseService.db
        .select()
        .from(enrollment)
        .where(
          and(
            eq(enrollment.enrollmentId, checkout.fulfillmentReferenceId),
            eq(enrollment.isDeleted, 0),
          ),
        )
        .limit(1);

      if (fromCheckoutRef) {
        return this.buildFulfillmentByEnrollmentResult(
          fromCheckoutRef,
          fromCheckoutRef.transactionId ?? null,
        );
      }
    }

    const [paidTransaction] = await this.databaseService.db
      .select()
      .from(paymentTransaction)
      .where(
        and(
          eq(paymentTransaction.gatewayOrderId, gatewayOrderId),
          eq(paymentTransaction.status, 'Paid'),
          eq(paymentTransaction.isDeleted, 0),
        ),
      )
      .limit(1);

    if (!paidTransaction) {
      return null;
    }

    const [existingEnrollment] = await this.databaseService.db
      .select()
      .from(enrollment)
      .where(
        and(
          eq(enrollment.transactionId, paidTransaction.transactionId),
          eq(enrollment.isDeleted, 0),
        ),
      )
      .limit(1);

    if (!existingEnrollment) {
      return null;
    }

    return this.buildFulfillmentByEnrollmentResult(
      existingEnrollment,
      paidTransaction.transactionId,
    );
  }

  private async assertGatewayOrderMayCreateEnrollment(gatewayOrderId: string) {
    const checkout =
      await this.paymentCheckoutService.findByGatewayOrderId(gatewayOrderId);

    if (checkout?.status === 'completed') {
      throw new ConflictException(ENROLLMENT_CHECKOUT_ALREADY_FULFILLED_MESSAGE);
    }

    if (checkout?.fulfillmentReferenceId != null) {
      throw new ConflictException(ENROLLMENT_CHECKOUT_ALREADY_FULFILLED_MESSAGE);
    }

    const [paidTransaction] = await this.databaseService.db
      .select({ transactionId: paymentTransaction.transactionId })
      .from(paymentTransaction)
      .where(
        and(
          eq(paymentTransaction.gatewayOrderId, gatewayOrderId),
          eq(paymentTransaction.status, 'Paid'),
          eq(paymentTransaction.isDeleted, 0),
        ),
      )
      .limit(1);

    if (paidTransaction) {
      throw new ConflictException(
        ENROLLMENT_GATEWAY_PAYMENT_WITHOUT_ENROLLMENT_MESSAGE,
      );
    }
  }

  async initiateRenewalCheckout(
    dto: RenewEnrollmentCheckoutDto,
    actingUser: JwtPayload,
  ) {
    await this.assertActingSessionUserActive(actingUser);

    const sessionMobile = actingUser.mobileNo?.trim() ?? '';
    const isSuperAdmin = this.isSuperAdminActor(actingUser);

    if (!sessionMobile && !isSuperAdmin) {
      throw new BadRequestException('Logged-in mobile number is required');
    }

    if (
      !isSuperAdmin &&
      dto.adminDiscountAmount !== undefined &&
      dto.adminDiscountAmount > 0
    ) {
      throw new ForbiddenException(
        'Only Super Admin can apply a manual discount during renewal',
      );
    }

    const renewalDto = await this.buildPublicDtoForRenewal(
      dto.enrollmentId,
      sessionMobile,
      dto,
      actingUser,
    );

    return this.initiatePublicEnrollmentPayment(renewalDto, actingUser, {
      skipOtp: true,
    });
  }

  private async buildPublicDtoForRenewal(
    enrollmentId: number,
    sessionMobile: string,
    dto: RenewEnrollmentCheckoutDto,
    actingUser?: JwtPayload,
  ): Promise<PublicCreateEnrollmentDto> {
    const isSuperAdmin = this.isSuperAdminActor(actingUser);
    const [row] = await this.databaseService.db
      .select({
        enrollmentId: enrollment.enrollmentId,
        sportsId: enrollment.sportsId,
        categoryId: enrollment.categoryId,
        mobileNo: enrollment.mobileNo,
        studentName: enrollment.studentName,
        aadharNo: user.aadharNo,
        userId: user.userId,
        accountMobile: user.mobileNo,
        fatherName: user.fatherName,
        detailFatherName: userDetail.fatherName,
        correspondenceAddress: userDetail.correspondenceAddress,
        permanentAddress: userDetail.permanentAddress,
        bloodGroup: userDetail.bloodGroup,
        pincode: userDetail.pincode,
        dateOfBirth: userDetail.dateOfBirth,
        emergencyNumber: userDetail.emergencyNumber,
      })
      .from(enrollment)
      .innerJoin(user, eq(enrollment.userId, user.userId))
      .leftJoin(userDetail, eq(userDetail.userId, user.userId))
      .where(
        and(
          eq(enrollment.enrollmentId, enrollmentId),
          eq(enrollment.isDeleted, 0),
          eq(user.isDeleted, 0),
        ),
      )
      .limit(1);

    if (!row) {
      throw new NotFoundException('Enrollment not found');
    }

    const linkedToSession =
      row.mobileNo === sessionMobile || row.accountMobile === sessionMobile;

    if (!linkedToSession && !isSuperAdmin) {
      throw new ForbiddenException(
        'This enrollment is not linked to your logged-in mobile number',
      );
    }

    const paymentMobile = linkedToSession
      ? sessionMobile
      : row.mobileNo.trim();

    const address =
      row.correspondenceAddress?.trim() ||
      row.permanentAddress?.trim() ||
      'Address on file';

    if (!row.dateOfBirth || !row.bloodGroup || !row.pincode || !row.emergencyNumber) {
      throw new BadRequestException(
        'Student profile is incomplete. Contact admin before renewing.',
      );
    }

    return {
      verificationToken: 'renewal-session',
      aadharNo: row.aadharNo,
      mobileNo: paymentMobile,
      name: row.studentName,
      fatherName: row.detailFatherName ?? row.fatherName,
      address,
      bloodGroup: row.bloodGroup,
      pincode: row.pincode,
      dateOfBirth: row.dateOfBirth,
      emergencyNumber: row.emergencyNumber,
      sportsId: row.sportsId,
      periodId: dto.periodId,
      slotId: dto.slotId,
      categoryId: dto.categoryId ?? row.categoryId ?? null,
      renewEnrollmentId: enrollmentId,
      ...(dto.adminDiscountAmount !== undefined &&
      dto.adminDiscountAmount !== null
        ? { adminDiscountAmount: dto.adminDiscountAmount }
        : {}),
      acceptedTerms: true,
    };
  }

  async initiatePublicEnrollmentPayment(
    dto: PublicCreateEnrollmentDto,
    actingUser?: JwtPayload,
    options?: { skipOtp?: boolean },
  ) {
    if (options?.skipOtp) {
      if (!dto.renewEnrollmentId) {
        throw new BadRequestException(
          'Renewal checkout requires renewEnrollmentId',
        );
      }
    } else {
      await this.otpService.validateVerificationToken(
        dto.verificationToken,
        'enrollment',
        dto.mobileNo,
      );
    }

    const context = await this.preparePublicEnrollmentContext(dto, actingUser);
    const amount = context.feeQuote.totalFee;

    if (!this.paymentsService.isHdfcEnabled() || Number(amount) <= 0) {
      if (!options?.skipOtp) {
        await this.otpService.consumeVerificationToken(
          dto.verificationToken,
          'enrollment',
          dto.mobileNo,
        );
      }

      const saved = await this.persistPublicEnrollment(dto, context);
      return {
        paymentRequired: false,
        amount,
        ...saved,
      };
    }

    await this.paymentCheckoutService.assertNoActiveDuplicate({
      context: 'enrollment',
      mobileNo: dto.mobileNo,
      aadharNo: dto.aadharNo,
      sportsId: dto.sportsId,
    });

    const orderId = buildCheckoutGatewayOrderId();
    const expiresAt = this.paymentCheckoutService.buildCheckoutExpiresAt();

    await this.paymentCheckoutService.createInitiatedCheckout({
      gatewayOrderId: orderId,
      context: 'enrollment',
      amount: formatHdfcAmount(amount),
      mobileNo: dto.mobileNo,
      payload: {
        ...(dto as unknown as Record<string, unknown>),
        checkoutSuperAdminActor: context.isSuperAdminActor,
      },
      expiresAt,
    });

    let session: Awaited<
      ReturnType<PaymentsService['createDirectHdfcSession']>
    >;

    try {
      session = await this.paymentsService.createDirectHdfcSession({
        mobileNo: dto.mobileNo,
        customerName: dto.name,
        amount,
        description: dto.renewEnrollmentId
          ? `Khelgaon renewal — ${context.feeQuote.sportsName}`
          : `Khelgaon enrollment — ${context.feeQuote.sportsName}`,
        orderId,
        udf1: dto.renewEnrollmentId ? 'enrollment_renewal' : 'enrollment',
      });
    } catch (error) {
      const reason =
        error instanceof Error ? error.message : 'HDFC session failed';
      await this.paymentCheckoutService.markFailed(orderId, reason);
      throw error;
    }

    await this.paymentCheckoutService.markOpenAfterSession(
      orderId,
      session.raw as Record<string, unknown>,
    );

    const checkoutToken = await this.jwtService.signAsync(
      {
        type: ENROLLMENT_CHECKOUT_TOKEN_TYPE,
        orderId: session.orderId,
        amount: session.amount,
        mobileNo: dto.mobileNo,
        aadharNo: dto.aadharNo,
        sportsId: dto.sportsId,
        periodId: dto.periodId,
        categoryId: dto.categoryId ?? null,
      } satisfies EnrollmentCheckoutJwt,
      { expiresIn: this.paymentCheckoutService.getCheckoutJwtExpiresIn() },
    );

    return {
      paymentRequired: true,
      amount: session.amount,
      orderId: session.orderId,
      paymentUrl: session.paymentUrl,
      checkoutToken,
      feeQuote: context.feeQuote,
    };
  }

  private coercePublicEnrollmentCheckoutPayload(
    payload: unknown,
  ): PublicCreateEnrollmentDto {
    const raw = payload as Record<string, unknown>;

    return {
      verificationToken: String(raw.verificationToken ?? ''),
      aadharNo: String(raw.aadharNo ?? ''),
      mobileNo: String(raw.mobileNo ?? ''),
      name: String(raw.name ?? ''),
      fatherName: String(raw.fatherName ?? ''),
      address: String(
        raw.address ??
          raw.correspondenceAddress ??
          raw.permanentAddress ??
          '',
      ),
      bloodGroup: String(raw.bloodGroup ?? ''),
      pincode: String(raw.pincode ?? ''),
      dateOfBirth: String(raw.dateOfBirth ?? ''),
      emergencyNumber: String(raw.emergencyNumber ?? ''),
      sportsId: Number(raw.sportsId),
      periodId: Number(raw.periodId),
      slotId: Number(raw.slotId),
      categoryId:
        raw.categoryId === null || raw.categoryId === undefined
          ? null
          : Number(raw.categoryId),
      adminDiscountAmount:
        raw.adminDiscountAmount === null ||
        raw.adminDiscountAmount === undefined
          ? undefined
          : Number(raw.adminDiscountAmount),
      renewEnrollmentId:
        raw.renewEnrollmentId === null || raw.renewEnrollmentId === undefined
          ? undefined
          : Number(raw.renewEnrollmentId),
      selectedFamilyUserId:
        raw.selectedFamilyUserId === null ||
        raw.selectedFamilyUserId === undefined
          ? undefined
          : Number(raw.selectedFamilyUserId),
      selectedFamilyMemberId:
        raw.selectedFamilyMemberId === null ||
        raw.selectedFamilyMemberId === undefined
          ? undefined
          : Number(raw.selectedFamilyMemberId),
      photoUrl:
        typeof raw.photoUrl === 'string' && raw.photoUrl.trim()
          ? raw.photoUrl.trim()
          : undefined,
      acceptedTerms: raw.acceptedTerms === true,
    };
  }

  async fulfillEnrollmentFromCheckout(
    gatewayOrderId: string,
    gatewayResponse?: unknown,
    actingUser?: JwtPayload,
  ) {
    const existingFulfillment =
      await this.findEnrollmentFulfillmentByGatewayOrder(gatewayOrderId);

    if (existingFulfillment) {
      await this.paymentCheckoutService.markCompletedIfOpen(
        gatewayOrderId,
        existingFulfillment.enrollment.enrollmentId,
      );
      return existingFulfillment;
    }

    await this.assertGatewayOrderMayCreateEnrollment(gatewayOrderId);

    const checkout =
      await this.paymentCheckoutService.findByGatewayOrderId(gatewayOrderId);

    if (!checkout) {
      throw new NotFoundException(
        'No server checkout record found for this payment order',
      );
    }

    const checkoutState = this.paymentCheckoutService.assertCheckoutOpen(
      checkout,
      'enrollment',
      { allowExpiredAfterPayment: true },
    );

    if (
      checkoutState.alreadyCompleted &&
      checkout.fulfillmentReferenceId != null
    ) {
      const [enrollmentRow] = await this.databaseService.db
        .select()
        .from(enrollment)
        .where(eq(enrollment.enrollmentId, checkout.fulfillmentReferenceId))
        .limit(1);

      if (enrollmentRow) {
        return {
          enrollment: enrollmentRow,
          feeQuote: null,
          userId: enrollmentRow.userId,
          roleId: null,
          sportsId: enrollmentRow.sportsId,
          transactionId: enrollmentRow.transactionId,
          alreadyFulfilled: true as const,
        };
      }
    }

    const dto = this.coercePublicEnrollmentCheckoutPayload(checkout.payload);

    const gateway = await this.paymentsService.assertOrderChargedWithAmount(
      gatewayOrderId,
      checkout.mobileNo,
      formatHdfcAmount(String(checkout.amount)),
    );

    this.paymentCheckoutService.assertAmountMatches(
      checkout,
      gateway.amount ?? String(checkout.amount),
    );

    const checkoutPayload = checkout.payload as Record<string, unknown>;
    const adminDiscountStored = Number(checkoutPayload.adminDiscountAmount ?? 0);
    const checkoutSuperAdminActor =
      checkoutPayload.checkoutSuperAdminActor === true ||
      (Number.isFinite(adminDiscountStored) && adminDiscountStored > 0);

    const context = await this.preparePublicEnrollmentContext(dto, actingUser, {
      fromPaidCheckout: true,
      checkoutSuperAdminActor,
    });

    if (!paymentAmountsEqual(context.feeQuote.totalFee, checkout.amount)) {
      throw new BadRequestException(
        'Enrollment fee has changed. Please start checkout again.',
      );
    }

    // OTP was already validated at checkout; gateway CHARGED is the payment proof.
    await this.consumeOtpForPaidCheckout(
      dto.verificationToken,
      'enrollment',
      dto.mobileNo,
    );

    const saved = await this.persistPublicEnrollment(dto, context, {
      gatewayOrderId,
      gatewayResponse: gatewayResponse ?? gateway.gateway,
    });

    await this.paymentCheckoutService.markCompletedIfOpen(
      gatewayOrderId,
      saved.enrollment.enrollmentId,
    );

    return saved;
  }

  private async consumeOtpForPaidCheckout(
    verificationToken: string,
    purpose: 'enrollment',
    mobileNo: string,
  ) {
    try {
      await this.otpService.consumeVerificationToken(
        verificationToken,
        purpose,
        mobileNo,
      );
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        // OTP JWT may expire before the checkout window; CHARGED payment is sufficient.
        return;
      }

      throw error;
    }
  }

  async completePublicEnrollmentAfterPayment(
    dto: CompleteEnrollmentAfterPaymentDto,
    actingUser?: JwtPayload,
  ) {
    if (dto.checkoutToken?.trim()) {
      let payload: EnrollmentCheckoutJwt;

      try {
        payload = await this.jwtService.verifyAsync<EnrollmentCheckoutJwt>(
          dto.checkoutToken,
        );
      } catch {
        throw new UnauthorizedException('Enrollment checkout session expired');
      }

      if (payload.type !== ENROLLMENT_CHECKOUT_TOKEN_TYPE) {
        throw new UnauthorizedException('Invalid enrollment checkout token');
      }

      if (payload.orderId !== dto.orderId) {
        throw new BadRequestException(
          'Checkout token does not match payment order',
        );
      }
    } else {
      throw new UnauthorizedException(
        'Missing enrollment checkout token for this payment order',
      );
    }

    const saved = await this.fulfillEnrollmentFromCheckout(
      dto.orderId,
      undefined,
      actingUser,
    );

    const sessionMobile =
      saved.enrollment.mobileNo ??
      (await this.paymentCheckoutService.findByGatewayOrderId(dto.orderId))
        ?.mobileNo;

    if (!sessionMobile) {
      throw new BadRequestException(
        'Unable to resolve mobile for login after payment',
      );
    }

    const auth = await this.authService.issueOtpStyleSessionForUser(
      saved.userId,
      sessionMobile,
    );

    return {
      enrollment: saved.enrollment,
      feeQuote: saved.feeQuote,
      userId: saved.userId,
      transactionId: saved.transactionId,
      accessToken: auth.accessToken,
      user: auth.user,
    };
  }

  async createPublicEnrollment(
    dto: PublicCreateEnrollmentDto,
    actingUser?: JwtPayload,
  ) {
    await this.otpService.consumeVerificationToken(
      dto.verificationToken,
      'enrollment',
      dto.mobileNo,
    );

    const context = await this.preparePublicEnrollmentContext(dto, actingUser);

    if (
      this.paymentsService.isHdfcEnabled() &&
      Number(context.feeQuote.totalFee) > 0
    ) {
      throw new BadRequestException(
        'Use Pay & Enroll to complete payment before enrollment is saved.',
      );
    }

    return this.persistPublicEnrollment(dto, context);
  }

  async create(dto: CreateEnrollmentDto) {
    const enrolledUser = await this.userService.findOne(dto.userId);

    const now = new Date();

    const [created] = await this.databaseService.db
      .insert(enrollment)
      .values({
        userId: dto.userId,
        mobileNo: dto.mobileNo,
        studentName: enrolledUser.name,
        sportsId: dto.sportsId,
        periodId: dto.periodId,
        slotId: dto.slotId,
        registrationDate: dto.registrationDate,
        startDate: dto.startDate,
        endDate: dto.endDate,
        isActive: dto.isActive ?? 1,
        createdBy: dto.createdBy,
        createdOn: now,
        modifiedOn: now,
      })
      .returning();

    return created;
  }

  async findAll() {
    return this.findAllAdmin({ page: 1, limit: 100 });
  }

  private resolvePaymentDueStatus(record: {
    endDate: string;
    isActive: number;
    transactionStatus?: string | null;
  }): 'inactive' | 'not_applicable' | 'ok' | 'due_soon' | 'overdue' {
    if (record.isActive !== 1) {
      return 'inactive';
    }

    if (record.transactionStatus !== 'Paid') {
      return 'not_applicable';
    }

    const today = this.formatDate(new Date());
    const dueSoonUntil = this.formatDate(this.addDays(new Date(), 30));

    if (record.endDate < today) {
      return 'overdue';
    }

    if (record.endDate <= dueSoonUntil) {
      return 'due_soon';
    }

    return 'ok';
  }

  private addDays(date: Date, days: number) {
    const copy = new Date(date);
    copy.setDate(copy.getDate() + days);
    return copy;
  }

  private async assertCoachCanMutateEnrollment(
    enrollmentId: number,
    actingUser?: JwtPayload,
  ) {
    if (!actingUser || this.isSuperAdminActor(actingUser)) {
      return;
    }

    if (!this.isCoachActor(actingUser)) {
      return;
    }

    const record = await this.findOne(enrollmentId);
    const assignedSportsId = this.resolveCoachSportsFilter(actingUser);

    if (assignedSportsId !== record.sportsId) {
      throw new ForbiddenException(
        'You can only manage enrollments for your assigned sport.',
      );
    }
  }

  private mapEnrollmentRecord(record: {
    enrollmentId: number;
    studentName: string;
    mobileNo: string;
    registrationDate: string;
    startDate: string;
    endDate: string;
    slotId: number;
    slotName?: string | null;
    periodId: number;
    sportsId: number;
    categoryId?: number | null;
    transactionId?: number | null;
    transactionStatus?: string | null;
    remarks?: string | null;
    registrationFee?: string | null;
    enrollmentFee?: string | null;
    totalFee?: string | null;
    isActive: number;
    userId: number;
    aadharNo: string;
    fatherName: string;
    sportsName?: string | null;
    periodName?: string | null;
    categoryName?: string | null;
  }) {
    return {
      enrollmentId: record.enrollmentId,
      userId: record.userId,
      studentName: record.studentName,
      aadharNo: record.aadharNo,
      fatherName: record.fatherName,
      mobileNo: record.mobileNo,
      slotId: record.slotId,
      slotName: record.slotName ?? null,
      sportsId: record.sportsId,
      sportsName: record.sportsName ?? null,
      categoryId: record.categoryId ?? null,
      categoryName: record.categoryName ?? null,
      periodId: record.periodId,
      periodName: record.periodName ?? null,
      transactionId: record.transactionId ?? null,
      transactionStatus: record.transactionStatus ?? null,
      remarks: record.remarks ?? null,
      registrationFee: record.registrationFee ?? null,
      enrollmentFee: record.enrollmentFee ?? null,
      totalFee: record.totalFee ?? null,
      registrationDate: record.registrationDate,
      startDate: record.startDate,
      endDate: record.endDate,
      paymentExpiryDate: record.endDate,
      paymentDueStatus: this.resolvePaymentDueStatus(record),
      isActive: record.isActive,
    };
  }

  private async mapEnrollmentRecordWithManagementFlags(
    record: {
      enrollmentId: number;
      studentName: string;
      mobileNo: string;
      registrationDate: string;
      startDate: string;
      endDate: string;
      slotId: number;
      slotName?: string | null;
      periodId: number;
      sportsId: number;
      categoryId?: number | null;
      transactionId?: number | null;
      transactionStatus?: string | null;
      remarks?: string | null;
      registrationFee?: string | null;
      enrollmentFee?: string | null;
      totalFee?: string | null;
      isActive: number;
      userId: number;
      aadharNo: string;
      fatherName: string;
      sportsName?: string | null;
      periodName?: string | null;
      categoryName?: string | null;
    },
    actingUser?: JwtPayload,
  ) {
    const flags = await this.resolveEnrollmentManagementFlags(
      record,
      actingUser,
    );

    return {
      ...this.mapEnrollmentRecord(record),
      ...flags,
    };
  }

  private resolveCoachSportsFilter(
    actingUser?: JwtPayload,
    requestedSportsId?: number,
  ): number | undefined {
    if (!actingUser || this.isSuperAdminActor(actingUser)) {
      return requestedSportsId;
    }

    const coachAssignment = actingUser.roles?.find(
      (role) => role.roleName === COACH_ROLE && role.sportsId != null,
    );
    const isCoachActor = this.isCoachActor(actingUser);

    if (isCoachActor) {
      if (!coachAssignment?.sportsId) {
        throw new ForbiddenException(
          'Coach account is not assigned to a sport. Contact Super Admin.',
        );
      }

      return coachAssignment.sportsId;
    }

    return requestedSportsId;
  }

  async findSlotsForAdminFilter(
    requestedSportsId: number | undefined,
    actingUser?: JwtPayload,
  ) {
    const sportsId = this.resolveCoachSportsFilter(
      actingUser,
      requestedSportsId,
    );

    if (sportsId === undefined) {
      throw new BadRequestException('Select a sport to load slots');
    }

    return this.databaseService.db
      .select({
        slotId: slot.slotId,
        description: slot.description,
        isActive: slot.isActive,
      })
      .from(slot)
      .where(and(eq(slot.sportsId, sportsId), eq(slot.isDeleted, 0)))
      .orderBy(slot.description);
  }

  async findAllAdmin(
    query: ListEnrollmentsQueryDto,
    actingUser?: JwtPayload,
  ) {
    const conditions = [eq(enrollment.isDeleted, 0), eq(user.isDeleted, 0)];
    const sportsId = this.resolveCoachSportsFilter(actingUser, query.sportsId);

    if (query.name?.trim()) {
      const nameTerm = `%${query.name.trim()}%`;
      conditions.push(
        or(
          ilike(enrollment.studentName, nameTerm),
          ilike(user.name, nameTerm),
        )!,
      );
    }

    if (query.aadharNo?.trim()) {
      conditions.push(ilike(user.aadharNo, `%${query.aadharNo.trim()}%`));
    }

    if (sportsId !== undefined) {
      conditions.push(eq(enrollment.sportsId, sportsId));
    }

    if (query.slotId !== undefined) {
      conditions.push(eq(enrollment.slotId, query.slotId));
    }

    if (query.startDateFrom) {
      conditions.push(gte(enrollment.startDate, query.startDateFrom));
    }

    if (query.startDateTo) {
      conditions.push(lte(enrollment.startDate, query.startDateTo));
    }

    if (query.endDateFrom) {
      conditions.push(gte(enrollment.endDate, query.endDateFrom));
    }

    if (query.endDateTo) {
      conditions.push(lte(enrollment.endDate, query.endDateTo));
    }

    if (query.status === 'inactive') {
      conditions.push(eq(enrollment.isActive, 0));
    } else if (query.status !== 'all') {
      conditions.push(eq(enrollment.isActive, 1));
    }

    const today = this.formatDate(new Date());
    const dueSoonUntil = this.formatDate(this.addDays(new Date(), 30));

    if (query.paymentDue === 'overdue') {
      conditions.push(eq(enrollment.isActive, 1));
      conditions.push(eq(enrollment.transactionStatus, 'Paid'));
      conditions.push(lt(enrollment.endDate, today));
    } else if (query.paymentDue === 'due_soon') {
      conditions.push(eq(enrollment.isActive, 1));
      conditions.push(eq(enrollment.transactionStatus, 'Paid'));
      conditions.push(gte(enrollment.endDate, today));
      conditions.push(lte(enrollment.endDate, dueSoonUntil));
    }

    const whereClause = and(...conditions);
    const offset = (query.page - 1) * query.limit;

    const [countRow] = await this.databaseService.db
      .select({ total: count() })
      .from(enrollment)
      .innerJoin(user, eq(enrollment.userId, user.userId))
      .where(whereClause);

    const total = Number(countRow?.total ?? 0);

    const records = await this.databaseService.db
      .select(this.adminEnrollmentSelectFields)
      .from(enrollment)
      .innerJoin(user, eq(enrollment.userId, user.userId))
      .leftJoin(sports, eq(enrollment.sportsId, sports.sportsId))
      .leftJoin(feePeriod, eq(enrollment.periodId, feePeriod.periodId))
      .leftJoin(
        sportsSubCategory,
        eq(enrollment.categoryId, sportsSubCategory.categoryId),
      )
      .leftJoin(slot, eq(enrollment.slotId, slot.slotId))
      .where(whereClause)
      .orderBy(desc(enrollment.createdOn), desc(enrollment.enrollmentId))
      .limit(query.limit)
      .offset(offset);

    return {
      data: await Promise.all(
        records.map((record) =>
          this.mapEnrollmentRecordWithManagementFlags(record, actingUser),
        ),
      ),
      meta: buildPaginatedMeta(query.page, query.limit, total),
    };
  }

  async exportAdminXlsx(
    query: ListEnrollmentsQueryDto,
    actingUser?: JwtPayload,
  ) {
    const { data } = await this.findAllAdmin(
      { ...query, page: 1, limit: 10_000 },
      actingUser,
    );

    type ExportRow = (typeof data)[number];
    const columns: SpreadsheetColumn<ExportRow>[] = [
      { header: 'Enrollment ID', value: (row) => row.enrollmentId },
      { header: 'Student Name', value: (row) => row.studentName },
      { header: 'Aadhar', value: (row) => row.aadharNo },
      { header: 'Mobile', value: (row) => row.mobileNo },
      { header: 'Father Name', value: (row) => row.fatherName },
      { header: 'Sport', value: (row) => row.sportsName },
      { header: 'Category', value: (row) => row.categoryName },
      { header: 'Period', value: (row) => row.periodName },
      { header: 'Slot', value: (row) => row.slotName ?? row.slotId },
      { header: 'Registration Date', value: (row) => row.registrationDate },
      { header: 'Start Date', value: (row) => row.startDate },
      { header: 'End Date', value: (row) => row.endDate },
      { header: 'Total Fee', value: (row) => row.totalFee },
      { header: 'Transaction Status', value: (row) => row.transactionStatus },
      { header: 'Transaction ID', value: (row) => row.transactionId },
      { header: 'Status', value: (row) => (row.isActive === 1 ? 'Active' : 'Inactive') },
    ];

    return buildXlsxBuffer(data, columns, 'Enrollments');
  }

  async findOne(id: number) {
    const [record] = await this.databaseService.db
      .select()
      .from(enrollment)
      .where(
        and(eq(enrollment.enrollmentId, id), eq(enrollment.isDeleted, 0)),
      );

    if (!record) {
      throw new NotFoundException(`Enrollment with id ${id} not found`);
    }

    return record;
  }

  async findEnrollmentPaymentHistory(
    enrollmentId: number,
    actingUser?: JwtPayload,
  ) {
    await this.assertCoachCanMutateEnrollment(enrollmentId, actingUser);

    return this.databaseService.db
      .select({
        ledgerId: enrollmentPaymentLedger.ledgerId,
        enrollmentId: enrollmentPaymentLedger.enrollmentId,
        transactionId: enrollmentPaymentLedger.transactionId,
        amount: enrollmentPaymentLedger.amount,
        paidAt: enrollmentPaymentLedger.paidAt,
        coverageStart: enrollmentPaymentLedger.coverageStart,
        coverageEnd: enrollmentPaymentLedger.coverageEnd,
      })
      .from(enrollmentPaymentLedger)
      .where(
        and(
          eq(enrollmentPaymentLedger.enrollmentId, enrollmentId),
          eq(enrollmentPaymentLedger.isDeleted, 0),
        ),
      )
      .orderBy(desc(enrollmentPaymentLedger.paidAt));
  }

  private async assertEnrollmentUserAccountActive(userId: number) {
    const enrolledUser = await this.userService.findOne(userId);

    if (enrolledUser.isActive !== 1) {
      throw new BadRequestException(
        'Activate the student user account before activating or extending this enrollment.',
      );
    }
  }

  async extendEndDate(
    id: number,
    dto: ExtendEnrollmentEndDateDto,
    modifiedBy?: number,
    actingUser?: JwtPayload,
  ) {
    if (!hasSuperAdminAccess(actingUser)) {
      throw new ForbiddenException(
        'Only Super Admin can extend enrollment validity.',
      );
    }

    const record = await this.findOne(id);
    await this.assertEnrollmentUserAccountActive(record.userId);

    if (record.isActive !== 1) {
      throw new BadRequestException(ENROLLMENT_EXTEND_INACTIVE_MESSAGE);
    }

    let resolvedEndDate = dto.endDate?.trim();

    if (!resolvedEndDate) {
      throw new BadRequestException('Provide a new end date');
    }

    if (resolvedEndDate <= record.endDate) {
      throw new BadRequestException(
        'New end date must be after the current end date',
      );
    }

    await this.databaseService.db
      .update(enrollment)
      .set({
        endDate: resolvedEndDate,
        isActive: 1,
        remarks: this.appendRemarks(record.remarks, 'Extended end date', dto.reason),
        modifiedBy: modifiedBy ?? null,
        modifiedOn: new Date(),
      })
      .where(eq(enrollment.enrollmentId, id));

    await this.logEnrollmentAction({
      enrollmentId: id,
      actionType: 'extend_end_date',
      reason: dto.reason,
      performedBy: modifiedBy,
      previousEndDate: record.endDate,
      newEndDate: resolvedEndDate,
      previousIsActive: record.isActive,
      newIsActive: 1,
    });

    return this.getAdminEnrollmentById(id, actingUser);
  }

  async deactivateEnrollment(
    id: number,
    dto: UpdateEnrollmentStatusDto,
    modifiedBy?: number,
    actingUser?: JwtPayload,
  ) {
    await this.assertCoachCanMutateEnrollment(id, actingUser);

    const record = await this.findOne(id);

    if (record.isActive === 0) {
      throw new BadRequestException('Enrollment is already inactive');
    }

    await this.databaseService.db
      .update(enrollment)
      .set({
        isActive: 0,
        remarks: this.appendRemarks(record.remarks, 'Deactivated', dto.reason),
        modifiedBy: modifiedBy ?? null,
        modifiedOn: new Date(),
      })
      .where(eq(enrollment.enrollmentId, id));

    await this.logEnrollmentAction({
      enrollmentId: id,
      actionType: 'deactivate',
      reason: dto.reason,
      performedBy: modifiedBy,
      previousEndDate: record.endDate,
      newEndDate: record.endDate,
      previousIsActive: record.isActive,
      newIsActive: 0,
    });

    return this.getAdminEnrollmentById(id, actingUser);
  }

  async activateEnrollment(
    id: number,
    dto: UpdateEnrollmentStatusDto,
    modifiedBy?: number,
    actingUser?: JwtPayload,
  ) {
    await this.assertCoachCanMutateEnrollment(id, actingUser);

    const record = await this.findOne(id);

    if (record.isActive === 1) {
      throw new BadRequestException('Enrollment is already active');
    }

    const enrolledUser = await this.userService.findOne(record.userId);

    if (
      await this.hasOtherActiveEnrollmentInSport(
        enrolledUser.aadharNo,
        record.sportsId,
        id,
      )
    ) {
      throw new BadRequestException(
        ENROLLMENT_ACTIVATE_BLOCKED_ACTIVE_SEAT_MESSAGE,
      );
    }

    if (
      await this.hasNewerPaidEnrollmentForSport(
        enrolledUser.aadharNo,
        record.sportsId,
        id,
      )
    ) {
      throw new BadRequestException(
        ENROLLMENT_ACTIVATE_BLOCKED_ACTIVE_SEAT_MESSAGE,
      );
    }

    await this.assertEnrollmentUserAccountActive(record.userId);

    await this.assertSlotCapacityForActivation({
      slotId: record.slotId,
      sportsId: record.sportsId,
    });

    await this.databaseService.db
      .update(enrollment)
      .set({
        isActive: 1,
        remarks: this.appendRemarks(
          record.remarks,
          'Re-activated',
          dto.reason,
        ),
        modifiedBy: modifiedBy ?? null,
        modifiedOn: new Date(),
      })
      .where(eq(enrollment.enrollmentId, id));

    await this.logEnrollmentAction({
      enrollmentId: id,
      actionType: 'activate',
      reason: dto.reason,
      performedBy: modifiedBy,
      previousEndDate: record.endDate,
      newEndDate: record.endDate,
      previousIsActive: record.isActive,
      newIsActive: 1,
    });

    return this.getAdminEnrollmentById(id, actingUser);
  }

  private async logEnrollmentAction(input: {
    enrollmentId: number;
    actionType: 'extend_end_date' | 'deactivate' | 'activate';
    reason: string;
    performedBy?: number;
    previousEndDate?: string;
    newEndDate?: string;
    previousIsActive?: number;
    newIsActive?: number;
  }) {
    await this.databaseService.db.insert(enrollmentActionLog).values({
      enrollmentId: input.enrollmentId,
      actionType: input.actionType,
      reason: input.reason,
      previousEndDate: input.previousEndDate ?? null,
      newEndDate: input.newEndDate ?? null,
      previousIsActive: input.previousIsActive ?? null,
      newIsActive: input.newIsActive ?? null,
      performedBy: input.performedBy ?? null,
      performedOn: new Date(),
    });
  }

  private async getAdminEnrollmentById(id: number, actingUser?: JwtPayload) {
    const [record] = await this.databaseService.db
      .select(this.adminEnrollmentSelectFields)
      .from(enrollment)
      .innerJoin(user, eq(enrollment.userId, user.userId))
      .leftJoin(sports, eq(enrollment.sportsId, sports.sportsId))
      .leftJoin(feePeriod, eq(enrollment.periodId, feePeriod.periodId))
      .leftJoin(
        sportsSubCategory,
        eq(enrollment.categoryId, sportsSubCategory.categoryId),
      )
      .leftJoin(slot, eq(enrollment.slotId, slot.slotId))
      .where(
        and(
          eq(enrollment.enrollmentId, id),
          eq(enrollment.isDeleted, 0),
          eq(user.isDeleted, 0),
        ),
      );

    if (!record) {
      throw new NotFoundException(`Enrollment with id ${id} not found`);
    }

    return this.mapEnrollmentRecordWithManagementFlags(record, actingUser);
  }

  async update(id: number, dto: UpdateEnrollmentDto) {
    const record = await this.findOne(id);

    if (dto.userId !== undefined) {
      await this.userService.findOne(dto.userId);
    }

    const targetUserId = dto.userId ?? record.userId;

    if (dto.isActive === 1 && record.isActive !== 1) {
      await this.assertEnrollmentUserAccountActive(targetUserId);
    }

    const [updated] = await this.databaseService.db
      .update(enrollment)
      .set({
        ...(dto.userId !== undefined && { userId: dto.userId }),
        ...(dto.mobileNo !== undefined && { mobileNo: dto.mobileNo }),
        ...(dto.registrationDate !== undefined && {
          registrationDate: dto.registrationDate,
        }),
        ...(dto.startDate !== undefined && { startDate: dto.startDate }),
        ...(dto.endDate !== undefined && { endDate: dto.endDate }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
        ...(dto.createdBy !== undefined && { createdBy: dto.createdBy }),
        ...(dto.modifiedBy !== undefined && { modifiedBy: dto.modifiedBy }),
        modifiedOn: new Date(),
      })
      .where(eq(enrollment.enrollmentId, id))
      .returning();

    return updated;
  }

  async remove(id: number, deletedBy?: number) {
    await this.findOne(id);

    const [deleted] = await this.databaseService.db
      .update(enrollment)
      .set({
        isDeleted: 1,
        deletedBy: deletedBy ?? null,
        deletedOn: new Date(),
        modifiedOn: new Date(),
      })
      .where(eq(enrollment.enrollmentId, id))
      .returning();

    return deleted;
  }

  async findByMobileNo(mobileNo: string) {
    const records = await this.databaseService.db
      .select(this.adminEnrollmentSelectFields)
      .from(enrollment)
      .innerJoin(user, eq(enrollment.userId, user.userId))
      .leftJoin(sports, eq(enrollment.sportsId, sports.sportsId))
      .leftJoin(feePeriod, eq(enrollment.periodId, feePeriod.periodId))
      .leftJoin(
        sportsSubCategory,
        eq(enrollment.categoryId, sportsSubCategory.categoryId),
      )
      .leftJoin(slot, eq(enrollment.slotId, slot.slotId))
      .where(
        and(
          or(
            eq(user.mobileNo, mobileNo),
            eq(enrollment.mobileNo, mobileNo),
          ),
          eq(user.isDeleted, 0),
          eq(enrollment.isDeleted, 0),
        ),
      )
      .orderBy(desc(enrollment.createdOn), desc(enrollment.enrollmentId));

    const results = [];

    for (const record of records) {
      if (await this.shouldHideEnrollmentFromMemberPortal(record)) {
        continue;
      }

      const canRenew = await this.computeCanRenewForRecord({
        enrollmentId: record.enrollmentId,
        aadharNo: record.aadharNo,
        sportsId: record.sportsId,
        isActive: record.isActive,
        endDate: record.endDate,
        transactionStatus: record.transactionStatus,
      });

      const roles = await this.authorizationService.resolveRolesForUser(
        record.userId,
      );
      const roleLabels = roles.map((claim) =>
        ID_CARD_ROLE_LABELS[claim.roleName as keyof typeof ID_CARD_ROLE_LABELS]
          ? ID_CARD_ROLE_LABELS[
              claim.roleName as keyof typeof ID_CARD_ROLE_LABELS
            ]
          : claim.roleName,
      );

      results.push({
        ...this.mapEnrollmentRecord(record),
        canRenew,
        canEnrollFresh: record.isActive !== 1,
        roleNames: roles.map((claim) => claim.roleName),
        roleLabels,
      });
    }

    return results;
  }

  async findPaymentHistoryByMobile(mobileNo: string) {
    const mobile = mobileNo.trim();

    const rows = await this.databaseService.db
      .select({
        ledgerId: enrollmentPaymentLedger.ledgerId,
        enrollmentId: enrollmentPaymentLedger.enrollmentId,
        transactionId: enrollmentPaymentLedger.transactionId,
        gatewayOrderId: paymentTransaction.gatewayOrderId,
        paymentResponse: paymentTransaction.response,
        amount: enrollmentPaymentLedger.amount,
        paidAt: enrollmentPaymentLedger.paidAt,
        coverageStart: enrollmentPaymentLedger.coverageStart,
        coverageEnd: enrollmentPaymentLedger.coverageEnd,
        studentName: enrollment.studentName,
        sportsName: sports.sportsName,
        sportsId: enrollment.sportsId,
        periodName: feePeriod.periodName,
        mobileNo: enrollment.mobileNo,
      })
      .from(enrollmentPaymentLedger)
      .innerJoin(
        enrollment,
        eq(enrollmentPaymentLedger.enrollmentId, enrollment.enrollmentId),
      )
      .innerJoin(user, eq(enrollment.userId, user.userId))
      .leftJoin(
        paymentTransaction,
        and(
          eq(
            enrollmentPaymentLedger.transactionId,
            paymentTransaction.transactionId,
          ),
          eq(paymentTransaction.isDeleted, 0),
        ),
      )
      .leftJoin(sports, eq(enrollment.sportsId, sports.sportsId))
      .leftJoin(feePeriod, eq(enrollment.periodId, feePeriod.periodId))
      .where(
        and(
          eq(enrollmentPaymentLedger.isDeleted, 0),
          eq(enrollment.isDeleted, 0),
          eq(user.isDeleted, 0),
          or(eq(user.mobileNo, mobile), eq(enrollment.mobileNo, mobile))!,
        ),
      )
      .orderBy(desc(enrollmentPaymentLedger.paidAt));

    return rows.map((row) => ({
      ledgerId: row.ledgerId,
      enrollmentId: row.enrollmentId,
      transactionId: row.transactionId,
      gatewayOrderId: row.gatewayOrderId,
      bankTxnId: extractBankTxnIdFromPaymentResponse(row.paymentResponse),
      amount: row.amount,
      paidAt: row.paidAt,
      coverageStart: row.coverageStart,
      coverageEnd: row.coverageEnd,
      studentName: row.studentName,
      sportsName: row.sportsName,
      sportsId: row.sportsId,
      periodName: row.periodName,
      mobileNo: row.mobileNo,
    }));
  }
}
