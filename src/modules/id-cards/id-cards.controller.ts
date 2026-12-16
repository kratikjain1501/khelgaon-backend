import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '../../common/constants/permissions.constants';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import type { JwtPayload } from '../../common/types/jwt-payload.type';
import { IdCardsService } from './id-cards.service';

@ApiTags('id-cards')
@ApiBearerAuth()
@Controller('id-cards')
export class IdCardsController {
  constructor(private readonly idCardsService: IdCardsService) {}

  @Get('me')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.ENROLLMENTS_READ_OWN)
  @ApiOperation({
    summary:
      'List printable ID cards for the logged-in mobile (member / student / family)',
  })
  getMyCards(@Req() req: { user: JwtPayload }) {
    return this.idCardsService.getMyCards(req.user);
  }
}