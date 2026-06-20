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
import { PERMISSIONS } from '../../common/constants/permissions.constants';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { CreateFeePeriodDto } from './dto/create-fee-period.dto';
import { UpdateFeePeriodDto } from './dto/update-fee-period.dto';
import { FeePeriodService } from './fee-period.service';

@ApiTags('fee-periods')
@Controller('fee-periods')
export class FeePeriodController {
  constructor(private readonly feePeriodService: FeePeriodService) {}

  @Post()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.MASTER_DATA_MANAGE)
  @ApiOperation({ summary: 'Create a fee period (Super Admin only)' })
  create(
    @Body() dto: CreateFeePeriodDto,
    @Req() req: { user?: { sub: number } },
  ) {
    return this.feePeriodService.create({
      ...dto,
      createdBy: dto.createdBy ?? req.user?.sub,
    });
  }

  @Get()
  @ApiOperation({ summary: 'Get all active fee periods' })
  findAll() {
    return this.feePeriodService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a fee period by id' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.feePeriodService.findOne(id);
  }

  @Patch(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.MASTER_DATA_MANAGE)
  @ApiOperation({ summary: 'Update a fee period (Super Admin only)' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateFeePeriodDto,
    @Req() req: { user?: { sub: number } },
  ) {
    return this.feePeriodService.update(id, {
      ...dto,
      modifiedBy: dto.modifiedBy ?? req.user?.sub,
    });
  }

  @Delete(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.MASTER_DATA_MANAGE)
  @ApiOperation({ summary: 'Delete a fee period (Super Admin only)' })
  remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: { user?: { sub: number } },
  ) {
    return this.feePeriodService.remove(id, req.user?.sub);
  }
}
