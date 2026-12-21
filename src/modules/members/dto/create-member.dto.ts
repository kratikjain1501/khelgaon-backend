import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import {
  AADHAR_NO_MESSAGE,
  AADHAR_NO_PATTERN,
  EMERGENCY_NO_MESSAGE,
  EMERGENCY_NO_PATTERN,
  MOBILE_NO_MESSAGE,
  MOBILE_NO_PATTERN,
  PINCODE_MESSAGE,
  PINCODE_PATTERN,
  VALIDATION,
} from '../../../common/constants/validation.constants';
import { TrimString } from '../../../common/decorators/trim-string.decorator';

export class CreateMemberDto {
  @ApiProperty({ example: '123456789012' })
  @TrimString()
  @IsString()
  @Matches(AADHAR_NO_PATTERN, { message: AADHAR_NO_MESSAGE })
  aadharNo: string;

  @ApiProperty({ example: '9876543210' })
  @TrimString()
  @IsString()
  @Matches(MOBILE_NO_PATTERN, { message: MOBILE_NO_MESSAGE })
  mobileNo: string;

  @ApiProperty({ example: 'Rajesh Sharma' })
  @TrimString()
  @IsString()
  @IsNotEmpty()
  @Length(VALIDATION.STUDENT_NAME.MIN, VALIDATION.STUDENT_NAME.MAX)
  name: string;

  @ApiPropertyOptional({ example: 'Late Shri Sharma' })
  @IsOptional()
  @TrimString()
  @IsString()
  @MaxLength(VALIDATION.STUDENT_NAME.MAX)
  fatherName?: string;

  @ApiProperty({ example: 'Full postal address' })
  @TrimString()
  @IsString()
  @IsNotEmpty()
  @Length(5, 250)
  address: string;

  @ApiPropertyOptional({ example: '313001' })
  @IsOptional()
  @TrimString()
  @IsString()
  @Matches(PINCODE_PATTERN, { message: PINCODE_MESSAGE })
  pincode?: string;

  @ApiPropertyOptional({ example: '9876543210' })
  @IsOptional()
  @TrimString()
  @IsString()
  @Matches(EMERGENCY_NO_PATTERN, { message: EMERGENCY_NO_MESSAGE })
  emergencyNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @TrimString()
  @IsUrl({ require_protocol: true })
  photoUrl?: string;
}
