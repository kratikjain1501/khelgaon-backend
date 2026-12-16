import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { VerifyIdCardQueryDto } from './dto/verify-id-card-query.dto';
import { IdCardsService } from './id-cards.service';

@ApiTags('public-id-cards')
@Controller('public/id-cards')
export class PublicIdCardsController {
  constructor(private readonly idCardsService: IdCardsService) {}

  @Get('verify/:userId')
  @ApiOperation({
    summary: 'Verify a Khelgaon ID card (opened from QR code link)',
  })
  verify(
    @Param('userId', ParseIntPipe) userId: number,
    @Query() query: VerifyIdCardQueryDto,
  ) {
    return this.idCardsService.verifyPublicCard(userId, query.role);
  }
}