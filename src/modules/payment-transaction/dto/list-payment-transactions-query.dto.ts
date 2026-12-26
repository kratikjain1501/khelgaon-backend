import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { PAYMENT_TRANSACTION_STATUSES } from '../../../common/constants/payment-transaction-status.constants';
import { TrimString } from '../../../common/decorators/trim-string.decorator';

export class ListPaymentTransactionsQueryDto {
  @ApiPropertyOptional({ description: 'Filter by sport on the transaction' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  sportsId?: number;

  @ApiPropertyOptional({ description: 'Filter by linked enrollment id' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  enrollmentId?: number;

  @ApiPropertyOptional({ example: '8302207268' })
  @IsOptional()
  @TrimString()
  @IsString()
  mobileNo?: string;

  @ApiPropertyOptional({
    enum: PAYMENT_TRANSACTION_STATUSES,
    description: 'Filter by stored payment transaction status',
  })
  @IsOptional()
  @TrimString()
  @IsString()
  @IsIn([...PAYMENT_TRANSACTION_STATUSES])
  status?: (typeof PAYMENT_TRANSACTION_STATUSES)[number];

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