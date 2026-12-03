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
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '../../common/constants/permissions.constants';
import { RequireAnyPermissions } from '../../common/decorators/require-any-permissions.decorator';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../../common/guards/optional-jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import type { JwtPayload } from '../../common/types/jwt-payload.type';
import { CalculateEnrollmentFeesDto } from './dto/calculate-enrollment-fees.dto';
import { CheckEnrollmentEligibilityDto } from './dto/check-enrollment-eligibility.dto';
import { InitiateEnrollmentVerificationDto } from './dto/initiate-enrollment-verification.dto';
import { CreateEnrollmentDto } from './dto/create-enrollment.dto';
import { ListEnrollmentsQueryDto } from './dto/list-enrollments-query.dto';
import { CompleteEnrollmentAfterPaymentDto } from './dto/complete-enrollment-after-payment.dto';
import { PublicCreateEnrollmentDto } from './dto/public-create-enrollment.dto';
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
  @ApiOperation({
    summary: 'Check whether an Aadhar number is already enrolled in a sport',
  })
  checkEligibility(@Body() dto: CheckEnrollmentEligibilityDto) {
    return this.enrollmentService.checkEnrollmentEligibility(dto);
  }

  @Post('initiate-verification')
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
  @RequirePermissions(PERMISSIONS.ENROLLMENTS_MANAGE)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Deactivate an enrollment (admin)' })
  deactivate(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateEnrollmentStatusDto,
    @Req() req: { user: JwtPayload },
  ) {
    return this.enrollmentService.deactivateEnrollment(id, dto, req.user.sub);
  }

  @Patch(':id/activate')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.ENROLLMENTS_MANAGE)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Activate an enrollment (admin)' })
  activate(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateEnrollmentStatusDto,
    @Req() req: { user: JwtPayload },
  ) {
    return this.enrollmentService.activateEnrollment(id, dto, req.user.sub);
  }

  @Patch(':id/extend-end-date')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.ENROLLMENTS_MANAGE)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Extend an enrollment end date (admin)' })
  extendEndDate(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ExtendEnrollmentEndDateDto,
    @Req() req: { user: JwtPayload },
  ) {
    return this.enrollmentService.extendEndDate(id, dto, req.user.sub);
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
  @ApiQuery({ name: 'deletedBy', required: false, type: Number })
  remove(
    @Param('id', ParseIntPipe) id: number,
    @Query('deletedBy', new ParseIntPipe({ optional: true })) deletedBy?: number,
  ) {
    return this.enrollmentService.remove(id, deletedBy);
  }
}
