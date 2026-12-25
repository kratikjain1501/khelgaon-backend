import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Min,
  ValidateIf,
} from 'class-validator';
import { TrimString } from '../../../common/decorators/trim-string.decorator';
import {
  AADHAR_NO_MESSAGE,
  AADHAR_NO_PATTERN,
  VALIDATION,
} from '../../../common/constants/validation.constants';

export class CalculateEnrollmentFeesDto {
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

  @ApiPropertyOptional({
    description:
      'Enrollment OTP verification token (required for member discount after mobile verification)',
  })
  @IsOptional()
  @TrimString()
  @IsString()
  verificationToken?: string;

  @ApiPropertyOptional({ description: 'Renewal — waives one-time registration fee' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(VALIDATION.POSITIVE_ID.MIN)
  renewEnrollmentId?: number;

  @ApiPropertyOptional({
    description: 'Required with renewEnrollmentId to validate renewal eligibility',
  })
  @IsOptional()
  @TrimString()
  @IsString()
  @Matches(AADHAR_NO_PATTERN, { message: AADHAR_NO_MESSAGE })
  aadharNo?: string;

  @ApiPropertyOptional({
    example: 12,
    description:
      'User id picked from the member household list; the member discount is quoted only when this is set',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(VALIDATION.POSITIVE_ID.MIN)
  selectedFamilyUserId?: number;

  @ApiPropertyOptional({
    example: 5,
    description:
      'Family member row id from the household list; member discount applies when selected',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(VALIDATION.POSITIVE_ID.MIN)
  selectedFamilyMemberId?: number;

  @ApiPropertyOptional({
    description:
      'Super Admin manual discount preview in rupees (quote only; checkout must send again)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  adminDiscountAmount?: number;
}
