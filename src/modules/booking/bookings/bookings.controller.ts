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
import { PERMISSIONS } from '../../../common/constants/permissions.constants';
import { RequirePermissions } from '../../../common/decorators/require-permissions.decorator';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../../../common/guards/optional-jwt-auth.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import type { JwtPayload } from '../../../common/types/jwt-payload.type';
import { CalculateBookingFeesDto } from './dto/calculate-booking-fees.dto';
import { CheckSlotAvailabilityDto } from './dto/check-slot-availability.dto';
import { HouseholdBookingOptionsDto } from './dto/household-booking-options.dto';
import { InitiateBookingVerificationDto } from './dto/initiate-booking-verification.dto';
import { ListBookingsQueryDto } from './dto/list-bookings-query.dto';
import { CompleteBookingAfterPaymentDto } from './dto/complete-booking-after-payment.dto';
import { PublicCreateBookingDto } from './dto/public-create-booking.dto';
import { ApproveBookingDto } from './dto/approve-booking.dto';
import { RejectBookingDto } from './dto/reject-booking.dto';
import { RescheduleBookingDto } from './dto/reschedule-booking.dto';
import { UpdateBookingDto } from './dto/update-booking.dto';
import { UpdateBookingFeeDto } from './dto/update-booking-fee.dto';
import { CancelMyBookingDto } from './dto/cancel-my-booking.dto';
import { BookingsService } from './bookings.service';

@ApiTags('bookings')
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post('calculate-fees')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: 'Calculate registration and booking fees' })
  calculateFees(
    @Body() dto: CalculateBookingFeesDto,
    @Req() req: { user?: JwtPayload },
  ) {
    return this.bookingsService.calculateFees(dto, req.user);
  }

  @Post('initiate-verification')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({
    summary: 'Check registration status and send OTP for public bookings',
  })
  initiateVerification(
    @Body() dto: InitiateBookingVerificationDto,
    @Req() req: { user?: JwtPayload },
  ) {
    return this.bookingsService.initiateBookingVerification(dto, req.user);
  }

  @Post('household-options')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({
    summary:
      'List linked accounts on the verified mobile for booking prefill',
  })
  householdOptions(@Body() dto: HouseholdBookingOptionsDto) {
    return this.bookingsService.getHouseholdBookingOptions(dto);
  }

  @Post('public')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({
    summary:
      'Submit a slot booking request for admin approval (payment after approval)',
  })
  createPublic(
    @Body() dto: PublicCreateBookingDto,
    @Req() req: { user?: JwtPayload },
  ) {
    return this.bookingsService.createPublicBooking(dto, req.user);
  }

  @Post(':id/pay')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.ENROLLMENTS_READ_OWN)
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'Pay for an admin-approved booking (HDFC). Request must be approved first.',
  })
  payApprovedBooking(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: { user: JwtPayload },
  ) {
    return this.bookingsService.initiateApprovedBookingPayment(
      id,
      req.user,
    );
  }

  @Post('public/checkout')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({
    summary:
      '[Deprecated] Pre-approval checkout — use POST /bookings/public request flow',
  })
  checkoutPublic(
    @Body() dto: PublicCreateBookingDto,
    @Req() req: { user?: JwtPayload },
  ) {
    return this.bookingsService.initiatePublicBookingPayment(dto, req.user);
  }

  @Post('public/complete')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({
    summary: 'Finalize booking after successful HDFC payment',
  })
  completePublicAfterPayment(
    @Body() dto: CompleteBookingAfterPaymentDto,
    @Req() req: { user?: JwtPayload },
  ) {
    return this.bookingsService.completePublicBookingAfterPayment(
      dto,
      req.user,
    );
  }

  @Post('check-slot-availability')
  @ApiOperation({
    summary: 'Check whether a booking slot is available on a given date',
  })
  checkSlotAvailability(@Body() dto: CheckSlotAvailabilityDto) {
    return this.bookingsService.checkSlotAvailability(dto);
  }

  @Get('my')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.ENROLLMENTS_READ_OWN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Get bookings linked to the logged-in mobile number',
  })
  findMyBookings(@Req() req: { user: JwtPayload }) {
    return this.bookingsService.findByMobileNo(req.user.mobileNo!);
  }

  @Patch('my/:bookingId/cancel')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.ENROLLMENTS_READ_OWN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Cancel your slot booking request (any stage except already rejected)',
  })
  cancelMyBooking(
    @Param('bookingId', ParseIntPipe) bookingId: number,
    @Body() dto: CancelMyBookingDto,
    @Req() req: { user: JwtPayload },
  ) {
    return this.bookingsService.cancelByUser(
      bookingId,
      req.user.mobileNo!,
      dto,
    );
  }

  @Get()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.ENROLLMENTS_MANAGE)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List bookings with filters (admin)' })
  findAll(@Query() query: ListBookingsQueryDto) {
    return this.bookingsService.findAllAdmin(query);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.ENROLLMENTS_MANAGE)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get a booking by id (admin)' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.bookingsService.getAdminBookingById(id);
  }

  @Patch(':id/approve')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.ENROLLMENTS_MANAGE)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Approve a booking sent for approval (admin)' })
  approve(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ApproveBookingDto,
    @Req() req: { user: JwtPayload },
  ) {
    return this.bookingsService.approve(id, dto, req.user.sub);
  }

  @Patch(':id/reject')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.ENROLLMENTS_MANAGE)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Reject a booking sent for approval (admin)' })
  reject(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RejectBookingDto,
    @Req() req: { user: JwtPayload },
  ) {
    return this.bookingsService.reject(id, dto, req.user.sub);
  }

  @Patch(':id/reschedule')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.ENROLLMENTS_MANAGE)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Reschedule an approved booking to a free slot (admin)',
  })
  reschedule(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RescheduleBookingDto,
    @Req() req: { user: JwtPayload },
  ) {
    return this.bookingsService.reschedule(id, dto, req.user.sub);
  }

  @Patch(':id/fee')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.ENROLLMENTS_MANAGE)
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'Update booking fee before approval (admin; not allowed after payment)',
  })
  updateFee(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateBookingFeeDto,
    @Req() req: { user: JwtPayload },
  ) {
    return this.bookingsService.updateFee(id, dto, req.user.sub);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.ENROLLMENTS_MANAGE)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update a booking (admin)' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateBookingDto,
    @Req() req: { user: JwtPayload },
  ) {
    return this.bookingsService.update(id, {
      ...dto,
      modifiedBy: dto.modifiedBy ?? req.user.sub,
    });
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.ENROLLMENTS_MANAGE)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Disabled — admins cannot cancel bookings (use reject before approval)',
  })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.bookingsService.remove(id);
  }
}
