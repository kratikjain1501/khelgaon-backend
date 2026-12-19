import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { PublicProfileService } from './public-profile.service';

@ApiTags('public-profiles')
@Controller('public/profiles')
export class PublicProfileController {
  constructor(private readonly publicProfileService: PublicProfileService) {}

  @Get(':publicProfileId')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Public Khelgaon member/student profile (QR on ID card). Non-guessable publicProfileId.',
  })
  getProfile(@Param('publicProfileId') publicProfileId: string) {
    return this.publicProfileService.getByPublicProfileId(publicProfileId);
  }
}