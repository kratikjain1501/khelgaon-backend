import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '../../../common/constants/permissions.constants';
import { RequirePermissions } from '../../../common/decorators/require-permissions.decorator';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { CreateBookingFeesDto } from './dto/create-booking-fees.dto';
import { UpdateBookingFeesDto } from './dto/update-booking-fees.dto';
import { BookingFeesService } from './booking-fees.service';

@ApiTags('booking-fees')
@Controller('booking-fees')
export class BookingFeesController {
  constructor(private readonly bookingFeesService: BookingFeesService) {}

  @Post()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.MASTER_DATA_MANAGE)
  @ApiOperation({ summary: 'Create a booking fee (Super Admin only)' })
  create(
    @Body() dto: CreateBookingFeesDto,
    @Req() req: { user?: { sub: number } },
  ) {
    return this.bookingFeesService.create({
      ...dto,
      createdBy: dto.createdBy ?? req.user?.sub,
    });
  }

  @Get()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.MASTER_DATA_MANAGE)
  @ApiOperation({ summary: 'Get all active booking fees (Super Admin only)' })
  findAll() {
    return this.bookingFeesService.findAll();
  }

  @Get(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.MASTER_DATA_MANAGE)
  @ApiOperation({ summary: 'Get a booking fee by id (Super Admin only)' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.bookingFeesService.findOne(id);
  }

  @Patch(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.MASTER_DATA_MANAGE)
  @ApiOperation({ summary: 'Update a booking fee (Super Admin only)' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateBookingFeesDto,
    @Req() req: { user?: { sub: number } },
  ) {
    return this.bookingFeesService.update(id, {
      ...dto,
      modifiedBy: dto.modifiedBy ?? req.user?.sub,
    });
  }

  @Delete(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.MASTER_DATA_MANAGE)
  @ApiOperation({ summary: 'Delete a booking fee (Super Admin only)' })
  remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: { user?: { sub: number } },
  ) {
    return this.bookingFeesService.remove(id, req.user?.sub);
  }
}
