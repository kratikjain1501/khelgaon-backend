import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export const BOOKING_PAYMENT_STATUS_FILTER_VALUES = ['Pending', 'Paid'] as const;
export type BookingPaymentStatusFilter =
  (typeof BOOKING_PAYMENT_STATUS_FILTER_VALUES)[number];
import { TrimString } from '../../../../common/decorators/trim-string.decorator';

export class ListBookingsQueryDto {
  @ApiPropertyOptional({ example: 'Rahul' })
  @IsOptional()
  @TrimString()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ example: '897610770215' })
  @IsOptional()
  @TrimString()
  @IsString()
  aadharNo?: string;

  @ApiPropertyOptional({ example: '8302207268' })
  @IsOptional()
  @TrimString()
  @IsString()
  mobileNo?: string;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  sportsId?: number;

  @ApiPropertyOptional({ example: '2026-01-01' })
  @IsOptional()
  @IsDateString()
  bookingDateFrom?: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @IsDateString()
  bookingDateTo?: string;

  @ApiPropertyOptional({
    example: 1,
    description: 'Workflow action id from workflow_action table',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  status?: number;

  @ApiPropertyOptional({ enum: BOOKING_PAYMENT_STATUS_FILTER_VALUES })
  @IsOptional()
  @TrimString()
  @IsString()
  @IsIn([...BOOKING_PAYMENT_STATUS_FILTER_VALUES])
  transactionStatus?: BookingPaymentStatusFilter;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;
}
