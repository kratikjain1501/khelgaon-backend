import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, Matches, MinLength } from 'class-validator';
import { OTP_PURPOSES } from '../../../common/constants/otp.constants';
import {
  AADHAR_NO_MESSAGE,
  AADHAR_NO_PATTERN,
} from '../../../common/constants/validation.constants';
import { TrimString } from '../../../common/decorators/trim-string.decorator';

export class LookupUserByAadharDto {
  @ApiProperty({ example: '897610770215' })
  @TrimString()
  @IsString()
  @Matches(AADHAR_NO_PATTERN, { message: AADHAR_NO_MESSAGE })
  aadharNo: string;

  @ApiProperty({ description: 'OTP verification token from enroll/booking flow' })
  @TrimString()
  @IsString()
  @MinLength(20)
  verificationToken: string;

  @ApiProperty({ enum: ['enrollment', 'booking'] })
  @IsIn(['enrollment', 'booking'])
  purpose: 'enrollment' | 'booking';
}