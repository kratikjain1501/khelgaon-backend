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
import { CreateBookingSportSubCategoryDto } from './dto/create-booking-sport-sub-category.dto';
import { UpdateBookingSportSubCategoryDto } from './dto/update-booking-sport-sub-category.dto';
import { BookingSportSubCategoryService } from './booking-sport-sub-category.service';

@ApiTags('booking-sports-sub-categories')
@Controller('booking-sports-sub-categories')
export class BookingSportSubCategoryController {
  constructor(
    private readonly bookingSportSubCategoryService: BookingSportSubCategoryService,
  ) {}

  @Post()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.MASTER_DATA_MANAGE)
  @ApiOperation({
    summary: 'Create a booking sport sub-category (Super Admin only)',
  })
  create(
    @Body() dto: CreateBookingSportSubCategoryDto,
    @Req() req: { user?: { sub: number } },
  ) {
    return this.bookingSportSubCategoryService.create({
      ...dto,
      createdBy: dto.createdBy ?? req.user?.sub,
    });
  }

  @Get()
  @ApiOperation({ summary: 'Get all active booking sport sub-categories' })
  findAll() {
    return this.bookingSportSubCategoryService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a booking sport sub-category by id' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.bookingSportSubCategoryService.findOne(id);
  }

  @Patch(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.MASTER_DATA_MANAGE)
  @ApiOperation({
    summary: 'Update a booking sport sub-category (Super Admin only)',
  })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateBookingSportSubCategoryDto,
    @Req() req: { user?: { sub: number } },
  ) {
    return this.bookingSportSubCategoryService.update(id, {
      ...dto,
      modifiedBy: dto.modifiedBy ?? req.user?.sub,
    });
  }

  @Delete(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.MASTER_DATA_MANAGE)
  @ApiOperation({
    summary: 'Delete a booking sport sub-category (Super Admin only)',
  })
  remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: { user?: { sub: number } },
  ) {
    return this.bookingSportSubCategoryService.remove(id, req.user?.sub);
  }
}
