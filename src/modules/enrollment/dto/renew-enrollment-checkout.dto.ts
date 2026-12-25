import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsNumber, IsOptional, Min, ValidateIf } from 'class-validator';
import { VALIDATION } from '../../../common/constants/validation.constants';

export class RenewEnrollmentCheckoutDto {
  @ApiProperty({ minimum: VALIDATION.POSITIVE_ID.MIN })
  @Type(() => Number)
  @IsInt()
  @Min(VALIDATION.POSITIVE_ID.MIN)
  enrollmentId: number;

  @ApiProperty({ minimum: VALIDATION.POSITIVE_ID.MIN })
  @Type(() => Number)
  @IsInt()
  @Min(VALIDATION.POSITIVE_ID.MIN)
  periodId: number;

  @ApiProperty({ minimum: VALIDATION.POSITIVE_ID.MIN })
  @Type(() => Number)
  @IsInt()
  @Min(VALIDATION.POSITIVE_ID.MIN)
  slotId: number;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @ValidateIf((_object, value) => value !== null && value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(VALIDATION.POSITIVE_ID.MIN)
  categoryId?: number | null;

  @ApiPropertyOptional({
    description:
      'Super Admin manual discount in rupees (subtracted from renewal total)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  adminDiscountAmount?: number;
}