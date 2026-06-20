import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsInt, Min } from 'class-validator';
import { VALIDATION } from '../../../../common/constants/validation.constants';

export class RescheduleBookingDto {
  @ApiProperty({ example: '2026-06-25' })
  @IsDateString()
  bookingDate: string;

  @ApiProperty({ example: 2, minimum: VALIDATION.POSITIVE_ID.MIN })
  @Type(() => Number)
  @IsInt()
  @Min(VALIDATION.POSITIVE_ID.MIN)
  slotId: number;
}
