import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, Matches } from 'class-validator';
import { OTP_PURPOSES } from '../../../common/constants/otp.constants';
import type { OtpPurpose } from '../../../common/constants/otp.constants';
import { TrimString } from '../../../common/decorators/trim-string.decorator';

export class SendOtpDto {
  @ApiProperty({ example: '8302207268' })
  @TrimString()
  @IsString()
  @Matches(/^\d{10}$/, { message: 'mobileNo must be a 10-digit number' })
  mobileNo: string;

  @ApiProperty({ example: 'login', enum: OTP_PURPOSES })
  @IsIn(OTP_PURPOSES)
  purpose: OtpPurpose;
}
