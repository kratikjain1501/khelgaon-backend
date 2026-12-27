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
import { and, count, desc, eq, gte, ilike, inArray, isNull, lte, or } from 'drizzle-orm';
import { DatabaseService } from '../../../database/database.service';
import { buildPaginatedMeta } from '../../../common/types/paginated-response.type';
import {
  BOOKING_ADMIN_CANNOT_CANCEL_MESSAGE,
  BOOKING_ALREADY_CANCELLED_MESSAGE,
  BOOKING_ALREADY_REJECTED_MESSAGE,
  BOOKING_CHECKOUT_TOKEN_TYPE,
  BOOKING_DATE_PAST_MESSAGE,
  BOOKING_FEE_LOCKED_MESSAGE,
  BOOKING_NOT_OWNED_MESSAGE,
  BOOKING_NOT_RESCHEDULABLE_MESSAGE,
  BOOKING_CANCEL_AFTER_PAYMENT_MESSAGE,
  BOOKING_CANNOT_REJECT_MESSAGE,
  BOOKING_NOT_PENDING_MESSAGE,
  BOOKING_PAYMENT_COMPLETED_ADMIN_MESSAGE,
  SLOT_NOT_AVAILABLE_MESSAGE,
  SLOT_TIME_PASSED_MESSAGE,
} from '../../../common/constants/booking.constants';
import { WORKFLOW_ACTION_NAMES } from '../../../common/constants/workflow-action.constants';
import {
  isBookingDateInPast,
  isSlotBookableForDate,
} from '../../../common/utils/booking-slot-time.util';
import {
  AADHAR_NOT_LINKED_TO_MOBILE_MESSAGE,
  MEMBER_FEE_DISCOUNT_PERCENT,
  MOBILE_ALREADY_REGISTERED_MESSAGE,
  MOBILE_NEW_REGISTRATION_MESSAGE,
  OTP_SENT_TO_MOBILE_MESSAGE,
} from '../../../common/constants/enrollment.constants';
import {
  EXTERNAL_USER_ROLE,
  MEMBER_ROLE,
} from '../../../common/constants/role.constants';
import type { JwtPayload } from '../../../common/types/jwt-payload.type';
import { UserService } from '../../user/user.service';
import { HouseholdBookingOptionsDto } from './dto/household-booking-options.dto';
import { generatePublicProfileId } from '../../../common/utils/public-profile-id.util';
import {
  bookingFees,
  bookingSlot,
  bookingSport,
  bookingSportSubCategory,
  bookings,
  paymentTransaction,
  role,
  user,
  userRole,
  workflow,
  workflowAction,
} from '../../../database/schema';
import { AuthService } from '../../auth/auth.service';
import { AuthorizationService } from '../../auth/authorization.service';
import { WorkflowActionService } from '../../workflow-action/workflow-action.service';
import { OtpService } from '../../otp/otp.service';
import {
  buildCheckoutGatewayOrderId,
  formatHdfcAmount,
  paymentAmountsEqual,
} from '../../payments/hdfc-payment-status.util';
import { PaymentCheckoutService } from '../../payments/payment-checkout.service';
import { PaymentsService } from '../../payments/payments.service';
import { CompleteBookingAfterPaymentDto } from './dto/complete-booking-after-payment.dto';
import { BookingSlotService } from '../slot/booking-slot.service';
import { BookingSportService } from '../sport/booking-sport.service';
import { BookingSportSubCategoryService } from '../sub-category/booking-sport-sub-category.service';
import { CancelMyBookingDto } from './dto/cancel-my-booking.dto';
import { ApproveBookingDto } from './dto/approve-booking.dto';
import { CalculateBookingFeesDto } from './dto/calculate-booking-fees.dto';
import { CheckSlotAvailabilityDto } from './dto/check-slot-availability.dto';
import { InitiateBookingVerificationDto } from './dto/initiate-booking-verification.dto';
import { ListBookingsQueryDto } from './dto/list-bookings-query.dto';
import { PublicCreateBookingDto } from './dto/public-create-booking.dto';
import { RejectBookingDto } from './dto/reject-booking.dto';
import { RescheduleBookingDto } from './dto/reschedule-booking.dto';
import { UpdateBookingDto } from './dto/update-booking.dto';
import { UpdateBookingFeeDto } from './dto/update-booking-fee.dto';

export type BookingFeeQuote = {
  sportsId: number;
  sportsName: string;
  categoryId: number | null;
  categoryName: string | null;
  amount: string;
  totalFee: string;
  originalAmount: string;
  originalTotalFee: string;
  memberDiscountApplied: boolean;
  memberDiscountPercent: number;
  memberDiscountAmount: string;
  requiresSubCategory: boolean;
};

type BookingCheckoutJwt = {
  type: typeof BOOKING_CHECKOUT_TOKEN_TYPE;
  orderId: string;
  amount: string;
  mobileNo: string;
  aadharNo?: string;
  sportsId?: number;
  bookingDate?: string;
  slotId?: number;
  existingBookingId?: number;
};

type PublicBookingPersistContext = {
  feeQuote: BookingFeeQuote;
  existingUser: (typeof user.$inferSelect) | null;
};

