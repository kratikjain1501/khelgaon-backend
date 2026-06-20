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

  @ApiProperty({ example: '123456' })
  @TrimString()
  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/, { message: 'otp must be a 6-digit number' })
  otp: string;

  @ApiProperty({ example: 'login', enum: OTP_PURPOSES })
  @IsIn(OTP_PURPOSES)
  purpose: OtpPurpose;
}
