import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  Equals,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  Min,
  ValidateIf,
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

export class PublicCreateEnrollmentDto {
  @ApiProperty()
  @TrimString()
  @IsString()
  @IsNotEmpty()
  verificationToken: string;

  @ApiProperty({ example: '897610770215' })
  @TrimString()
  @IsString()
  @Matches(AADHAR_NO_PATTERN, { message: AADHAR_NO_MESSAGE })
  aadharNo: string;

  @ApiProperty({ example: '8302207268' })
  @TrimString()
  @IsString()
  @Matches(MOBILE_NO_PATTERN, { message: MOBILE_NO_MESSAGE })
  mobileNo: string;

  @ApiProperty({ example: 'Rahul Sharma' })
  @TrimString()
  @IsString()
  @IsNotEmpty()
  @Length(VALIDATION.STUDENT_NAME.MIN, VALIDATION.STUDENT_NAME.MAX)
  name: string;

  @ApiProperty({ example: 'Om Prakash Ranka' })
  @TrimString()
  @IsString()
  @IsNotEmpty()
  @Length(2, 80)
  fatherName: string;

  @ApiPropertyOptional({
    deprecated: true,
    description: 'Legacy clients — use address',
  })
  @IsOptional()
  @TrimString()
  correspondenceAddress?: string;

  @ApiPropertyOptional({
    deprecated: true,
    description: 'Legacy clients — use address',
  })
  @IsOptional()
  @TrimString()
  permanentAddress?: string;

  @ApiProperty({ example: '12 MG Road, Jaipur, Rajasthan' })
  @Transform(({ obj, value }) => {
    const direct = typeof value === 'string' ? value.trim() : '';
    if (direct.length >= 5) {
      return direct;
    }

    const record = obj as Record<string, unknown>;
    const corr =
      typeof record.correspondenceAddress === 'string'
        ? record.correspondenceAddress.trim()
        : '';
    const perm =
      typeof record.permanentAddress === 'string'
        ? record.permanentAddress.trim()
        : '';

    return corr || perm || direct;
  })
  @TrimString()
  @IsString()
  @IsNotEmpty()
  @Length(5, 250)
  address: string;

  @ApiProperty({ example: 'O+' })
  @TrimString()
  @IsString()
  @IsNotEmpty()
  @Length(1, 10)
  bloodGroup: string;

  @ApiProperty({ example: '302001' })
  @TrimString()
  @IsString()
  @Matches(PINCODE_PATTERN, { message: PINCODE_MESSAGE })
  pincode: string;

  @ApiProperty({ example: '2010-05-15' })
  @IsDateString()
  dateOfBirth: string;

  @ApiProperty({ example: '9876543210' })
  @TrimString()
  @IsString()
  @Matches(EMERGENCY_NO_PATTERN, { message: EMERGENCY_NO_MESSAGE })
  emergencyNumber: string;

  @ApiProperty({ example: 1, minimum: VALIDATION.POSITIVE_ID.MIN })
  @Type(() => Number)
  @IsInt()
  @Min(VALIDATION.POSITIVE_ID.MIN)
  sportsId: number;

  @ApiProperty({ example: 1, minimum: VALIDATION.POSITIVE_ID.MIN })
  @Type(() => Number)
  @IsInt()
  @Min(VALIDATION.POSITIVE_ID.MIN)
  periodId: number;

  @ApiPropertyOptional({ example: 1, nullable: true })
  @IsOptional()
  @ValidateIf((_object, value) => value !== null && value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(VALIDATION.POSITIVE_ID.MIN)
  categoryId?: number | null;

  @ApiProperty({ example: 1, minimum: VALIDATION.POSITIVE_ID.MIN })
  @Type(() => Number)
  @IsInt()
  @Min(VALIDATION.POSITIVE_ID.MIN)
  slotId: number;

  @ApiPropertyOptional({
    description:
      'When set, extends this enrollment after payment (renewal / period change)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(VALIDATION.POSITIVE_ID.MIN)
  renewEnrollmentId?: number;

  @ApiPropertyOptional({
    example: 500,
    description: 'Super Admin manual discount in rupees (subtracted from total fees)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  adminDiscountAmount?: number;

  @ApiPropertyOptional({
    example: 12,
    description:
      'User id picked from the member household list (the member or a linked family member). The member discount applies only when this is set and matches aadharNo.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(VALIDATION.POSITIVE_ID.MIN)
  selectedFamilyUserId?: number;

  @ApiPropertyOptional({
    example: 5,
    description:
      'Family member row id from the member household list (50% discount when selected)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(VALIDATION.POSITIVE_ID.MIN)
  selectedFamilyMemberId?: number;

  @ApiPropertyOptional({
    description:
      'Cloudinary URL from POST /media/upload/student-profile (required for first-time enrollment)',
  })
  @IsOptional()
  @TrimString()
  @IsString()
  @MaxLength(2048)
  photoUrl?: string;

  @ApiProperty({
    description: 'User must accept Khelgaon terms and conditions',
    example: true,
  })
  @Equals(true, {
    message: 'You must accept the terms and conditions',
  })
  acceptedTerms: boolean;
}
