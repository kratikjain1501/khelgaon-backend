import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import {
  EMERGENCY_NO_MESSAGE,
  EMERGENCY_NO_PATTERN,
  MOBILE_NO_MESSAGE,
  MOBILE_NO_PATTERN,
  PINCODE_MESSAGE,
  PINCODE_PATTERN,
  VALIDATION,
} from '../../../common/constants/validation.constants';
import { TrimString } from '../../../common/decorators/trim-string.decorator';

export class UpdateFamilyMemberDto {
  @ApiPropertyOptional()
  @IsOptional()
  @TrimString()
  @IsString()
  @Length(VALIDATION.STUDENT_NAME.MIN, VALIDATION.STUDENT_NAME.MAX)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @TrimString()
  @IsString()
  @MaxLength(VALIDATION.STUDENT_NAME.MAX)
  fatherName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @TrimString()
  @IsString()
  @MaxLength(40)
  relationshipLabel?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @TrimString()
  @IsString()
  @Matches(MOBILE_NO_PATTERN, { message: MOBILE_NO_MESSAGE })
  mobileNo?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @TrimString()
  @IsString()
  @Length(5, 250)
  address?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @TrimString()
  @IsString()
  @Matches(PINCODE_PATTERN, { message: PINCODE_MESSAGE })
  pincode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @TrimString()
  @IsString()
  @MaxLength(10)
  bloodGroup?: string;

  @ApiPropertyOptional({ example: '2010-05-12' })
  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;

  @ApiPropertyOptional()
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
