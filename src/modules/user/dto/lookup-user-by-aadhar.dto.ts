import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, Matches, MinLength } from 'class-validator';
import { OTP_PURPOSES } from '../../../common/constants/otp.constants';
import { TrimString } from '../../../common/decorators/trim-string.decorator';

export class LookupUserByAadharDto {
  @ApiProperty({ example: '897610770215' })
  @TrimString()
  @IsString()
  @Matches(/^\d{12}$/, { message: 'aadharNo must be a 12-digit number' })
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