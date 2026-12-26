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
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '../../common/constants/permissions.constants';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { SuperAdminGuard } from '../../common/guards/super-admin.guard';
import type { JwtPayload } from '../../common/types/jwt-payload.type';
import { CreateUserDto } from './dto/create-user.dto';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { XLSX_MIME_TYPE } from '../../common/utils/spreadsheet-export.util';
import { UserService } from './user.service';

@ApiTags('users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequirePermissions(PERMISSIONS.USERS_MANAGE)
@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Post()
  @ApiOperation({ summary: 'Create a user' })
  create(@Body() dto: CreateUserDto, @Req() req: { user: JwtPayload }) {
    return this.userService.create(dto, req.user.sub);
  }

  @Get()
  @ApiOperation({ summary: 'List users with filters and pagination' })
  findAll(@Query() query: ListUsersQueryDto) {
    return this.userService.findAllAdmin(query);
  }

  @Get('export')
  @UseGuards(SuperAdminGuard)
  @ApiOperation({ summary: 'Export users as Excel (Super Admin)' })
  async exportXlsx(@Query() query: ListUsersQueryDto, @Res() res: Response) {
    const body = await this.userService.exportAdminXlsx(query);
    const date = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', XLSX_MIME_TYPE);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="users-${date}.xlsx"`,
    );
    res.send(body);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a user by id' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.userService.findOne(id);
  }

  @Patch(':id/activate')
  @ApiOperation({ summary: 'Activate a user' })
  activate(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: { user: JwtPayload },
  ) {
    return this.userService.activate(id, req.user.sub);
  }

  @Patch(':id/deactivate')
  @ApiOperation({ summary: 'Deactivate a user' })
  deactivate(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: { user: JwtPayload },
  ) {
    return this.userService.deactivate(id, req.user.sub);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a user' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserDto,
    @Req() req: { user: JwtPayload },
  ) {
    return this.userService.update(id, dto, req.user.sub);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Soft delete a user' })
  remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: { user: JwtPayload },
  ) {
    return this.userService.remove(id, req.user.sub);
  }
}
