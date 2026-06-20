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
import { CreateSportsSubCategoryDto } from './dto/create-sports-sub-category.dto';
import { UpdateSportsSubCategoryDto } from './dto/update-sports-sub-category.dto';
import { SportsSubCategoryService } from './sports-sub-category.service';

@ApiTags('sports-sub-categories')
@Controller('sports-sub-categories')
export class SportsSubCategoryController {
  constructor(
    private readonly sportsSubCategoryService: SportsSubCategoryService,
  ) {}

  @Post()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.MASTER_DATA_MANAGE)
  @ApiOperation({ summary: 'Create a sports sub-category (Super Admin only)' })
  create(
    @Body() dto: CreateSportsSubCategoryDto,
    @Req() req: { user?: { sub: number } },
  ) {
    return this.sportsSubCategoryService.create({
      ...dto,
      createdBy: dto.createdBy ?? req.user?.sub,
    });
  }

  @Get()
  @ApiOperation({ summary: 'Get all active sports sub-categories' })
  findAll() {
    return this.sportsSubCategoryService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a sports sub-category by id' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.sportsSubCategoryService.findOne(id);
  }

  @Patch(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.MASTER_DATA_MANAGE)
  @ApiOperation({ summary: 'Update a sports sub-category (Super Admin only)' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateSportsSubCategoryDto,
    @Req() req: { user?: { sub: number } },
  ) {
    return this.sportsSubCategoryService.update(id, {
      ...dto,
      modifiedBy: dto.modifiedBy ?? req.user?.sub,
    });
  }

  @Delete(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.MASTER_DATA_MANAGE)
  @ApiOperation({ summary: 'Delete a sports sub-category (Super Admin only)' })
  remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: { user?: { sub: number } },
  ) {
    return this.sportsSubCategoryService.remove(id, req.user?.sub);
  }
}
