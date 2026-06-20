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

export const ENROLLMENT_STATUS_FILTERS = ['active', 'inactive', 'all'] as const;
export type EnrollmentStatusFilter =
  (typeof ENROLLMENT_STATUS_FILTERS)[number];
import { TrimString } from '../../../common/decorators/trim-string.decorator';

export class ListEnrollmentsQueryDto {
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

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  sportsId?: number;

  @ApiPropertyOptional({ example: '2026-01-01' })
  @IsOptional()
  @IsDateString()
  startDateFrom?: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @IsDateString()
  startDateTo?: string;

  @ApiPropertyOptional({ example: '2026-01-01' })
  @IsOptional()
  @IsDateString()
  endDateFrom?: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @IsDateString()
  endDateTo?: string;

  @ApiPropertyOptional({
    enum: ENROLLMENT_STATUS_FILTERS,
    default: 'active',
  })
  @IsOptional()
  @IsIn(ENROLLMENT_STATUS_FILTERS)
  status?: EnrollmentStatusFilter = 'active';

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
