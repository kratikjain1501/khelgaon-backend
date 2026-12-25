import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, Length, Matches } from 'class-validator';
import { OTP_PURPOSES } from '../../../common/constants/otp.constants';
import type { OtpPurpose } from '../../../common/constants/otp.constants';
import {
  MOBILE_NO_MESSAGE,
  MOBILE_NO_PATTERN,
} from '../../../common/constants/validation.constants';
import { TrimString } from '../../../common/decorators/trim-string.decorator';

export class VerifyOtpDto {
  @ApiProperty({ example: '8302207268' })
  @TrimString()
  @IsString()
  @Matches(MOBILE_NO_PATTERN, { message: MOBILE_NO_MESSAGE })
  mobileNo: string;

  @ApiProperty({ example: '1234', description: 'OTP (4 digits; UAT fixed code)' })
  @TrimString()
  @IsString()
  @Length(4, 4)
  @Matches(/^\d{4}$/, { message: 'otp must be 4 digits' })
  otp: string;

  @ApiProperty({ example: 'login', enum: OTP_PURPOSES })
  @IsIn(OTP_PURPOSES)
  purpose: OtpPurpose;
}
