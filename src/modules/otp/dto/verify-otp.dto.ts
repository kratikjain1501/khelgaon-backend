import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, Length, Matches } from 'class-validator';
import { OTP_PURPOSES } from '../../../common/constants/otp.constants';
import type { OtpPurpose } from '../../../common/constants/otp.constants';
import { TrimString } from '../../../common/decorators/trim-string.decorator';

export class VerifyOtpDto {
  @ApiProperty({ example: '8302207268' })
  @TrimString()
  @IsString()
  @Matches(/^\d{10}$/, { message: 'mobileNo must be a 10-digit number' })
  mobileNo: string;

  @ApiProperty({ example: '7320', description: 'OTP digits from SMS (4–8)' })
  @TrimString()
  @IsString()
  @Length(4, 8)
  @Matches(/^\d{4,8}$/, { message: 'otp must be 4 to 8 digits' })
  otp: string;

  @ApiProperty({ example: 'login', enum: OTP_PURPOSES })
  @IsIn(OTP_PURPOSES)
  purpose: OtpPurpose;
}
