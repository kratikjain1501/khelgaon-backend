import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Min } from 'class-validator';
import { TrimString } from '../../../../common/decorators/trim-string.decorator';
import { VALIDATION } from '../../../../common/constants/validation.constants';

export class CalculateBookingFeesDto {
  @ApiProperty({ example: 1, minimum: VALIDATION.POSITIVE_ID.MIN })
  @Type(() => Number)
  @IsInt()
  @Min(VALIDATION.POSITIVE_ID.MIN)
  sportsId: number;

  @ApiProperty({ example: 1, minimum: VALIDATION.POSITIVE_ID.MIN })
  @Type(() => Number)
  @IsInt()
  @Min(VALIDATION.POSITIVE_ID.MIN)
  slotId: number;

  @ApiPropertyOptional({
    description:
      'Booking OTP verification token (required for member discount after mobile verification)',
  })
  @IsOptional()
  @TrimString()
  @IsString()
  verificationToken?: string;
}