import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, Matches } from 'class-validator';
import { OTP_PURPOSES } from '../../../common/constants/otp.constants';
import type { OtpPurpose } from '../../../common/constants/otp.constants';
import {
  MOBILE_NO_MESSAGE,
  MOBILE_NO_PATTERN,
} from '../../../common/constants/validation.constants';
import { TrimString } from '../../../common/decorators/trim-string.decorator';

export class SendOtpDto {
  @ApiProperty({ example: '8302207268' })
  @TrimString()
  @IsString()
  @Matches(MOBILE_NO_PATTERN, { message: MOBILE_NO_MESSAGE })
  mobileNo: string;

  @ApiProperty({ example: 'login', enum: OTP_PURPOSES })
  @IsIn(OTP_PURPOSES)
  purpose: OtpPurpose;
}
