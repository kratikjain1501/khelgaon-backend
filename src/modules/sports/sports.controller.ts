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
import { CreateSportsDto } from './dto/create-sports.dto';
import { UpdateSportsDto } from './dto/update-sports.dto';
import { SportsService } from './sports.service';

@ApiTags('sports')
@Controller('sports')
export class SportsController {
  constructor(private readonly sportsService: SportsService) {}

  @Post()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.MASTER_DATA_MANAGE)
  @ApiOperation({ summary: 'Create a sport (Super Admin only)' })
  create(@Body() dto: CreateSportsDto, @Req() req: { user?: { sub: number } }) {
    return this.sportsService.create({
      ...dto,
      createdBy: dto.createdBy ?? req.user?.sub,
    });
  }

  @Get()
  @ApiOperation({ summary: 'Get all active sports' })
  findAll() {
    return this.sportsService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a sport by id' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.sportsService.findOne(id);
  }

  @Patch(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.MASTER_DATA_MANAGE)
  @ApiOperation({ summary: 'Update a sport (Super Admin only)' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateSportsDto,
    @Req() req: { user?: { sub: number } },
  ) {
    return this.sportsService.update(id, {
      ...dto,
      modifiedBy: dto.modifiedBy ?? req.user?.sub,
    });
  }

  @Delete(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.MASTER_DATA_MANAGE)
  @ApiOperation({ summary: 'Delete a sport (Super Admin only)' })
  remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: { user?: { sub: number } },
  ) {
    return this.sportsService.remove(id, req.user?.sub);
  }
}
