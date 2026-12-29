import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { PERMISSIONS } from '../../common/constants/permissions.constants';
import { RequireAnyPermissions } from '../../common/decorators/require-any-permissions.decorator';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../../common/guards/optional-jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { SuperAdminGuard } from '../../common/guards/super-admin.guard';
import { XLSX_MIME_TYPE } from '../../common/utils/spreadsheet-export.util';
import type { JwtPayload } from '../../common/types/jwt-payload.type';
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
import { EnrollmentService } from './enrollment.service';

@ApiTags('enrollments')
@Controller('enrollments')
export class EnrollmentController {
  constructor(private readonly enrollmentService: EnrollmentService) {}

  @Post('calculate-fees')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: 'Calculate registration and enrollment fees' })
  calculateFees(
    @Body() dto: CalculateEnrollmentFeesDto,
    @Req() req: { user?: JwtPayload },
  ) {
    return this.enrollmentService.calculateFees(dto, req.user);
  }

  @Post('check-eligibility')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({
    summary: 'Check whether an Aadhar number is already enrolled in a sport',
  })
  checkEligibility(
    @Body() dto: CheckEnrollmentEligibilityDto,
    @Req() req: { user?: JwtPayload },
  ) {
    return this.enrollmentService.checkEnrollmentEligibility(dto, req.user);
  }

  @Post('initiate-verification')
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({
    summary:
      'Check registration status and send OTP for new public enrollments',
  })
  initiateVerification(
    @Body() dto: InitiateEnrollmentVerificationDto,
    @Req() req: { user?: JwtPayload },
  ) {
    return this.enrollmentService.initiateEnrollmentVerification(
      dto,
      req.user,
    );
  }

  @Post('household-options')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({
    summary:
      'List the member and family on a verified mobile (picking one enables the member discount)',
  })
  householdOptions(
    @Body() dto: HouseholdEnrollmentOptionsDto,
    @Req() req: { user?: JwtPayload },
  ) {
    return this.enrollmentService.getHouseholdEnrollmentOptions(dto, req.user);
  }

  @Post('public')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: 'Submit a public student enrollment' })
  createPublic(
    @Body() dto: PublicCreateEnrollmentDto,
    @Req() req: { user?: JwtPayload },
  ) {
    return this.enrollmentService.createPublicEnrollment(dto, req.user);
  }

  @Post('public/checkout')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({
    summary:
      'Start enrollment payment (no DB enrollment until payment succeeds)',
  })
  checkoutPublic(
    @Body() dto: PublicCreateEnrollmentDto,
    @Req() req: { user?: JwtPayload },
  ) {
    return this.enrollmentService.initiatePublicEnrollmentPayment(
      dto,
      req.user,
    );
  }

  @Post('public/complete')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({
    summary: 'Finalize enrollment after successful HDFC payment',
  })
  completePublicAfterPayment(
    @Body() dto: CompleteEnrollmentAfterPaymentDto,
    @Req() req: { user?: JwtPayload },
  ) {
    return this.enrollmentService.completePublicEnrollmentAfterPayment(
      dto,
      req.user,
    );
  }

  @Post('renew/checkout')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.ENROLLMENTS_READ_OWN)
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'Start renewal payment for an existing enrollment (logged-in, no OTP)',
  })
  renewCheckout(
    @Body() dto: RenewEnrollmentCheckoutDto,
    @Req() req: { user: JwtPayload },
  ) {
    return this.enrollmentService.initiateRenewalCheckout(dto, req.user);
  }

  @Get('my/payment-history')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.ENROLLMENTS_READ_OWN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Payment ledger for all enrollments on the logged-in mobile number',
  })
  findMyPaymentHistory(@Req() req: { user: JwtPayload }) {
    return this.enrollmentService.findPaymentHistoryByMobile(req.user.mobileNo!);
  }

  @Get('my')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.ENROLLMENTS_READ_OWN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get enrollments linked to the logged-in mobile number' })
  findMyEnrollments(@Req() req: { user: JwtPayload }) {
    return this.enrollmentService.findByMobileNo(req.user.mobileNo!);
  }

  @Post()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.ENROLLMENTS_MANAGE)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create an enrollment (admin)' })
  create(@Body() dto: CreateEnrollmentDto) {
    return this.enrollmentService.create(dto);
  }

  @Get()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequireAnyPermissions(
    PERMISSIONS.ENROLLMENTS_MANAGE,
    PERMISSIONS.ENROLLMENTS_READ_ASSIGNED_SPORT,
  )
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'List enrollments with filters (admin: all sports; coach: assigned sport only)',
  })
  findAll(
    @Query() query: ListEnrollmentsQueryDto,
    @Req() req: { user: JwtPayload },
  ) {
    return this.enrollmentService.findAllAdmin(query, req.user);
  }

  @Get('filter-slots')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequireAnyPermissions(
    PERMISSIONS.ENROLLMENTS_MANAGE,
    PERMISSIONS.ENROLLMENTS_READ_ASSIGNED_SPORT,
  )
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'List slots for enrollment filters (after sport is selected)',
  })
  @ApiQuery({ name: 'sportsId', required: false, type: Number })
  findFilterSlots(
    @Query('sportsId', new ParseIntPipe({ optional: true }))
    sportsId: number | undefined,
    @Req() req: { user: JwtPayload },
  ) {
    return this.enrollmentService.findSlotsForAdminFilter(
      sportsId,
      req.user,
    );
  }

  @Get('export')
  @UseGuards(JwtAuthGuard, PermissionsGuard, SuperAdminGuard)
  @RequirePermissions(PERMISSIONS.ENROLLMENTS_MANAGE)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Export enrollments as Excel (Super Admin)' })
  async exportXlsx(
    @Query() query: ListEnrollmentsQueryDto,
    @Req() req: { user: JwtPayload },
    @Res() res: Response,
  ) {
    const body = await this.enrollmentService.exportAdminXlsx(query, req.user);
    const date = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', XLSX_MIME_TYPE);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="enrollments-${date}.xlsx"`,
    );
    res.send(body);
  }

  @Get(':id/payment-history')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequireAnyPermissions(
    PERMISSIONS.ENROLLMENTS_MANAGE,
    PERMISSIONS.ENROLLMENTS_READ_ASSIGNED_SPORT,
  )
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Payment ledger for an enrollment (admin / assigned coach)',
  })
  paymentHistory(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: { user: JwtPayload },
  ) {
    return this.enrollmentService.findEnrollmentPaymentHistory(id, req.user);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.ENROLLMENTS_MANAGE)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get an enrollment by id (admin)' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.enrollmentService.findOne(id);
  }

  @Patch(':id/deactivate')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequireAnyPermissions(
    PERMISSIONS.ENROLLMENTS_MANAGE,
    PERMISSIONS.ENROLLMENTS_READ_ASSIGNED_SPORT,
  )
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Deactivate enrollment for one sport (admin / assigned coach)',
  })
  deactivate(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateEnrollmentStatusDto,
    @Req() req: { user: JwtPayload },
  ) {
    return this.enrollmentService.deactivateEnrollment(
      id,
      dto,
      req.user.sub,
      req.user,
    );
  }

  @Patch(':id/activate')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequireAnyPermissions(
    PERMISSIONS.ENROLLMENTS_MANAGE,
    PERMISSIONS.ENROLLMENTS_READ_ASSIGNED_SPORT,
  )
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Activate an enrollment (admin / assigned coach)' })
  activate(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateEnrollmentStatusDto,
    @Req() req: { user: JwtPayload },
  ) {
    return this.enrollmentService.activateEnrollment(
      id,
      dto,
      req.user.sub,
      req.user,
    );
  }

  @Patch(':id/extend-end-date')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequireAnyPermissions(
    PERMISSIONS.ENROLLMENTS_MANAGE,
    PERMISSIONS.ENROLLMENTS_READ_ASSIGNED_SPORT,
  )
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Extend payment validity end date (by date or days)',
  })
  extendEndDate(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ExtendEnrollmentEndDateDto,
    @Req() req: { user: JwtPayload },
  ) {
    return this.enrollmentService.extendEndDate(
      id,
      dto,
      req.user.sub,
      req.user,
    );
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.ENROLLMENTS_MANAGE)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update an enrollment (admin)' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateEnrollmentDto,
  ) {
    return this.enrollmentService.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.ENROLLMENTS_MANAGE)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Soft delete an enrollment (admin)' })
  remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: { user: JwtPayload },
  ) {
    return this.enrollmentService.remove(id, req.user.sub);
  }
}
