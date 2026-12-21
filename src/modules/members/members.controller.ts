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
import { RequireAnyPermissions } from '../../common/decorators/require-any-permissions.decorator';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import type { JwtPayload } from '../../common/types/jwt-payload.type';
import { CreateFamilyMemberDto } from './dto/create-family-member.dto';
import { CreateMemberDto } from './dto/create-member.dto';
import { UpdateFamilyMemberDto } from './dto/update-family-member.dto';
import { MembersService } from './members.service';

@ApiTags('members')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('members')
export class MembersController {
  constructor(private readonly membersService: MembersService) {}

  @Get()
  @RequireAnyPermissions(
    PERMISSIONS.USERS_MANAGE,
    PERMISSIONS.ENROLLMENTS_MANAGE,
  )
  @ApiOperation({ summary: 'List member accounts (admin)' })
  listMembers() {
    return this.membersService.listMembers();
  }

  @Post()
  @RequireAnyPermissions(
    PERMISSIONS.USERS_MANAGE,
    PERMISSIONS.ENROLLMENTS_MANAGE,
  )
  @ApiOperation({ summary: 'Create a member account (admin)' })
  createMember(@Body() dto: CreateMemberDto, @Req() req: { user: JwtPayload }) {
    return this.membersService.createMember(dto, req.user.sub);
  }

  @Get('me/family')
  @RequirePermissions(PERMISSIONS.ENROLLMENTS_READ_OWN)
  @ApiOperation({ summary: 'Family members linked to the logged-in member' })
  myFamily(@Req() req: { user: JwtPayload }) {
    return this.membersService.listMyFamily(req.user);
  }

  @Post('me/family')
  @RequirePermissions(PERMISSIONS.ENROLLMENTS_READ_OWN)
  @ApiOperation({
    summary: 'Add a family student under your household member account',
  })
  createMyFamily(
    @Body() dto: CreateFamilyMemberDto,
    @Req() req: { user: JwtPayload },
  ) {
    return this.membersService.createMyFamilyMember(dto, req.user);
  }

  @Get(':memberUserId/family')
  @RequireAnyPermissions(
    PERMISSIONS.USERS_MANAGE,
    PERMISSIONS.ENROLLMENTS_MANAGE,
    PERMISSIONS.ENROLLMENTS_READ_OWN,
  )
  @ApiOperation({ summary: 'List family for a member (admin or own account)' })
  listFamily(
    @Param('memberUserId', ParseIntPipe) memberUserId: number,
    @Req() req: { user: JwtPayload },
  ) {
    return this.membersService.listFamilyMembers(memberUserId, req.user);
  }

  @Post(':memberUserId/family')
  @RequireAnyPermissions(
    PERMISSIONS.USERS_MANAGE,
    PERMISSIONS.ENROLLMENTS_MANAGE,
    PERMISSIONS.ENROLLMENTS_READ_OWN,
  )
  @ApiOperation({ summary: 'Add a family member under a member' })
  createFamily(
    @Param('memberUserId', ParseIntPipe) memberUserId: number,
    @Body() dto: CreateFamilyMemberDto,
    @Req() req: { user: JwtPayload },
  ) {
    return this.membersService.createFamilyMember(
      memberUserId,
      dto,
      req.user,
    );
  }

  @Patch('family/:linkId')
  @RequireAnyPermissions(
    PERMISSIONS.USERS_MANAGE,
    PERMISSIONS.ENROLLMENTS_MANAGE,
    PERMISSIONS.ENROLLMENTS_READ_OWN,
  )
  updateFamily(
    @Param('linkId', ParseIntPipe) linkId: number,
    @Body() dto: UpdateFamilyMemberDto,
    @Req() req: { user: JwtPayload },
  ) {
    return this.membersService.updateFamilyMember(linkId, dto, req.user);
  }

  @Delete('family/:linkId')
  @RequireAnyPermissions(
    PERMISSIONS.USERS_MANAGE,
    PERMISSIONS.ENROLLMENTS_MANAGE,
    PERMISSIONS.ENROLLMENTS_READ_OWN,
  )
  removeFamily(
    @Param('linkId', ParseIntPipe) linkId: number,
    @Req() req: { user: JwtPayload },
  ) {
    return this.membersService.removeFamilyMember(linkId, req.user);
  }
}