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
import { CreateFeesDto } from './dto/create-fees.dto';
import { UpdateFeesDto } from './dto/update-fees.dto';
import { FeesService } from './fees.service';

@ApiTags('fees')
@Controller('fees')
export class FeesController {
  constructor(private readonly feesService: FeesService) {}

  @Post()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.MASTER_DATA_MANAGE)
  @ApiOperation({ summary: 'Create a fee (Super Admin only)' })
  create(@Body() dto: CreateFeesDto, @Req() req: { user?: { sub: number } }) {
    return this.feesService.create({
      ...dto,
      createdBy: dto.createdBy ?? req.user?.sub,
    });
  }

  @Get()
  @ApiOperation({ summary: 'Get all active fees' })
  findAll() {
    return this.feesService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a fee by id' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.feesService.findOne(id);
  }

  @Patch(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.MASTER_DATA_MANAGE)
  @ApiOperation({ summary: 'Update a fee (Super Admin only)' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateFeesDto,
    @Req() req: { user?: { sub: number } },
  ) {
    return this.feesService.update(id, {
      ...dto,
      modifiedBy: dto.modifiedBy ?? req.user?.sub,
    });
  }

  @Delete(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.MASTER_DATA_MANAGE)
  @ApiOperation({ summary: 'Delete a fee (Super Admin only)' })
  remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: { user?: { sub: number } },
  ) {
    return this.feesService.remove(id, req.user?.sub);
  }
}
