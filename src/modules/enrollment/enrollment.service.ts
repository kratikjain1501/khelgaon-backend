import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, count, desc, eq, gte, ilike, isNull, lte, or } from 'drizzle-orm';
import { DatabaseService } from '../../database/database.service';
import { buildPaginatedMeta } from '../../common/types/paginated-response.type';
import {
  AADHAR_NOT_LINKED_TO_MOBILE_MESSAGE,
  ALREADY_ENROLLED_IN_SPORT_MESSAGE,
  MEMBER_FEE_DISCOUNT_PERCENT,
  MOBILE_ALREADY_REGISTERED_MESSAGE,
  MOBILE_NEW_REGISTRATION_MESSAGE,
  OTP_SENT_TO_MOBILE_MESSAGE,
} from '../../common/constants/enrollment.constants';
import {
  COACH_ROLE,
  MEMBER_ROLE,
  STUDENT_ROLE,
  SUPER_ADMIN_ROLE,
} from '../../common/constants/role.constants';
import type { JwtPayload } from '../../common/types/jwt-payload.type';
import {
  enrollment,
  enrollmentActionLog,
  feePeriod,
  fees,
  paymentTransaction,
  role,
  slot,
  sports,
  sportsSubCategory,
  user,
  userRole,
} from '../../database/schema';
import { FeePeriodService } from '../fee-period/fee-period.service';
import { SportsSubCategoryService } from '../sports-sub-category/sports-sub-category.service';
import { SportsService } from '../sports/sports.service';
import { UserService } from '../user/user.service';
import { AuthorizationService } from '../auth/authorization.service';
import { OtpService } from '../otp/otp.service';
import { UserDetailService } from '../user-detail/user-detail.service';
import { CalculateEnrollmentFeesDto } from './dto/calculate-enrollment-fees.dto';
import { CheckEnrollmentEligibilityDto } from './dto/check-enrollment-eligibility.dto';
import { InitiateEnrollmentVerificationDto } from './dto/initiate-enrollment-verification.dto';
import { CreateEnrollmentDto } from './dto/create-enrollment.dto';
import { ListEnrollmentsQueryDto } from './dto/list-enrollments-query.dto';
import { PublicCreateEnrollmentDto } from './dto/public-create-enrollment.dto';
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
  ) {}

  private addMonths(date: Date, months: number) {
    const result = new Date(date);
    result.setMonth(result.getMonth() + months);
    return result;
  }

  private formatDate(date: Date) {
    return date.toISOString().slice(0, 10);
  }

  private appendRemarks(
    existingRemarks: string | null | undefined,
    action: string,
    reason: string,
  ) {
    const entry = `[${this.formatDate(new Date())}] ${action}: ${reason}`;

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
  ) {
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
  }

  private async getActiveSlotsForSport(
    sportsId: number,
    categoryId: number | null,
  ) {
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

    return this.databaseService.db
      .select({ slotId: slot.slotId })
      .from(slot)
      .where(and(...conditions));
  }

  private async createPendingPaymentTransaction(
    userId: number,
    sportsId: number,
    totalFee: string,
    now: Date,
  ) {
    const [createdTransaction] = await this.databaseService.db
      .insert(paymentTransaction)
      .values({
        transDate: now,
        userId,
        status: 'Pending',
        response: JSON.stringify({
          source: 'enrollment',
          totalFee,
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

    return (
      this.isSuperAdminActor(actingUser) || this.isCoachActor(actingUser)
    );
  }

  private resolveSessionMobileConstraint(
    actingUser?: JwtPayload,
  ): string | undefined {
    if (!actingUser?.mobileNo || this.canUseAlternateEnrollmentMobile(actingUser)) {
      return undefined;
    }

    return actingUser.mobileNo;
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

  private async isMemberMobile(mobileNo: string) {
    const roles =
      await this.authorizationService.resolveRolesForMobile(mobileNo);

    if (roles.some((role) => role.roleName === MEMBER_ROLE)) {
      return true;
    }

    const linkedUsers =
      await this.authorizationService.findLinkedUsersByMobile(mobileNo);

    for (const linkedUser of linkedUsers) {
      const [record] = await this.databaseService.db
        .select({ feeConcession: user.feeConcession })
        .from(user)
        .where(
          and(eq(user.userId, linkedUser.userId), eq(user.isDeleted, 0)),
        )
        .limit(1);

      if ((record?.feeConcession ?? 0) >= MEMBER_FEE_DISCOUNT_PERCENT) {
        return true;
      }
    }

    return false;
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

  private async isAlreadyEnrolledInSport(aadharNo: string, sportsId: number) {
    const [existingEnrollment] = await this.databaseService.db
      .select({ enrollmentId: enrollment.enrollmentId })
      .from(enrollment)
      .innerJoin(user, eq(enrollment.userId, user.userId))
      .where(
        and(
          eq(user.aadharNo, aadharNo),
          eq(user.isDeleted, 0),
          eq(enrollment.isDeleted, 0),
          eq(enrollment.isActive, 1),
          eq(enrollment.sportsId, sportsId),
        ),
      )
      .limit(1);

    return Boolean(existingEnrollment);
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
      throw new ConflictException(ALREADY_ENROLLED_IN_SPORT_MESSAGE);
    }
  }

  async checkEnrollmentEligibility(dto: CheckEnrollmentEligibilityDto) {
    await this.sportsService.findOne(dto.sportsId);

    const alreadyEnrolled = await this.isAlreadyEnrolledInSport(
      dto.aadharNo,
      dto.sportsId,
    );

    return {
      alreadyEnrolled,
      message: alreadyEnrolled ? ALREADY_ENROLLED_IN_SPORT_MESSAGE : null,
    };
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

    const linkedUsers =
      await this.authorizationService.findLinkedUsersByMobile(mobileNo);
    const isLinked = linkedUsers.some(
      (linkedUser) => linkedUser.userId === existingUser.userId,
    );

    if (!isLinked) {
      throw new ConflictException(AADHAR_NOT_LINKED_TO_MOBILE_MESSAGE);
    }

    return existingUser;
  }

  async initiateEnrollmentVerification(
    dto: InitiateEnrollmentVerificationDto,
    actingUser?: JwtPayload,
  ) {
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
    const isSuperAdminActor = this.isSuperAdminActor(actingUser);
    let memberDiscountPercent = 0;

    if (!isSuperAdminActor && dto.verificationToken) {
      const verification = await this.otpService.validateVerificationToken(
        dto.verificationToken,
        'enrollment',
      );

      if (await this.isMemberMobile(verification.mobileNo)) {
        memberDiscountPercent = MEMBER_FEE_DISCOUNT_PERCENT;
      }
    }

    const quote = await this.calculateFeesWithMemberDiscount(
      dto,
      memberDiscountPercent,
    );

    return {
      ...quote,
      adminDiscountAllowed: isSuperAdminActor,
    };
  }

  private async calculateFeesWithMemberDiscount(
    dto: CalculateEnrollmentFeesDto,
    memberDiscountPercent: number,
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

    const registrationFee = Number(sport.registrationFee).toFixed(2);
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

  async createPublicEnrollment(
    dto: PublicCreateEnrollmentDto,
    actingUser?: JwtPayload,
  ) {
    await this.otpService.consumeVerificationToken(
      dto.verificationToken,
      'enrollment',
      dto.mobileNo,
    );

    const isSuperAdminActor = this.isSuperAdminActor(actingUser);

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
    await this.assertNotAlreadyEnrolledInSport(dto.aadharNo, dto.sportsId);

    let feeQuote = await this.calculateFeesWithMemberDiscount(
      {
        sportsId: dto.sportsId,
        periodId: dto.periodId,
        categoryId: dto.categoryId,
      },
      isSuperAdminActor
        ? 0
        : (await this.isMemberMobile(dto.mobileNo))
          ? MEMBER_FEE_DISCOUNT_PERCENT
          : 0,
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
          isActive: 1,
          createdOn: now,
          modifiedOn: now,
        })
        .returning();

      await this.userDetailService.upsertForUser({
        userId: enrolledUser.userId,
        name: dto.name,
        fatherName: dto.fatherName,
        correspondenceAddress: dto.correspondenceAddress,
        permanentAddress: dto.permanentAddress,
        bloodGroup: dto.bloodGroup,
        pincode: dto.pincode,
        dateOfBirth: dto.dateOfBirth,
        emergencyNumber: dto.emergencyNumber,
        occupation: dto.occupation,
      });
    }

    const studentRoleId = await this.getStudentRoleId();

    await this.ensureStudentUserRole(enrolledUser.userId, studentRoleId, now);

    const availableSlots = await this.getActiveSlotsForSport(
      feeQuote.sportsId,
      feeQuote.categoryId,
    );

    let resolvedSlotId: number;

    if (dto.slotId !== undefined && dto.slotId !== null) {
      await this.validateEnrollmentSlot(
        dto.slotId,
        feeQuote.sportsId,
        feeQuote.categoryId,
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

    const pendingTransaction = await this.createPendingPaymentTransaction(
      enrolledUser.userId,
      feeQuote.sportsId,
      feeQuote.totalFee,
      now,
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
        transactionId: pendingTransaction.transactionId,
        transactionStatus: pendingTransaction.status,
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

    return {
      enrollment: createdEnrollment,
      feeQuote,
      userId: enrolledUser.userId,
      roleId: studentRoleId,
      sportsId: feeQuote.sportsId,
    };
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

  private mapEnrollmentRecord(record: {
    enrollmentId: number;
    studentName: string;
    mobileNo: string;
    registrationDate: string;
    startDate: string;
    endDate: string;
    slotId: number;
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
      isActive: record.isActive,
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
      .where(whereClause)
      .orderBy(desc(enrollment.createdOn), desc(enrollment.enrollmentId))
      .limit(query.limit)
      .offset(offset);

    return {
      data: records.map((record) => this.mapEnrollmentRecord(record)),
      meta: buildPaginatedMeta(query.page, query.limit, total),
    };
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

  async extendEndDate(
    id: number,
    dto: ExtendEnrollmentEndDateDto,
    modifiedBy?: number,
  ) {
    const record = await this.findOne(id);

    if (dto.endDate <= record.endDate) {
      throw new BadRequestException(
        'New end date must be after the current end date',
      );
    }

    await this.databaseService.db
      .update(enrollment)
      .set({
        endDate: dto.endDate,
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
      newEndDate: dto.endDate,
      previousIsActive: record.isActive,
      newIsActive: 1,
    });

    return this.getAdminEnrollmentById(id);
  }

  async deactivateEnrollment(
    id: number,
    dto: UpdateEnrollmentStatusDto,
    modifiedBy?: number,
  ) {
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

    return this.getAdminEnrollmentById(id);
  }

  async activateEnrollment(
    id: number,
    dto: UpdateEnrollmentStatusDto,
    modifiedBy?: number,
  ) {
    const record = await this.findOne(id);

    if (record.isActive === 1) {
      throw new BadRequestException('Enrollment is already active');
    }

    await this.databaseService.db
      .update(enrollment)
      .set({
        isActive: 1,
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

    return this.getAdminEnrollmentById(id);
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

  private async getAdminEnrollmentById(id: number) {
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

    return this.mapEnrollmentRecord(record);
  }

  async update(id: number, dto: UpdateEnrollmentDto) {
    await this.findOne(id);

    if (dto.userId !== undefined) {
      await this.userService.findOne(dto.userId);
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

    return records.map((record) => this.mapEnrollmentRecord(record));
  }
}
