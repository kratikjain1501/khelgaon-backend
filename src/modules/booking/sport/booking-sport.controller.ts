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
import { CreateBookingSportDto } from './dto/create-booking-sport.dto';
import { UpdateBookingSportDto } from './dto/update-booking-sport.dto';
import { BookingSportService } from './booking-sport.service';

@ApiTags('booking-sports')
@Controller('booking-sports')
export class BookingSportController {
  constructor(private readonly bookingSportService: BookingSportService) {}

  @Post()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.MASTER_DATA_MANAGE)
  @ApiOperation({ summary: 'Create a booking sport (Super Admin only)' })
  create(
    @Body() dto: CreateBookingSportDto,
    @Req() req: { user?: { sub: number } },
  ) {
    return this.bookingSportService.create({
      ...dto,
      createdBy: dto.createdBy ?? req.user?.sub,
    });
  }

  @Get()
  @ApiOperation({ summary: 'Get all active booking sports' })
  findAll() {
    return this.bookingSportService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a booking sport by id' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.bookingSportService.findOne(id);
  }

  @Patch(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.MASTER_DATA_MANAGE)
  @ApiOperation({ summary: 'Update a booking sport (Super Admin only)' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateBookingSportDto,
    @Req() req: { user?: { sub: number } },
  ) {
    return this.bookingSportService.update(id, {
      ...dto,
      modifiedBy: dto.modifiedBy ?? req.user?.sub,
    });
  }

  @Delete(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.MASTER_DATA_MANAGE)
  @ApiOperation({ summary: 'Delete a booking sport (Super Admin only)' })
  remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: { user?: { sub: number } },
  ) {
    return this.bookingSportService.remove(id, req.user?.sub);
  }
}
