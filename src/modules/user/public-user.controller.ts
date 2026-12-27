import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { OptionalJwtAuthGuard } from '../../common/guards/optional-jwt-auth.guard';
import type { JwtPayload } from '../../common/types/jwt-payload.type';
import { LookupUserByAadharDto } from './dto/lookup-user-by-aadhar.dto';
import { UserService } from './user.service';
import { OtpService } from '../otp/otp.service';

@ApiTags('public-users')
@Controller('public/users')
export class PublicUserController {
  constructor(
    private readonly userService: UserService,
    private readonly otpService: OtpService,
  ) {}

  @Post('lookup-by-aadhar')
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({
    summary:
      'Look up user profile by Aadhar for form prefill (requires verified OTP token)',
  })
  async lookupByAadhar(
    @Body() dto: LookupUserByAadharDto,
    @Req() req: { user?: JwtPayload },
  ) {
    const verification = await this.otpService.assertActiveVerificationToken(
      dto.verificationToken,
      dto.purpose,
    );

    return this.userService.lookupByAadharForVerifiedSession(
      dto.aadharNo,
      verification.mobileNo,
      req.user,
    );
  }
}