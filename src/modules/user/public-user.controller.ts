import { Body, Controller, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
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
  @ApiOperation({
    summary:
      'Look up user profile by Aadhar for form prefill (requires verified OTP token)',
  })
  async lookupByAadhar(@Body() dto: LookupUserByAadharDto) {
    const verification = await this.otpService.assertActiveVerificationToken(
      dto.verificationToken,
      dto.purpose,
    );

    return this.userService.lookupByAadharForVerifiedSession(
      dto.aadharNo,
      verification.mobileNo,
    );
  }
}