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
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '../../common/constants/permissions.constants';
import { RequireAnyPermissions } from '../../common/decorators/require-any-permissions.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { CreateSiteContentDto } from './dto/create-site-content.dto';
import { ListSiteContentQueryDto } from './dto/list-site-content-query.dto';
import { UpdateSiteContentDto } from './dto/update-site-content.dto';
import { SiteContentService } from './site-content.service';

@ApiTags('site-content')
@Controller('site-content')
export class SiteContentController {
  constructor(private readonly siteContentService: SiteContentService) {}

  @Get()
  @ApiOperation({
    summary: 'Get achievements or gallery activities shown on the website',
  })
  findPublished(@Query() query: ListSiteContentQueryDto) {
    return this.siteContentService.findPublished(query.type, query.sportsId);
  }

  @Get('manage')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequireAnyPermissions(
    PERMISSIONS.MASTER_DATA_MANAGE,
    PERMISSIONS.ENROLLMENTS_MANAGE,
  )
  @ApiOperation({
    summary: 'Get all achievements or gallery activities, including hidden',
  })
  findAllForAdmin(@Query() query: ListSiteContentQueryDto) {
    return this.siteContentService.findAllForAdmin(query.type);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one published achievement or gallery activity' })
  findPublishedOne(
    @Param('id', ParseIntPipe) id: number,
    @Query() query: ListSiteContentQueryDto,
  ) {
    return this.siteContentService.findPublishedById(id, query.type);
  }

  @Post()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequireAnyPermissions(
    PERMISSIONS.MASTER_DATA_MANAGE,
    PERMISSIONS.ENROLLMENTS_MANAGE,
  )
  @ApiOperation({ summary: 'Add an achievement or gallery activity' })
  create(
    @Body() dto: CreateSiteContentDto,
    @Req() req: { user?: { sub: number } },
  ) {
    return this.siteContentService.create({
      ...dto,
      createdBy: dto.createdBy ?? req.user?.sub,
    });
  }

  @Patch(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequireAnyPermissions(
    PERMISSIONS.MASTER_DATA_MANAGE,
    PERMISSIONS.ENROLLMENTS_MANAGE,
  )
  @ApiOperation({ summary: 'Update an achievement or gallery activity' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateSiteContentDto,
    @Req() req: { user?: { sub: number } },
  ) {
    return this.siteContentService.update(id, {
      ...dto,
      modifiedBy: dto.modifiedBy ?? req.user?.sub,
    });
  }

  @Delete(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequireAnyPermissions(
    PERMISSIONS.MASTER_DATA_MANAGE,
    PERMISSIONS.ENROLLMENTS_MANAGE,
  )
  @ApiOperation({ summary: 'Delete an achievement or gallery activity' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.siteContentService.remove(id);
  }
}