@Injectable()
export class BookingsService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly bookingSlotService: BookingSlotService,
    private readonly bookingSportService: BookingSportService,
    private readonly bookingSportSubCategoryService: BookingSportSubCategoryService,
    private readonly otpService: OtpService,
    private readonly authorizationService: AuthorizationService,
    private readonly authService: AuthService,
    private readonly workflowActionService: WorkflowActionService,
    @Inject(forwardRef(() => PaymentsService))
    private readonly paymentsService: PaymentsService,
    private readonly paymentCheckoutService: PaymentCheckoutService,
    private readonly jwtService: JwtService,
    private readonly userService: UserService,
  ) {}

  private readonly adminBookingSelectFields = {
    bookingId: bookings.bookingId,
    studentName: bookings.studentName,
    mobileNo: bookings.mobileNo,
    bookingDate: bookings.bookingDate,
    status: bookings.status,
    statusName: workflowAction.name,
    rescheduledDate: bookings.rescheduledDate,
    rescheduledSlotId: bookings.rescheduledSlotId,
    slotId: bookings.slotId,
    slotDescription: bookingSlot.description,
    slotStartTime: bookingSlot.startTime,
    slotEndTime: bookingSlot.endTime,
    sportsId: bookings.sportsId,
    categoryId: bookings.categoryId,
    transactionId: bookings.transactionId,
    transactionStatus: bookings.transactionStatus,
    remarks: bookings.remarks,
    totalFee: bookings.totalFee,
    userId: user.userId,
    aadharNo: user.aadharNo,
    fatherName: user.fatherName,
    sportsName: bookingSport.sportsName,
    categoryName: bookingSportSubCategory.categoryName,
  };

  private async recordWorkflow(
    bookingId: number,
    userId: number,
    sportsId: number,
    status: number,
    now: Date,
  ) {
    await this.databaseService.db.insert(workflow).values({
      bookingId,
      userId,
      sportsId,
      status,
      createdOn: now,
    });
  }

  private async isSlotAvailable(
    sportsId: number,
    slotId: number,
    bookingDate: string,
    excludeBookingId?: number,
  ) {
    return this.bookingSlotService.isSlotAvailableForBooking(
      sportsId,
      slotId,
      bookingDate,
      excludeBookingId,
    );
  }

  async checkSlotAvailability(dto: CheckSlotAvailabilityDto) {
    await this.bookingSportService.findOne(dto.sportsId);

    if (isBookingDateInPast(dto.bookingDate)) {
      return {
        available: false,
        message: BOOKING_DATE_PAST_MESSAGE,
      };
    }

    const slotRecord = await this.validateBookingSlot(
      dto.slotId,
      dto.sportsId,
      null,
      dto.bookingDate,
    );

    if (
      !isSlotBookableForDate(dto.bookingDate, String(slotRecord.endTime))
    ) {
      return {
        available: false,
        message: SLOT_TIME_PASSED_MESSAGE,
      };
    }

    const available = await this.isSlotAvailable(
      dto.sportsId,
      dto.slotId,
      dto.bookingDate,
    );

    return {
      available,
      message: available ? null : SLOT_NOT_AVAILABLE_MESSAGE,
    };
  }

  private async validateBookingSlot(
    slotId: number,
    sportsId: number,
    categoryId: number | null,
    bookingDate?: string,
  ) {
    const [slotRecord] = await this.databaseService.db
      .select()
      .from(bookingSlot)
      .where(
        and(
          eq(bookingSlot.slotId, slotId),
          eq(bookingSlot.sportsId, sportsId),
          eq(bookingSlot.isDeleted, 0),
          eq(bookingSlot.isActive, 1),
        ),
      )
      .limit(1);

    if (!slotRecord) {
      throw new BadRequestException(
        'Selected slot is invalid for the chosen booking sport',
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

    if (bookingDate) {
      if (isBookingDateInPast(bookingDate)) {
        throw new BadRequestException(BOOKING_DATE_PAST_MESSAGE);
      }

      if (!isSlotBookableForDate(bookingDate, String(slotRecord.endTime))) {
        throw new BadRequestException(SLOT_TIME_PASSED_MESSAGE);
      }
    }

    return slotRecord;
  }

  private async createBookingPaymentTransaction(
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
          source: 'booking',
          totalFee,
          bookingSportsId: sportsId,
          ...(options?.gatewayOrderId
            ? {
                gatewayOrderId: options.gatewayOrderId,
                gateway: options.gatewayResponse,
              }
            : {}),
        }),
        sportsId: null,
        isActive: 1,
        createdOn: now,
        modifiedOn: now,
      })
      .returning();

    return createdTransaction;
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

  private async getExternalUserRoleId() {
    const [externalRole] = await this.databaseService.db
      .select({ roleId: role.roleId })
      .from(role)
      .where(
        and(eq(role.roleName, EXTERNAL_USER_ROLE), eq(role.isDeleted, 0)),
      )
      .limit(1);

    if (!externalRole) {
      throw new NotFoundException(
        'External User role is not configured. Please contact administrator. ' +
          'Run database migrations (0029_ensure_external_user_role) or seed roles.',
      );
    }

    return externalRole.roleId;
  }

  private async ensureUserRole(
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

  private async findUserByAadhar(aadharNo: string) {
    const [existingUser] = await this.databaseService.db
      .select()
      .from(user)
      .where(and(eq(user.aadharNo, aadharNo), eq(user.isDeleted, 0)))
      .limit(1);

    return existingUser ?? null;
  }

  private async assertBookingAccess(
    aadharNo: string,
    mobileNo: string,
    sessionMobileNo?: string,
  ) {
    if (sessionMobileNo && mobileNo !== sessionMobileNo) {
      throw new BadRequestException(
        'Booking mobile number must match your logged-in mobile number',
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

  private resolveSessionMobileConstraint(
    actingUser?: JwtPayload,
  ): string | undefined {
    return actingUser?.mobileNo ?? undefined;
  }

  async initiateBookingVerification(
    dto: InitiateBookingVerificationDto,
    actingUser?: JwtPayload,
  ) {
    const sessionMobileNo = this.resolveSessionMobileConstraint(actingUser);

    if (sessionMobileNo && dto.mobileNo !== sessionMobileNo) {
      throw new BadRequestException(
        'Booking mobile number must match your logged-in mobile number',
      );
    }

    const linkedUsers =
      await this.authorizationService.findLinkedUsersByMobile(dto.mobileNo);
    const mobileRegistered = linkedUsers.length > 0;

    await this.otpService.sendOtp({
      mobileNo: dto.mobileNo,
      purpose: 'booking',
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

  async getHouseholdBookingOptions(dto: HouseholdBookingOptionsDto) {
    const verification = await this.otpService.validateVerificationToken(
      dto.verificationToken,
      'booking',
    );

    return this.userService.findMobileProfileOptions(verification.mobileNo);
  }

  private async getActiveSubCategoriesForSport(sportsId: number) {
    return this.databaseService.db
      .select({
        categoryId: bookingSportSubCategory.categoryId,
        categoryName: bookingSportSubCategory.categoryName,
      })
      .from(bookingSportSubCategory)
      .where(
        and(
          eq(bookingSportSubCategory.sportsId, sportsId),
          eq(bookingSportSubCategory.isDeleted, 0),
          eq(bookingSportSubCategory.isActive, 1),
        ),
      )
      .orderBy(bookingSportSubCategory.categoryId);
  }

  private async findActiveBookingFee(
    sportsId: number,
    categoryId: number | null,
  ) {
    const conditions = [
      eq(bookingFees.sportsId, sportsId),
      eq(bookingFees.isDeleted, 0),
      eq(bookingFees.isActive, 1),
    ];

    if (categoryId === null) {
      conditions.push(isNull(bookingFees.categoryId));
    } else {
      conditions.push(eq(bookingFees.categoryId, categoryId));
    }

    const [record] = await this.databaseService.db
      .select({
        feeId: bookingFees.feeId,
        amount: bookingFees.amount,
        categoryId: bookingFees.categoryId,
        categoryName: bookingSportSubCategory.categoryName,
      })
      .from(bookingFees)
      .leftJoin(
        bookingSportSubCategory,
        eq(bookingFees.categoryId, bookingSportSubCategory.categoryId),
      )
      .where(and(...conditions))
      .limit(1);

    return record;
  }

  async calculateFees(
    dto: CalculateBookingFeesDto,
    _actingUser?: JwtPayload,
  ): Promise<BookingFeeQuote> {
    let memberDiscountPercent = 0;

    if (dto.verificationToken) {
      const verification = await this.otpService.validateVerificationToken(
        dto.verificationToken,
        'booking',
      );

      if (await this.isMemberMobile(verification.mobileNo)) {
        memberDiscountPercent = MEMBER_FEE_DISCOUNT_PERCENT;
      }
    }

    return this.calculateFeesWithMemberDiscount(dto, memberDiscountPercent);
  }

  private async calculateFeesWithMemberDiscount(
    dto: CalculateBookingFeesDto,
    memberDiscountPercent: number,
  ): Promise<BookingFeeQuote> {
    const sport = await this.bookingSportService.findOne(dto.sportsId);
    const subCategories = await this.getActiveSubCategoriesForSport(
      dto.sportsId,
    );
    const requiresSubCategory = subCategories.length > 0;

    if (
      requiresSubCategory &&
      (dto.categoryId === undefined || dto.categoryId === null)
    ) {
      throw new BadRequestException(
        'Sub-category is required for the selected booking sport',
      );
    }

    if (dto.categoryId !== undefined && dto.categoryId !== null) {
      const category = await this.bookingSportSubCategoryService.findOne(
        dto.categoryId,
      );

      if (category.sportsId !== dto.sportsId) {
        throw new BadRequestException(
          'Selected sub-category does not belong to the chosen booking sport',
        );
      }
    }

    const feeRecord = await this.findActiveBookingFee(
      dto.sportsId,
      dto.categoryId ?? null,
    );

    if (!feeRecord) {
      throw new NotFoundException(
        'No booking fee found for the selected sport and sub-category',
      );
    }

    const originalAmount = Number(feeRecord.amount).toFixed(2);
    const amount =
      memberDiscountPercent > 0
        ? this.applyPercentDiscount(originalAmount, memberDiscountPercent)
        : originalAmount;
    const memberDiscountAmount = (
      Number(originalAmount) - Number(amount)
    ).toFixed(2);

    return {
      sportsId: sport.sportsId,
      sportsName: sport.sportsName,
      categoryId: dto.categoryId ?? null,
      categoryName: feeRecord.categoryName ?? null,
      amount,
      totalFee: amount,
      originalAmount,
      originalTotalFee: originalAmount,
      memberDiscountApplied: memberDiscountPercent > 0,
      memberDiscountPercent,
      memberDiscountAmount,
      requiresSubCategory,
    };
  }

  private async preparePublicBookingContext(
    dto: PublicCreateBookingDto,
    actingUser?: JwtPayload,
  ): Promise<PublicBookingPersistContext> {
    const sessionMobileNo = this.resolveSessionMobileConstraint(actingUser);

    const existingUser = await this.assertBookingAccess(
      dto.aadharNo,
      dto.mobileNo,
      sessionMobileNo,
    );

    const feeQuote = await this.calculateFeesWithMemberDiscount(
      {
        sportsId: dto.sportsId,
        categoryId: dto.categoryId,
      },
      (await this.isMemberMobile(dto.mobileNo))
        ? MEMBER_FEE_DISCOUNT_PERCENT
        : 0,
    );

    await this.validateBookingSlot(
      dto.slotId,
      feeQuote.sportsId,
      feeQuote.categoryId,
      dto.bookingDate,
    );

    const slotAvailable = await this.isSlotAvailable(
      feeQuote.sportsId,
      dto.slotId,
      dto.bookingDate,
    );

    if (!slotAvailable) {
      throw new ConflictException(SLOT_NOT_AVAILABLE_MESSAGE);
    }

    return { feeQuote, existingUser };
  }

  private async findBookingFulfillmentByGatewayOrder(gatewayOrderId: string) {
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

    const [existingBooking] = await this.databaseService.db
      .select()
      .from(bookings)
      .where(eq(bookings.transactionId, paidTransaction.transactionId))
      .limit(1);

    if (!existingBooking) {
      return null;
    }

    return {
      booking: existingBooking,
      feeQuote: null,
      userId: existingBooking.userId,
      roleId: null,
      sportsId: existingBooking.sportsId,
      transactionId: paidTransaction.transactionId,
      alreadyFulfilled: true as const,
    };
  }

  private async persistPublicBooking(
    dto: PublicCreateBookingDto,
    context: PublicBookingPersistContext,
    paymentCompletion?: {
      gatewayOrderId: string;
      gatewayResponse: unknown;
    },
  ) {
    const { feeQuote, existingUser } = context;
    const now = new Date();
    let bookedUser = existingUser;

    if (!bookedUser) {
      [bookedUser] = await this.databaseService.db
        .insert(user)
        .values({
          aadharNo: dto.aadharNo,
          mobileNo: dto.mobileNo,
          name: dto.name,
          fatherName: '-',
          feeConcession: 0,
          publicProfileId: generatePublicProfileId(),
          isActive: 1,
          createdOn: now,
          modifiedOn: now,
        })
        .returning();
    }

    const externalUserRoleId = await this.getExternalUserRoleId();

    await this.ensureUserRole(bookedUser.userId, externalUserRoleId, now);

    const paymentTransactionRecord = await this.createBookingPaymentTransaction(
      bookedUser.userId,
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

    if (bookedUser.roleId == null) {
      await this.databaseService.db
        .update(user)
        .set({
          roleId: externalUserRoleId,
          modifiedOn: now,
        })
        .where(eq(user.userId, bookedUser.userId));

      bookedUser = {
        ...bookedUser,
        roleId: externalUserRoleId,
      };
    }

    const forwardForApprovalId =
      await this.workflowActionService.resolveActionId(
        WORKFLOW_ACTION_NAMES.FORWARD_FOR_APPROVAL,
      );

    const [createdBooking] = await this.databaseService.db
      .insert(bookings)
      .values({
        userId: bookedUser.userId,
        mobileNo: dto.mobileNo,
        studentName: existingUser?.name ?? dto.name,
        slotId: dto.slotId,
        sportsId: feeQuote.sportsId,
        categoryId: feeQuote.categoryId ?? null,
        transactionId: paymentTransactionRecord.transactionId,
        transactionStatus: paymentTransactionRecord.status,
        totalFee: feeQuote.totalFee,
        bookingDate: dto.bookingDate,
        status: forwardForApprovalId,
        createdOn: now,
        modifiedOn: now,
      })
      .returning();

    await this.recordWorkflow(
      createdBooking.bookingId,
      bookedUser.userId,
      feeQuote.sportsId,
      forwardForApprovalId,
      now,
    );

    return {
      booking: createdBooking,
      feeQuote,
      userId: bookedUser.userId,
      roleId: externalUserRoleId,
      sportsId: feeQuote.sportsId,
      transactionId: paymentTransactionRecord.transactionId,
    };
  }

  async initiatePublicBookingPayment(
    _dto: PublicCreateBookingDto,
    _actingUser?: JwtPayload,
  ) {
    throw new BadRequestException(
      'Submit a slot booking request first. Payment is available after admin approval from My Bookings.',
    );
  }

  async initiateApprovedBookingPayment(
    bookingId: number,
    actingUser: JwtPayload,
  ) {
    const mobileNo = actingUser.mobileNo?.trim();

    if (!mobileNo) {
      throw new UnauthorizedException('Session mobile is required');
    }

    const current = await this.findOne(bookingId);

    if (current.mobileNo.trim() !== mobileNo) {
      throw new UnauthorizedException(
        'This booking does not belong to your mobile number',
      );
    }

    const actionIds =
      await this.workflowActionService.resolveBookingWorkflowActionIds();

    if (current.status !== actionIds.approvedId) {
      throw new BadRequestException(
        'Payment is only available after admin approves your booking request.',
      );
    }

    if (current.transactionStatus === 'Paid') {
      throw new BadRequestException('This booking is already paid.');
    }

    const amount = formatHdfcAmount(String(current.totalFee ?? '0'));

    if (Number(amount) <= 0) {
      const now = new Date();

      if (current.transactionId) {
        await this.databaseService.db
          .update(paymentTransaction)
          .set({ status: 'Paid', modifiedOn: now })
          .where(eq(paymentTransaction.transactionId, current.transactionId));
      }

      await this.databaseService.db
        .update(bookings)
        .set({ transactionStatus: 'Paid', modifiedOn: now })
        .where(eq(bookings.bookingId, bookingId));

      return {
        paymentRequired: false,
        amount,
        booking: { bookingId },
      };
    }

    if (!this.paymentsService.isHdfcEnabled()) {
      throw new BadRequestException(
        'Online payment is not enabled. Contact the office to complete payment.',
      );
    }

    if (!current.transactionId) {
      throw new BadRequestException(
        'Payment record is missing for this booking. Contact support.',
      );
    }

    const orderId = buildCheckoutGatewayOrderId();
    const expiresAt = new Date(Date.now() + 45 * 60 * 1000);

    await this.paymentCheckoutService.createInitiatedCheckout({
      gatewayOrderId: orderId,
      context: 'booking',
      amount,
      mobileNo,
      payload: {
        existingBookingId: bookingId,
        mobileNo,
      },
      expiresAt,
    });

    await this.databaseService.db
      .update(paymentTransaction)
      .set({
        gatewayOrderId: orderId,
        amount,
        status: 'Pending',
        modifiedOn: new Date(),
      })
      .where(eq(paymentTransaction.transactionId, current.transactionId));

    let session: Awaited<
      ReturnType<PaymentsService['createDirectHdfcSession']>
    >;

    try {
      session = await this.paymentsService.createDirectHdfcSession({
        mobileNo,
        customerName: current.studentName,
        amount,
        description: `MPKG slot booking #${bookingId}`,
        orderId,
        udf1: `booking:${bookingId}`,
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
        type: BOOKING_CHECKOUT_TOKEN_TYPE,
        orderId: session.orderId,
        amount: session.amount,
        mobileNo,
        existingBookingId: bookingId,
      } satisfies BookingCheckoutJwt,
      { expiresIn: '45m' as const },
    );

    return {
      paymentRequired: true,
      amount: session.amount,
      orderId: session.orderId,
      paymentUrl: session.paymentUrl,
      checkoutToken,
      booking: { bookingId },
    };
  }

  private async syncBookingPaymentAmount(
    transactionId: number | null,
    totalFee: string,
    now: Date,
  ) {
    if (!transactionId) {
      return;
    }

    await this.databaseService.db
      .update(paymentTransaction)
      .set({
        amount: totalFee,
        status: Number(totalFee) === 0 ? 'Paid' : 'Pending',
        modifiedOn: now,
      })
      .where(eq(paymentTransaction.transactionId, transactionId));
  }

  private coercePublicBookingCheckoutPayload(
    payload: unknown,
  ): PublicCreateBookingDto {
    const raw = payload as Record<string, unknown>;

    return {
      verificationToken: String(raw.verificationToken ?? ''),
      aadharNo: String(raw.aadharNo ?? ''),
      mobileNo: String(raw.mobileNo ?? ''),
      name: String(raw.name ?? ''),
      sportsId: Number(raw.sportsId),
      slotId: Number(raw.slotId),
      bookingDate: String(raw.bookingDate ?? ''),
      categoryId:
        raw.categoryId === null || raw.categoryId === undefined
          ? null
          : Number(raw.categoryId),
    };
  }

  async fulfillBookingFromCheckout(
    gatewayOrderId: string,
    gatewayResponse?: unknown,
    actingUser?: JwtPayload,
  ) {
    const existingFulfillment =
      await this.findBookingFulfillmentByGatewayOrder(gatewayOrderId);

    if (existingFulfillment) {
      await this.paymentCheckoutService.markCompletedIfOpen(
        gatewayOrderId,
        existingFulfillment.booking.bookingId,
      );
      return existingFulfillment;
    }

    const checkout =
      await this.paymentCheckoutService.findByGatewayOrderId(gatewayOrderId);

    if (!checkout) {
      throw new NotFoundException(
        'No server checkout record found for this payment order',
      );
    }

    const checkoutState = this.paymentCheckoutService.assertCheckoutOpen(
      checkout,
      'booking',
      { allowExpiredAfterPayment: true },
    );

    if (
      checkoutState.alreadyCompleted &&
      checkout.fulfillmentReferenceId != null
    ) {
      const [bookingRow] = await this.databaseService.db
        .select()
        .from(bookings)
        .where(eq(bookings.bookingId, checkout.fulfillmentReferenceId))
        .limit(1);

      if (bookingRow) {
        return {
          booking: bookingRow,
          feeQuote: null,
          userId: bookingRow.userId,
          roleId: null,
          sportsId: bookingRow.sportsId,
          transactionId: bookingRow.transactionId,
          alreadyFulfilled: true as const,
        };
      }
    }

    const payloadRaw = checkout.payload as Record<string, unknown>;

    if (payloadRaw.existingBookingId != null) {
      return this.fulfillExistingBookingPayment(
        gatewayOrderId,
        Number(payloadRaw.existingBookingId),
        checkout,
        gatewayResponse,
      );
    }

    const dto = this.coercePublicBookingCheckoutPayload(checkout.payload);

    const gateway = await this.paymentsService.assertOrderChargedWithAmount(
      gatewayOrderId,
      checkout.mobileNo,
      formatHdfcAmount(String(checkout.amount)),
    );

    this.paymentCheckoutService.assertAmountMatches(
      checkout,
      gateway.amount ?? String(checkout.amount),
    );

    const context = await this.preparePublicBookingContext(dto, actingUser);

    if (!paymentAmountsEqual(context.feeQuote.totalFee, checkout.amount)) {
      throw new BadRequestException(
        'Booking fee has changed. Please start checkout again.',
      );
    }

    await this.consumeOtpForPaidCheckout(
      dto.verificationToken,
      dto.mobileNo,
    );

    const saved = await this.persistPublicBooking(dto, context, {
      gatewayOrderId,
      gatewayResponse: gatewayResponse ?? gateway.gateway,
    });

    await this.paymentCheckoutService.markCompletedIfOpen(
      gatewayOrderId,
      saved.booking.bookingId,
    );

    return saved;
  }

  private async consumeOtpForPaidCheckout(
    verificationToken: string,
    mobileNo: string,
  ) {
    try {
      await this.otpService.consumeVerificationToken(
        verificationToken,
        'booking',
        mobileNo,
      );
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        return;
      }

      throw error;
    }
  }

  async completePublicBookingAfterPayment(
    dto: CompleteBookingAfterPaymentDto,
    actingUser?: JwtPayload,
  ) {
    if (dto.checkoutToken?.trim()) {
      let payload: BookingCheckoutJwt;

      try {
        payload = await this.jwtService.verifyAsync<BookingCheckoutJwt>(
          dto.checkoutToken,
        );
      } catch {
        throw new UnauthorizedException('Booking checkout session expired');
      }

      if (payload.type !== BOOKING_CHECKOUT_TOKEN_TYPE) {
        throw new UnauthorizedException('Invalid booking checkout token');
      }

      if (payload.orderId !== dto.orderId) {
        throw new BadRequestException(
          'Checkout token does not match payment order',
        );
      }
    } else {
      throw new UnauthorizedException(
        'Missing booking checkout token for this payment order',
      );
    }

    return this.fulfillBookingFromCheckout(dto.orderId, undefined, actingUser);
  }

  async createPublicBooking(
    dto: PublicCreateBookingDto,
    actingUser?: JwtPayload,
  ) {
    await this.otpService.consumeVerificationToken(
      dto.verificationToken,
      'booking',
      dto.mobileNo,
    );

    const context = await this.preparePublicBookingContext(dto, actingUser);
    const saved = await this.persistPublicBooking(dto, context);

    const auth = await this.authService.issueOtpStyleSessionForUser(
      saved.userId,
      dto.mobileNo.trim(),
    );

    return {
      ...saved,
      accessToken: auth.accessToken,
      user: auth.user,
    };
  }

  private async fulfillExistingBookingPayment(
    gatewayOrderId: string,
    bookingId: number,
    checkout: { amount: string; mobileNo: string },
    gatewayResponse?: unknown,
  ) {
    const gateway = await this.paymentsService.assertOrderChargedWithAmount(
      gatewayOrderId,
      checkout.mobileNo,
      formatHdfcAmount(String(checkout.amount)),
    );

    const current = await this.findOne(bookingId);
    const now = new Date();

    if (current.transactionId) {
      await this.databaseService.db
        .update(paymentTransaction)
        .set({
          status: 'Paid',
          gatewayOrderId,
          amount: formatHdfcAmount(String(checkout.amount)),
          response: JSON.stringify({
            source: 'booking',
            gateway: gatewayResponse ?? gateway.gateway,
            existingBookingId: bookingId,
          }),
          modifiedOn: now,
        })
        .where(eq(paymentTransaction.transactionId, current.transactionId));
    }

    await this.databaseService.db
      .update(bookings)
      .set({
        transactionStatus: 'Paid',
        modifiedOn: now,
      })
      .where(eq(bookings.bookingId, bookingId));

    await this.paymentCheckoutService.markCompletedIfOpen(
      gatewayOrderId,
      bookingId,
    );

    const [bookingRow] = await this.databaseService.db
      .select()
      .from(bookings)
      .where(eq(bookings.bookingId, bookingId))
      .limit(1);

    return {
      booking: bookingRow!,
      feeQuote: null,
      userId: current.userId,
      roleId: null,
      sportsId: current.sportsId,
      transactionId: current.transactionId,
    };
  }

  private mapBookingRecord(record: {
    bookingId: number;
    studentName: string;
    mobileNo: string;
    bookingDate: string;
    status: number;
    statusName?: string | null;
    rescheduledDate?: string | null;
    rescheduledSlotId?: number | null;
    slotId: number;
    slotDescription?: string | null;
    slotStartTime?: string | null;
    slotEndTime?: string | null;
    sportsId: number;
    categoryId?: number | null;
    transactionId?: number | null;
    transactionStatus?: string | null;
    remarks?: string | null;
    totalFee?: string | null;
    userId: number;
    aadharNo: string;
    fatherName: string;
    sportsName?: string | null;
    categoryName?: string | null;
  }) {
    return {
      bookingId: record.bookingId,
      userId: record.userId,
      studentName: record.studentName,
      aadharNo: record.aadharNo,
      fatherName: record.fatherName,
      mobileNo: record.mobileNo,
      slotId: record.slotId,
      slotDescription: record.slotDescription ?? null,
      slotStartTime: record.slotStartTime ?? null,
      slotEndTime: record.slotEndTime ?? null,
      sportsId: record.sportsId,
      sportsName: record.sportsName ?? null,
      categoryId: record.categoryId ?? null,
      categoryName: record.categoryName ?? null,
      transactionId: record.transactionId ?? null,
      transactionStatus: record.transactionStatus ?? null,
      remarks: record.remarks ?? null,
      totalFee: record.totalFee ?? null,
      bookingDate: record.bookingDate,
      status: record.status,
      statusName: record.statusName ?? null,
      rescheduledDate: record.rescheduledDate ?? null,
      rescheduledSlotId: record.rescheduledSlotId ?? null,
    };
  }

  async findAllAdmin(query: ListBookingsQueryDto) {
    const conditions = [eq(user.isDeleted, 0)];

    if (query.name?.trim()) {
      const nameTerm = `%${query.name.trim()}%`;
      conditions.push(
        or(
          ilike(bookings.studentName, nameTerm),
          ilike(user.name, nameTerm),
        )!,
      );
    }

    if (query.aadharNo?.trim()) {
      conditions.push(ilike(user.aadharNo, `%${query.aadharNo.trim()}%`));
    }

    if (query.mobileNo?.trim()) {
      conditions.push(ilike(bookings.mobileNo, `%${query.mobileNo.trim()}%`));
    }

    if (query.sportsId !== undefined) {
      conditions.push(eq(bookings.sportsId, query.sportsId));
    }

    if (query.bookingDateFrom) {
      conditions.push(gte(bookings.bookingDate, query.bookingDateFrom));
    }

    if (query.bookingDateTo) {
      conditions.push(lte(bookings.bookingDate, query.bookingDateTo));
    }

    if (query.status !== undefined) {
      conditions.push(eq(bookings.status, query.status));
    }

    if (query.transactionStatus) {
      conditions.push(eq(bookings.transactionStatus, query.transactionStatus));
    }

    const whereClause = and(...conditions);
    const offset = (query.page - 1) * query.limit;

    const [countRow] = await this.databaseService.db
      .select({ total: count() })
      .from(bookings)
      .innerJoin(user, eq(bookings.userId, user.userId))
      .where(whereClause);

    const total = Number(countRow?.total ?? 0);

    const records = await this.databaseService.db
      .select(this.adminBookingSelectFields)
      .from(bookings)
      .innerJoin(user, eq(bookings.userId, user.userId))
      .leftJoin(bookingSport, eq(bookings.sportsId, bookingSport.sportsId))
      .leftJoin(
        bookingSportSubCategory,
        eq(bookings.categoryId, bookingSportSubCategory.categoryId),
      )
      .leftJoin(bookingSlot, eq(bookings.slotId, bookingSlot.slotId))
      .leftJoin(workflowAction, eq(bookings.status, workflowAction.id))
      .where(whereClause)
      .orderBy(desc(bookings.createdOn), desc(bookings.bookingId))
      .limit(query.limit)
      .offset(offset);

    return {
      data: records.map((record) => this.mapBookingRecord(record)),
      meta: buildPaginatedMeta(query.page, query.limit, total),
    };
  }

  async findOne(id: number) {
    const [record] = await this.databaseService.db
      .select()
      .from(bookings)
      .where(eq(bookings.bookingId, id));

    if (!record) {
      throw new NotFoundException(`Booking with id ${id} not found`);
    }

    return record;
  }

  async getAdminBookingById(id: number) {
    const [record] = await this.databaseService.db
      .select(this.adminBookingSelectFields)
      .from(bookings)
      .innerJoin(user, eq(bookings.userId, user.userId))
      .leftJoin(bookingSport, eq(bookings.sportsId, bookingSport.sportsId))
      .leftJoin(
        bookingSportSubCategory,
        eq(bookings.categoryId, bookingSportSubCategory.categoryId),
      )
      .leftJoin(bookingSlot, eq(bookings.slotId, bookingSlot.slotId))
      .leftJoin(workflowAction, eq(bookings.status, workflowAction.id))
      .where(and(eq(bookings.bookingId, id), eq(user.isDeleted, 0)));

    if (!record) {
      throw new NotFoundException(`Booking with id ${id} not found`);
    }

    return this.mapBookingRecord(record);
  }

  async findByMobileNo(mobileNo: string) {
    const records = await this.databaseService.db
      .select(this.adminBookingSelectFields)
      .from(bookings)
      .innerJoin(user, eq(bookings.userId, user.userId))
      .leftJoin(bookingSport, eq(bookings.sportsId, bookingSport.sportsId))
      .leftJoin(
        bookingSportSubCategory,
        eq(bookings.categoryId, bookingSportSubCategory.categoryId),
      )
      .leftJoin(bookingSlot, eq(bookings.slotId, bookingSlot.slotId))
      .leftJoin(workflowAction, eq(bookings.status, workflowAction.id))
      .where(
        and(
          or(
            eq(bookings.mobileNo, mobileNo),
            eq(user.mobileNo, mobileNo),
          ),
          eq(user.isDeleted, 0),
        ),
      )
      .orderBy(desc(bookings.createdOn), desc(bookings.bookingId));

    return records.map((record) => this.mapBookingRecord(record));
  }

  private isBookingPaid(transactionStatus: string | null | undefined) {
    return transactionStatus === 'Paid';
  }

  private assertBookingPaymentNotComplete(transactionStatus: string | null) {
    if (this.isBookingPaid(transactionStatus)) {
      throw new BadRequestException(BOOKING_PAYMENT_COMPLETED_ADMIN_MESSAGE);
    }
  }

  private async assertPendingForReview(status: number) {
    const forwardForApprovalId = await this.workflowActionService.resolveActionId(
      WORKFLOW_ACTION_NAMES.FORWARD_FOR_APPROVAL,
    );

    if (status !== forwardForApprovalId) {
      throw new BadRequestException(BOOKING_NOT_PENDING_MESSAGE);
    }
  }

  private async assertReschedulable(status: number) {
    const actionIds = await this.workflowActionService.resolveBookingWorkflowActionIds();

    if (
      status !== actionIds.approvedId &&
      status !== actionIds.forwardForApprovalId
    ) {
      throw new BadRequestException(BOOKING_NOT_RESCHEDULABLE_MESSAGE);
    }
  }

  private async assertNotTerminalBooking(status: number) {
    const { rejectedId, cancelledId } =
      await this.workflowActionService.resolveBookingWorkflowActionIds();

    if (status === rejectedId) {
      throw new BadRequestException(BOOKING_ALREADY_REJECTED_MESSAGE);
    }

    if (status === cancelledId) {
      throw new BadRequestException(BOOKING_ALREADY_CANCELLED_MESSAGE);
    }
  }

  private async assertRejectable(
    status: number,
    transactionStatus: string | null,
  ) {
    this.assertBookingPaymentNotComplete(transactionStatus);
    await this.assertNotTerminalBooking(status);

    const { forwardForApprovalId, approvedId } =
      await this.workflowActionService.resolveBookingWorkflowActionIds();

    if (status !== forwardForApprovalId && status !== approvedId) {
      throw new BadRequestException(BOOKING_CANNOT_REJECT_MESSAGE);
    }
  }

  async cancelByUser(
    bookingId: number,
    mobileNo: string,
    dto: CancelMyBookingDto = {},
  ) {
    const current = await this.findOne(bookingId);

    if (current.mobileNo !== mobileNo) {
      throw new ForbiddenException(BOOKING_NOT_OWNED_MESSAGE);
    }

    if (this.isBookingPaid(current.transactionStatus)) {
      throw new BadRequestException(BOOKING_CANCEL_AFTER_PAYMENT_MESSAGE);
    }

    await this.assertNotTerminalBooking(current.status);

    const cancelledId = await this.workflowActionService.resolveActionId(
      WORKFLOW_ACTION_NAMES.CANCELLED,
    );

    const now = new Date();
    const userNote = dto.reason?.trim();
    const remarks = userNote ?? undefined;

    await this.databaseService.db
      .update(bookings)
      .set({
        status: cancelledId,
        ...(remarks !== undefined && { remarks }),
        modifiedOn: now,
      })
      .where(eq(bookings.bookingId, bookingId));

    await this.recordWorkflow(
      bookingId,
      current.userId,
      current.sportsId,
      cancelledId,
      now,
    );

    return this.getAdminBookingById(bookingId);
  }

  async approve(id: number, dto: ApproveBookingDto, modifiedBy?: number) {
    const current = await this.findOne(id);
    await this.assertPendingForReview(current.status);

    const approvedId = await this.workflowActionService.resolveActionId(
      WORKFLOW_ACTION_NAMES.APPROVED,
    );
    const now = new Date();

    const nextTotalFee = dto.totalFee ?? current.totalFee ?? '0';

    await this.databaseService.db
      .update(bookings)
      .set({
        status: approvedId,
        totalFee: nextTotalFee,
        transactionStatus:
          Number(nextTotalFee) === 0 ? 'Paid' : 'Pending',
        ...(dto.remarks !== undefined && { remarks: dto.remarks }),
        modifiedBy,
        modifiedOn: now,
      })
      .where(eq(bookings.bookingId, id));

    await this.syncBookingPaymentAmount(
      current.transactionId,
      nextTotalFee,
      now,
    );

    await this.recordWorkflow(
      id,
      current.userId,
      current.sportsId,
      approvedId,
      now,
    );

    return this.getAdminBookingById(id);
  }

  async reject(id: number, dto: RejectBookingDto, modifiedBy?: number) {
    const current = await this.findOne(id);
    await this.assertRejectable(current.status, current.transactionStatus);

    const rejectedId = await this.workflowActionService.resolveActionId(
      WORKFLOW_ACTION_NAMES.REJECTED,
    );
    const now = new Date();

    await this.databaseService.db
      .update(bookings)
      .set({
        status: rejectedId,
        ...(dto.remarks !== undefined && { remarks: dto.remarks }),
        modifiedBy,
        modifiedOn: now,
      })
      .where(eq(bookings.bookingId, id));

    await this.recordWorkflow(
      id,
      current.userId,
      current.sportsId,
      rejectedId,
      now,
    );

    return this.getAdminBookingById(id);
  }

  async reschedule(
    id: number,
    dto: RescheduleBookingDto,
    modifiedBy?: number,
  ) {
    const current = await this.findOne(id);
    await this.assertNotTerminalBooking(current.status);
    await this.assertReschedulable(current.status);

    await this.validateBookingSlot(
      dto.slotId,
      current.sportsId,
      current.categoryId,
      dto.bookingDate,
    );

    const available = await this.isSlotAvailable(
      current.sportsId,
      dto.slotId,
      dto.bookingDate,
      id,
    );

    if (!available) {
      throw new ConflictException(SLOT_NOT_AVAILABLE_MESSAGE);
    }

    const approvedId = await this.workflowActionService.resolveActionId(
      WORKFLOW_ACTION_NAMES.APPROVED,
    );
    const now = new Date();

    await this.databaseService.db
      .update(bookings)
      .set({
        bookingDate: dto.bookingDate,
        slotId: dto.slotId,
        rescheduledDate: dto.bookingDate,
        rescheduledSlotId: dto.slotId,
        status: approvedId,
        modifiedBy,
        modifiedOn: now,
      })
      .where(eq(bookings.bookingId, id));

    await this.recordWorkflow(
      id,
      current.userId,
      current.sportsId,
      approvedId,
      now,
    );

    return this.getAdminBookingById(id);
  }

  async updateFee(id: number, dto: UpdateBookingFeeDto, modifiedBy?: number) {
    const current = await this.findOne(id);
    await this.assertPendingForReview(current.status);
    this.assertBookingPaymentNotComplete(current.transactionStatus);

    const now = new Date();

    await this.databaseService.db
      .update(bookings)
      .set({
        totalFee: dto.totalFee,
        transactionStatus:
          Number(dto.totalFee) === 0 ? 'Paid' : current.transactionStatus,
        ...(dto.remarks !== undefined && { remarks: dto.remarks }),
        modifiedBy,
        modifiedOn: now,
      })
      .where(eq(bookings.bookingId, id));

    await this.syncBookingPaymentAmount(
      current.transactionId,
      dto.totalFee,
      now,
    );

    return this.getAdminBookingById(id);
  }

  async update(id: number, dto: UpdateBookingDto) {
    const current = await this.findOne(id);
    const now = new Date();
    const nextStatus = dto.status ?? current.status;

    const [updated] = await this.databaseService.db
      .update(bookings)
      .set({
        ...(dto.mobileNo !== undefined && { mobileNo: dto.mobileNo }),
        ...(dto.bookingDate !== undefined && { bookingDate: dto.bookingDate }),
        ...(dto.status !== undefined && { status: dto.status }),
        ...(dto.modifiedBy !== undefined && { modifiedBy: dto.modifiedBy }),
        modifiedOn: now,
      })
      .where(eq(bookings.bookingId, id))
      .returning();

    if (dto.status !== undefined) {
      await this.recordWorkflow(
        id,
        current.userId,
        current.sportsId,
        nextStatus,
        now,
      );
    }

    return updated;
  }

  async remove(_id: number, _deletedBy?: number) {
    throw new ForbiddenException(BOOKING_ADMIN_CANNOT_CANCEL_MESSAGE);
  }
}
